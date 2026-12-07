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
      'The explicit manifest opt-in constructs the feature',
      Gherkin.Do.pipe(
        Given('a meta without tags and the opt-in')(
          'outcome',
          () => Effect.sync(() => constructFeature(undefined, true)),
        ),
        Then('no error is raised')((s, expect) => expect(s.outcome).toEqual({ built: true })),
      ),
    )

    scenario(
      'A manifest tag alone is not the opt-in',
      Gherkin.Do.pipe(
        Given('a meta whose only tag is manifest')('outcome', () => Effect.sync(() => constructFeature(['manifest']))),
        Then('the construction raises ManifestTagMissing')((s, expect) =>
          expect(s.outcome.error).toMatchObject({ _tag: 'ManifestTagMissing' })
        ),
      ),
    )
  })
