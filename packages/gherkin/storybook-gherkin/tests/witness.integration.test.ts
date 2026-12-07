import { definePreview } from '@storybook/react-vite'
import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { feature, Then as StoryThen } from '@systemfsoftware/storybook-gherkin'
import type { Witness } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'
import { composeStory } from 'storybook/preview-api'

const Feature = makeFeature({ it })

type Mint = () => Promise<Witness>

const mintedByFirstStep: { current?: Mint } = {}

const playReusingAWitness = async (): Promise<void> => {
  const preview = definePreview({ addons: [] })
  const meta = preview.meta({ title: 'Conformance/ForeignWitness' })
  const f = feature(meta, {})
  const story = meta.story(
    f.scenario(
      'the second step returns a witness minted by the first',
      StoryThen`the first step mints a witness`((ctx) => {
        const mint = () => ctx.expect(true).toBe(true)
        mintedByFirstStep.current = mint
        return mint()
      }),
      StoryThen`the second step returns the first step's witness`(() => {
        const mint = mintedByFirstStep.current
        if (mint === undefined) throw new Error('the first step minted no witness')
        return mint()
      }),
    ),
  )
  const composed = composeStory(story.input, { ...meta.input, args: {} })
  await composed.play?.()
}

const caughtDefect = async (): Promise<Error | undefined> => {
  try {
    await playReusingAWitness()
    return undefined
  } catch (error) {
    return error instanceof Error ? error : undefined
  }
}

Feature('A Then witness minted in another step')
  .withLayer(Layer.empty)
  .live('the conformance project composes the scenario and plays it in jsdom')
  .body(({ scenario }) => {
    scenario(
      'The play of a scenario whose second Then reuses the first step witness fails the step',
      Gherkin.Do.pipe(
        Given('a scenario whose second Then returns the witness minted by the first')(
          'defect',
          () => Effect.promise(caughtDefect),
        ),
        Then('the play failure is the ForeignWitness tagged error')((s, expect) =>
          expect(s.defect).toMatchObject({ _tag: 'ForeignWitness' })
        ),
      ),
    )
  })
