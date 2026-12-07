import { definePreview } from '@storybook/react-vite'
import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { feature, Then as StoryThen } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'
import { composeStory } from 'storybook/preview-api'

const Feature = makeFeature({ it })

const composedScenarioRun = () =>
  Effect.gen(function*() {
    const preview = definePreview({ addons: [] })
    const meta = preview.meta({ title: 'Conformance/ComposedScenario' })
    const f = feature(meta, {})
    const ran: string[] = []

    const story = meta.story(
      f.scenario(
        'the composed story runs every step in sequence',
        StoryThen`the first step runs`(() => {
          ran.push('first')
        }),
        StoryThen`the second step runs`(() => {
          ran.push('second')
        }),
        StoryThen`the third step runs`(() => {
          ran.push('third')
        }),
      ),
    )

    const composed = composeStory(story.input, { ...meta.input, args: {} })
    yield* Effect.promise(() => Promise.resolve(composed.play?.()))
    return ran
  })

Feature('A scenario story composed outside Storybook')
  .withLayer(Layer.empty)
  .live('the composed story plays through the real play edge and Storybook step bridge')
  .body(({ scenario }) => {
    scenario(
      'The composed story runs every step in the order it was declared',
      Gherkin.Do.pipe(
        Given('a composed scenario story')('ran', composedScenarioRun),
        Then('the steps ran in declaration order')((s, expect) => expect(s.ran).toEqual(['first', 'second', 'third'])),
      ),
    )
  })
