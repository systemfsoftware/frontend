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

The shape of the state matters as much as the shape of the test. `SequenceGuard` resolves continuations, judges each argument and decides whether a `Then` appeared, and it has to answer for every argument shape the call site can pass: a concrete step, a tuple group from `Steps(...)`, an opaque array, or an argument whose type is a union of these. Five rounds of union holes came from one state object read through conditionals and one verdict type per argument shape, so each fix closed the reported shape and left the class open.

## Problem: what was wrong

`StepKind` is the union `'Given' | 'When' | 'Then' | 'Continuation'`, and `AnyStep` is one `Step` per member. The fold walked the arguments through `SequenceVerdict` into a `SequenceOk` or `SequenceBad` verdict, and `GuardVerdict` turned an unsatisfied `then` into `SequenceViolation<'NoThen'>`. The state was an object, `{ prev, when, then }`, and each phase had its own verdict type: `ResolvePhaseVerdict`, `PhaseVerdict`, `OpaqueKindVerdict`, `OpaqueGroupVerdict`.

In the storybook-gherkin package, `KindOf` and `OpaqueKindVerdict` tested their inputs with naked conditionals:

```ts
type KindOf<S> = S extends { readonly model: { readonly keyword: infer W extends Keyword } } ? KindOfKeyword<W>
  : never

type OpaqueKindVerdict<K extends StepKind, S extends SequenceState> = K extends 'Given' ? SequenceOk<S>
  : K extends 'When' ? SequenceOk<{ prev: 'When'; when: true; then: false }>
  : K extends 'Then' ? SequenceOk<{ prev: 'Then'; when: S['when']; then: true }>
  : SequenceBad<'SecondWhen'>
```

A naked `X extends Y` over a union distributes: `KindOf<AnyStep>` was evaluated once per `Step` member, and `OpaqueKindVerdict` once per kind. The `Then` member yields a `SequenceOk` whose `then` is `true`, so the fold produced a union of states that included a satisfied one; `GuardVerdict` distributed too and answered `object | SequenceViolation<'NoThen'>`, which is assignable where the guard demands `object`. An `AnyStep[]` passed as one group and a single step argument typed `AnyStep` both type-checked. An argument typed `StepArg`, `AnyStep | readonly AnyStep[]`, passed the same way: `KindOf` of the array member is `never`, so the union kind still reached the phase verdict.

Wrapping every conditional in `[X] extends [Y]` closed those shapes and survived four deny fixtures. It did not close the class, because the state object still let each shape answer on its own:

```ts
interface SequenceState {
  readonly prev: ConcreteKeyword
  readonly when: boolean
  readonly then: boolean
}
```

With the object as the state, four holes survived the non-distributive rewrites:

- the initial `prev` was `'Given'`, so an `And`, `But` or `*` as the first step was resolved to `Given` and compiled — while the runtime refused it with `GivenContinuation`, because a continuation carries a step handler that cannot run before the first render;
- `Given` followed by `And` likewise resolved to `Given` and compiled, and the same runtime error fired;
- no row refused `readonly Step<'When'>[]`, so an opaque array of actions in first position was accepted and only the runtime caught the second `When`;
- the opaque-array row judged only the element's kind, not the state, so `readonly Step<'Continuation'>[]` and `readonly Step<'Then' | 'Continuation'>[]` after a `Then` — both legal, both resolving to `Then` — were refused as `SecondWhen`.

## Fix

The state became one three-value literal and the verdict became one table, so there is no per-shape branch to forget:

```ts
type SequenceState = 'Initial' | 'AfterWhen' | 'AfterThen'

type PhaseTransition<K, S extends SequenceState> = [K] extends [never] ? SequenceBad<'OpaqueSequence'>
  : [K] extends ['Given'] ? [S] extends ['Initial'] ? SequenceOk<'Initial'>
    : SequenceBad<'GivenAfterWhen'>
  : [K] extends ['When'] ? [S] extends ['Initial'] ? SequenceOk<'AfterWhen'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceBad<'WhenAfterThen'>
  : [K] extends ['Then'] ? SequenceOk<'AfterThen'>
  : [K] extends [ContinuationKind] ? [S] extends ['Initial'] ? SequenceBad<'GivenContinuation'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceOk<'AfterThen'>
  : SequenceBad<'OpaqueSequence'>
```

