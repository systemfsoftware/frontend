import { definePreview } from '@storybook/react-vite'
import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { feature, Then as StoryThen, When as StoryWhen } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'

import { asAssertionGroup } from './__fixtures__/as-assertion-group.js'

const Feature = makeFeature({ it })

const caughtWhenAfterThen = (): Error | undefined => {
  const preview = definePreview({ addons: [] })
  const meta = preview.meta({ title: 'Conformance/WhenAfterThen' })
  const f = feature(meta, {})
  try {
    f.scenario(
      'an action written after an asserted outcome',
      asAssertionGroup(
        StoryThen`the greeting renders`((ctx) => ctx.expect(true).toBe(true)),
        StoryWhen`the system greets the user`(() => {}),
        StoryThen`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
      ),
    )
    return undefined
  } catch (error) {
    return error instanceof Error ? error : undefined
  }
}

Feature('A scenario whose When follows a Then')
  .withLayer(Layer.empty)
  .live('the conformance project declares the scenario in jsdom')
  .body(({ scenario }) => {
    scenario(
      'Declaring the scenario raises the WhenAfterThen tagged error',
      Gherkin.Do.pipe(
        Given('a scenario whose action follows an asserted outcome')(
          'defect',
          () => Effect.sync(caughtWhenAfterThen),
        ),
        Then('the refusal is the WhenAfterThen tagged error')((s, expect) =>
          expect(s.defect).toMatchObject({ _tag: 'WhenAfterThen' })
        ),
      ),
    )
  })
