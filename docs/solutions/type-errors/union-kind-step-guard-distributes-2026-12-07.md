---
title: A union step kind slipped past the scenario sequence guard
date: 2026-12-07
category: type-errors
module: packages/gherkin/storybook-gherkin
problem_type: type-error
tags: [typescript, conditional-types, distributivity, type-guard]
---

# A union step kind slipped past the scenario sequence guard

## Invariant

A type-level guard over a union tests the union as a whole. When the guard distributes, every member is judged separately and the caller receives a union of verdicts; one acceptable member then satisfies the guard. A guard that answers "may this argument follow this sequence?" must produce a single verdict, and an argument whose kind cannot be decided is refused.

## Problem: what was wrong

`StepKind` is the union `'Given' | 'When' | 'Then' | 'Continuation'`, and `AnyStep` is one `Step` per member. `SequenceGuard` folds the scenario arguments through `SequenceVerdict` into a `SequenceOk` or `SequenceBad` verdict, and `GuardVerdict` turns an unsatisfied `then` into `SequenceViolation<'NoThen'>`.

In the storybook-gherkin package, `KindOf` and `OpaqueKindVerdict` tested their inputs with naked conditionals:

```ts
type KindOf<S> = S extends { readonly model: { readonly keyword: infer W extends Keyword } } ? KindOfKeyword<W>
  : never

type OpaqueKindVerdict<K extends StepKind, S extends SequenceState> = K extends 'Given' ? SequenceOk<S>
  : K extends 'When' ? SequenceOk<{ prev: 'When'; when: true; then: false }>
  : K extends 'Then' ? SequenceOk<{ prev: 'Then'; when: S['when']; then: true }>
  : SequenceBad<'SecondWhen'>
```

A naked `X extends Y` over a union distributes: `KindOf<AnyStep>` was evaluated once per `Step` member, and `OpaqueKindVerdict` once per kind. The `Then` member yields a `SequenceOk` whose `then` is `true`, so the fold produced a union of states that included a satisfied one; `GuardVerdict` distributed too and answered `object | SequenceViolation<'NoThen'>`, which is assignable where the guard demands `object`. An `AnyStep[]` passed as one group and a single step argument typed `AnyStep` both type-checked.

The single-argument path had the same shape for a different reason: `ArgVerdict` sent every non-array argument to `PhaseVerdict<KindOf<A>, S>`. That conditional distributes over the union kind, one member completes the fold with `then: true`, and the union of verdicts again satisfies `GuardVerdict`. An argument typed as the whole `StepArg` union, `AnyStep | readonly AnyStep[]`, took that path too: `KindOf` of the array member is `never`, so the union kind still reached `PhaseVerdict` and the distributivity let it pass.

## Fix

Test the kind as a whole, not member by member:

- tuple-wrap the kind test in `OpaqueKindVerdict`, so `[K] extends ['Given']`, `[K] extends ['When']` and `[K] extends ['Then']` each compare the full kind, and every other kind falls to `SequenceBad<'SecondWhen'>`;
- tuple-wrap the element test in `OpaqueGroupVerdict`, so `[E] extends [AnyStep]` compares the full element type;
- route a single argument through the same non-distributive test: after the array branch, `[A] extends [AnyStep]` keeps one step, and `KindOf<A>` being a union answers `SequenceBad<'SecondWhen'>` instead of the distributing `PhaseVerdict`; an argument that is neither one step nor an array is refused the same way.

## The rule the fix generalizes to

**No conditional type in this guard may distribute over its input.** Distributivity is a property of each conditional, not of the guard as a whole, so a guard is only closed when every conditional in the chain tuple-wraps its tested parameter: `[X] extends [Y]`, never `X extends Y`. Fixing the shape that was reported leaves the class open, because the next union that reaches an unwrapped conditional reopens it. Three further shapes proved it after the first fix:

- `SequenceVerdict` tested `Args extends readonly [infer H, ...infer R]` with `Args` naked. An argument list typed `[Step<'Given'>] | [Step<'Then'>]` — a union of argument tuples spread into the call, `feature.scenario(name, ...tuples)` — distributed: the `Then` member completed the fold with `then: true`, `GuardVerdict` answered `object | SequenceViolation<'NoThen'>`, and the intersection accepted the call. Wrapped as `[Args] extends [readonly [infer H, ...infer R]]`, the whole union is matched by one tuple pattern, `H` is inferred as the union step, and the union-kind refusal in `ArgVerdict` fires.
- `PhaseVerdict` distributed over `ResolvePhase`, so `ResolvePhase` and the phase tests are now wrapped too, and the phase fold moved into `ResolvePhaseVerdict<R, S>` which tests `R` as a whole and refuses anything that is not one phase. `[S['when']] extends [true]` also turns the state's `boolean` into a refusal instead of a union of branches.
- `GuardVerdict` ended in `object`, so any union of verdicts left in the chain was accepted. It now ends in `SequenceViolation<'SecondWhen'>`: a verdict the guard cannot read is a refusal. `SecondWhen` is the established label for an undecidable argument.

`KindOfKeyword` maps non-distributively too, `[W] extends ['And' | 'But' | 'Star'] ? ContinuationKind : W`. A single kind maps to itself and a continuation keyword to `ContinuationKind`; a mixed keyword union now flows through unchanged and the verdict fallback refuses it. Distributing there was worse than it looks: `KindOf<AnyStep>` collapses to `never` without it, and `[never] extends [X]` is true for every `X`, so `never` reads as the first branch. `SingleArgVerdict` and `OpaqueKindVerdict` therefore refuse `never` explicitly, and `OpaqueKindVerdict` no longer constrains its kind parameter to `StepKind`, since an unmatched keyword union is exactly the value it must refuse.

`IsUnion` is the one deliberate exception: distributing over its input is how it detects a union, and its answer only ever feeds a refusal.

## How to check it

The deny fixtures and the tstyche sequence suite pin every shape: an `AnyStep[]` group, a single `AnyStep` argument, an argument typed `AnyStep | readonly AnyStep[]`, a `Step<'When' | 'Then'>[]` array, and a spread `[Step<'Given'>] | [Step<'Then'>]` union each fail to type-check, while a concrete single step, a `Step<'Then'>[]` array and a concrete tuple stay accepted. A spread `AnyStep[]` fails as well, but with `NoThen`: a spread array is not a tuple, so the guard sees no `Then` at all.

```bash
pnpm --filter @systemfsoftware/storybook-gherkin typecheck
pnpm --filter @systemfsoftware/storybook-gherkin test:types
```

`pnpm typecheck` (`tsc -b`) is what enforces the deny fixtures: `@ts-expect-error` with no error is a `TS2578`, and that is the failure mode of a reopened guard. `lint:tsgo` (`effect-tsgo diagnostics`) reported no error for a deliberate `const broken: number = 'a string'` in `test/browser`, so it does not gate these fixtures.

## When this recurs

Every new conditional over a `StepKind`, a `Step`, an argument list or a verdict is a candidate. Ask: is the tested parameter wrapped in a one-element tuple, and can a union reach that test? A naked `K extends 'When'` is the defect even when the guard also rejects the shape reported last time. Pin the shape that got through as a deny fixture, and treat a `TS2578` unused `@ts-expect-error` as the signal that the guard reopened.
