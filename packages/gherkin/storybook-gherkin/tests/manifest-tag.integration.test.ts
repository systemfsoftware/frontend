import { definePreview } from '@storybook/react-vite'
import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { feature } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'

const Feature = makeFeature({ it })

interface Constructed {
  readonly built: boolean
  readonly error: Error | undefined
}

const constructFeature = (tags: readonly string[] | undefined, manifest?: boolean): Constructed => {
  const preview = definePreview({ addons: [] })
  const meta = tags === undefined
    ? preview.meta({ title: 'Conformance/ManifestTag' })
    : preview.meta({ title: 'Conformance/ManifestTag', tags: [...tags] })

  try {
    feature(meta, manifest === undefined ? {} : { manifest })
    return { built: true, error: undefined }
  } catch (error) {
    return { built: false, error: error instanceof Error ? error : undefined }
  }
}

Feature('A feature meta and the manifest tag')
  .withLayer(Layer.empty)
  .live('the conformance project constructs features in jsdom')
  .body(({ scenario }) => {
    scenario(
      'A meta without the tag and without the opt-in is refused',
      Gherkin.Do.pipe(
        Given('a meta whose tags are absent')('outcome', () => Effect.sync(() => constructFeature(undefined))),
        Then('the construction raises ManifestTagMissing')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', title: 'Conformance/ManifestTag' })
        ),
      ),
    )

    scenario(
      'A meta tagged !manifest constructs the feature',
      Gherkin.Do.pipe(
        Given('a meta tagged !manifest')('outcome', () => Effect.sync(() => constructFeature(['!manifest']))),
        Then('no error is raised')((s, expect) => expect(s.outcome).toEqual({ built: true })),
      ),
    )

    scenario(
      'The manifest opt-in without the manifest tag is refused',
      Gherkin.Do.pipe(
        Given('a meta without tags and the opt-in')(
          'outcome',
          () => Effect.sync(() => constructFeature(undefined, true)),
        ),
        Then('the construction raises ManifestTagMissing for the missing tag')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', reason: 'opted-in-without-tag' })
        ),
      ),
    )

    scenario(
      'The manifest opt-in contradicted by !manifest is refused',
      Gherkin.Do.pipe(
        Given('a meta tagged !manifest and the opt-in')(
          'outcome',
          () => Effect.sync(() => constructFeature(['!manifest'], true)),
        ),
        Then('the construction raises ManifestTagMissing for the missing manifest tag')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', reason: 'opted-in-without-tag' })
        ),
      ),
    )

    scenario(
      'The manifest opt-in carrying both tags is refused',
      Gherkin.Do.pipe(
        Given('a meta tagged manifest and !manifest with the opt-in')(
          'outcome',
          () => Effect.sync(() => constructFeature(['manifest', '!manifest'], true)),
        ),
        Then('the construction raises ManifestTagMissing for the conflicting tags')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', reason: 'both-tags' })
        ),
      ),
    )

    scenario(
      'The manifest opt-in beside the literal manifest tag constructs the feature',
      Gherkin.Do.pipe(
        Given('a meta tagged manifest and the opt-in')(
          'outcome',
          () => Effect.sync(() => constructFeature(['manifest'], true)),
        ),
        Then('no error is raised')((s, expect) => expect(s.outcome).toEqual({ built: true })),
      ),
    )

    scenario(
      'A meta with another tag and no opt-in is refused',
      Gherkin.Do.pipe(
        Given('a meta tagged smoke')('outcome', () => Effect.sync(() => constructFeature(['smoke']))),
        Then('the construction raises ManifestTagMissing for the absent tag')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', reason: 'no-tag' })
        ),
      ),
    )

    scenario(
      'A manifest tag alone is not the opt-in',
      Gherkin.Do.pipe(
        Given('a meta whose only tag is manifest')('outcome', () => Effect.sync(() => constructFeature(['manifest']))),
        Then('the construction raises ManifestTagMissing for the absent !manifest tag')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing', reason: 'no-tag' })
        ),
      ),
    )
  })
