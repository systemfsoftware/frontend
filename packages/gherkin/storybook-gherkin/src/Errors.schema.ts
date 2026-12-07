import { Schema as S } from 'effect'

const ConcreteKeywordSchema = S.Literals(['Given', 'When', 'Then'])

/**
 * Two channels:
 * - Declaration time: every violation except `CaptureDecodeFailed` is thrown
 *   during module evaluation of the story file, so a malformed spec fails the
 *   Storybook import before any story runs.
 * - Run time: `CaptureDecodeFailed` travels the typed error channel of
 *   `Step.run` and surfaces when the play edge interprets the scenario.
 */

export class EmptyScenario extends S.TaggedError<EmptyScenario, { readonly brand: unique symbol }>()('EmptyScenario', {
  scenario: S.String,
}) {
  override get message(): string {
    return `Scenario "${this.scenario}" has no steps`
  }
}

/** Without a Then-phase step nothing is asserted — the scenario is not a spec. */
export class MissingThen extends S.TaggedError<MissingThen, { readonly brand: unique symbol }>()('MissingThen', {
  scenario: S.String,
}) {
  override get message(): string {
    return `Scenario "${this.scenario}" has no Then step`
  }
}

/**
 * A feature's stories leave the component manifest by default. `preview.meta()`
 * widens `tags` to `string[]`, so the indexer cannot check the tag; the feature
 * reads it at construction instead.
 */
export class ManifestTagMissing
  extends S.TaggedError<ManifestTagMissing, { readonly brand: unique symbol }>()('ManifestTagMissing', {
    title: S.String,
    reason: S.Literals(['no-tag', 'opted-in-without-tag', 'both-tags']),
  })
{
  override get message(): string {
    switch (this.reason) {
      case 'no-tag':
        return `The meta "${this.title}" carries no !manifest tag; tag the meta '!manifest', or pass manifest: true to feature() and add the 'manifest' tag literally`
      case 'opted-in-without-tag':
        return `The meta "${this.title}" opts in with manifest: true but carries no 'manifest' tag; add the 'manifest' tag literally to the preview.meta(...) call`
      case 'both-tags':
        return `The meta "${this.title}" carries both the 'manifest' and '!manifest' tags; keep exactly one`
    }
  }
}

export class BackgroundNotGiven
  extends S.TaggedError<BackgroundNotGiven, { readonly brand: unique symbol }>()('BackgroundNotGiven', {
    step: S.String,
    resolved: ConcreteKeywordSchema,
  })
{
  override get message(): string {
    return `The background step "${this.step}" is written as ${this.resolved}; a background must be Given`
  }
}

/**
 * A precondition seeds state before the first render, so it must be a registered
 * control. An And, But or * that continues a Given carries a step handler, which
 * would run before render; write each precondition as its own Given instead.
 */
export class GivenContinuation
  extends S.TaggedError<GivenContinuation, { readonly brand: unique symbol }>()('GivenContinuation', {
    step: S.String,
    keyword: S.Literals(['And', 'But', 'Star']),
  })
{
  override get message(): string {
    return `The step "${this.step}" is written with ${this.keyword} and resolves to Given; a Given takes a control, so write each precondition as its own Given`
  }
}

export class GivenAfterAction
  extends S.TaggedError<GivenAfterAction, { readonly brand: unique symbol }>()('GivenAfterAction', {
    scenario: S.String,
    step: S.String,
  })
{
  override get message(): string {
    return `The step "${this.step}" is a Given written after a When or Then in scenario "${this.scenario}"; preconditions run before render, so move it above the first When`
  }
}

export class WhenAfterThen extends S.TaggedError<WhenAfterThen, { readonly brand: unique symbol }>()('WhenAfterThen', {
  scenario: S.String,
  step: S.String,
}) {
  override get message(): string {
    return `The step "${this.step}" is a When written after a Then in scenario "${this.scenario}"; an assertion must follow its action, so move the When above the first Then`
  }
}

export class DuplicateCapture
  extends S.TaggedError<DuplicateCapture, { readonly brand: unique symbol }>()('DuplicateCapture', {
    step: S.String,
    capture: S.String,
  })
{
  override get message(): string {
    return `Step "${this.step}" binds capture "${this.capture}" more than once`
  }
}

/** Capture values come from a literal hole, `with`, or an outline row — none matched. */
export class UnresolvedCapture
  extends S.TaggedError<UnresolvedCapture, { readonly brand: unique symbol }>()('UnresolvedCapture', {
    scenario: S.String,
    step: S.String,
    capture: S.String,
  })
{
  override get message(): string {
    return `Capture "${this.capture}" in step "${this.step}" of scenario "${this.scenario}" resolved to no value`
  }
}

export class OutlineEmpty extends S.TaggedError<OutlineEmpty, { readonly brand: unique symbol }>()('OutlineEmpty', {
  outline: S.String,
}) {
  override get message(): string {
    return `Outline "${this.outline}" has no rows`
  }
}

export class OutlineInconsistentKeys
  extends S.TaggedError<OutlineInconsistentKeys, { readonly brand: unique symbol }>()(
    'OutlineInconsistentKeys',
    {
      outline: S.String,
      row: S.String,
      expected: S.Array(S.String),
      actual: S.Array(S.String),
    },
  )
{
  override get message(): string {
    return `Outline "${this.outline}" row "${this.row}" provides [${
      this.actual.join(', ')
    }] where the outline declares [${this.expected.join(', ')}]`
  }
}

/** Row names become the exported story names, so duplicates would collide. */
export class OutlineDuplicateRowName
  extends S.TaggedError<OutlineDuplicateRowName, { readonly brand: unique symbol }>()(
    'OutlineDuplicateRowName',
    {
      outline: S.String,
      rowName: S.String,
    },
  )
{
  override get message(): string {
    return `Outline "${this.outline}" has more than one row named "${this.rowName}"`
  }
}

export class OutlineMissingCapture extends S.TaggedError<OutlineMissingCapture, { readonly brand: unique symbol }>()(
  'OutlineMissingCapture',
  {
    outline: S.String,
    row: S.String,
    capture: S.String,
  },
) {
  override get message(): string {
    return `Outline "${this.outline}" row "${this.row}" has no value for capture "${this.capture}"`
  }
}

export class ForeignWitness
  extends S.TaggedError<ForeignWitness, { readonly brand: unique symbol }>()('ForeignWitness', {
    step: S.String,
  })
{
  override get message(): string {
    return `The step "${this.step}" did not return an assertion witness minted for this step; return the result of ctx.expect or ctx.eventually`
  }
}

export class CaptureDecodeFailed
  extends S.TaggedError<CaptureDecodeFailed, { readonly brand: unique symbol }>()('CaptureDecodeFailed', {
    step: S.String,
    capture: S.String,
    value: S.String,
    cause: S.Unknown,
  })
{
  override get message(): string {
    return `Capture "${this.capture}" of step "${this.step}" did not decode: ${this.value}`
  }
}
