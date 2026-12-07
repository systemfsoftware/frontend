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

Distribution inside `KindOf` is then harmless. It still produces the union kind, and the verdict test collapses that union into one refusal.

## How to check it

The deny fixtures and the tstyche sequence suite pin every shape: an `AnyStep[]` group, a single `AnyStep` argument, an argument typed `AnyStep | readonly AnyStep[]`, and a `Step<'When' | 'Then'>[]` array each fail to type-check, while a concrete single step and a `Step<'Then'>[]` array stay accepted. A spread `AnyStep[]` fails as well, but with `NoThen`: a spread array is not a tuple, so the guard sees no `Then` at all.

```bash
pnpm --filter @systemfsoftware/storybook-gherkin test:types
pnpm --filter @systemfsoftware/storybook-gherkin lint:tsgo
```

## When this recurs

Any new conditional over a `StepKind` union is a candidate. Ask two questions: does the test name a single kind (a naked `K extends 'When'`), and can a union kind reach it? A guard that answers with a union of verdicts rather than one verdict carries the defect, even when each member is individually correct.