Every row tests the whole kind against the whole state, so a continuation is resolved before its phase is judged, and the two errors the runtime had to catch — a continuation before any keyword, and a continuation of a `Given` — are `GivenContinuation` at compile time as well. `IsUnion` is gone: a union kind now matches no row and falls to `OpaqueSequence`. So are `OpaqueKindVerdict`, `OpaqueGroupVerdict`, `PhaseVerdict`, `ResolvePhaseVerdict` and `ResolvePhase`, which the table makes redundant.

Opaque arrays keep one row of their own, because their length is unknown, and it judges the element kind as a whole and only accepts what every element it may hold allows:

```ts
type OpaqueArrayTransition<E, S extends SequenceState> = [E] extends [Step<'Given'>]
  ? [S] extends ['Initial'] ? SequenceOk<'Initial'>
  : SequenceBad<'GivenAfterWhen'>
  : [E] extends [Step<'When'>] ? [S] extends ['Initial' | 'AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceBad<'WhenAfterThen'>
  : [E] extends [Step<'Then'>] ? SequenceOk<'AfterThen'>
  : [E] extends [Step<'Then' | ContinuationKind>] ? [S] extends ['Initial'] ? SequenceBad<'GivenContinuation'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceOk<S>
  : SequenceBad<'OpaqueSequence'>
```

The array advances the state only to what its weakest element guarantees: an array of `Then` proves an assertion, while a mixed `Then`/continuation array may hold no `Then` at all and so proves none on its own. A mixed array after a `When` is therefore refused as `SecondWhen`, because it may begin with a continuation that resolves to a second `When`; a `Then`-only array after a `When`, and a mixed array after a `Then`, stay accepted. `Step` is covariant in its keyword, so `Step<'Then' | 'Continuation'>` is a legal element kind and is not a member of `AnyStep`; the guard therefore takes `AnyKindStep = Step<StepKind>` (and arrays of it) as its argument type, and the union kind is refused by the table rather than by the constraint.

## The rule the fix generalizes to

**No conditional type in this guard may distribute over its input, and no argument shape gets its own verdict type.** Distributivity is a property of each conditional, not of the guard as a whole, so the first rule is that every tested parameter is tuple-wrapped: `[X] extends [Y]`, never `X extends Y`. The second rule is structural: with a small literal state and one transition table, a shape nobody thought of still lands in a row that names a rule, instead of in a verdict type written for a shape that no longer exists.

## How to check it

The sequence suite in `sequence.tst.ts` pins every shape: each refusal is a TSTyche `expect(feature.scenario).type.not.toBeCallableWith(...)` and each acceptance a `toBeCallableWith`. Inline `@ts-expect-error` is not an option — the repository's `no-inline-suppression` gate forbids it, and TSTyche's `toRaiseError` is deprecated and needs a broken expression that `tsc -b` rejects. At the head that preceded this redesign, temporary deny fixtures made `pnpm typecheck` report ten failures: an unused `@ts-expect-error` on a leading `And`, `But` and `*`; on a `Given` continued by `And`, `But` and `*`; on `readonly Step<'When'>[]`; and on `ctx.eventually(() => {})`; plus two real errors where `readonly Step<'Continuation'>[]` and `readonly Step<'Then' | 'Continuation'>[]` after a `Then` were refused. All ten pass now.

The runtime refusals stay pinned without a suppression. The `asAssertionGroup` helper returns the same step values as one group typed `readonly Step<'Then'>[]`, which the guard accepts, so the declaration compiles while the runtime still reads each step's written keyword and throws `GivenContinuation`, `GivenAfterAction` or `WhenAfterThen`.

```bash
pnpm --filter @systemfsoftware/storybook-gherkin typecheck
pnpm --filter @systemfsoftware/storybook-gherkin test:types
pnpm run lint:suppressions
```

`pnpm typecheck` (`tsc -b`) type-checks `sequence.tst.ts` as an ordinary source file, so a broken expression fails there; `test:types` evaluates the negative assertions themselves, so a refusal that stops refusing fails there. `lint:tsgo` (`effect-tsgo diagnostics`) reported no error for a deliberate `const broken: number = 'a string'` in the browser test directory, so it does not gate these fixtures.

## When this recurs

Every new conditional over a `StepKind`, a `Step`, an argument list or a verdict is a candidate. Ask: is the tested parameter wrapped in a one-element tuple, can a union reach that test, and is the state a literal the table can exhaust? A naked `K extends 'When'` is the defect even when the guard also rejects the shape reported last time. Pin the shape that got through as a TSTyche refusal assertion, and treat a negative assertion that starts passing as the signal that the guard reopened.
