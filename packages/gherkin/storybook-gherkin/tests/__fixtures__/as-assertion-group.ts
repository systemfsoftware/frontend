import type { AnyStep, Step } from '@systemfsoftware/storybook-gherkin'

/**
 * The steps as one group the guard reads as assertions, so the runtime guard is
 * what refuses their order. Every step keeps its written keyword, so at run
 * time the real sequence is resolved and the matching tagged error is thrown.
 * The group is what compiles: a step out of order is a compile error, and the
 * jsdom conformance tests in `tests/` must still declare the order to prove the
 * runtime refusal.
 */
export const asAssertionGroup = (...steps: readonly AnyStep[]): readonly Step<'Then'>[] =>
  steps as readonly Step<'Then'>[]
