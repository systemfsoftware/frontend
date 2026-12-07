import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { Then as StoryThen, When as StoryWhen } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'

import { caughtDeclarationError } from './__fixtures__/caught-declaration-error.js'

const Feature = makeFeature({ it })

const whenAfterThenSteps = [
  StoryThen`the greeting renders`((ctx) => ctx.expect(true).toBe(true)),
  StoryWhen`the system greets the user`(() => {}),
  StoryThen`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
]

Feature('A scenario whose When follows a Then')
  .withLayer(Layer.empty)
  .live('the conformance project declares the scenario in jsdom')
  .body(({ scenario }) => {
    scenario(
      'Declaring the scenario raises the WhenAfterThen tagged error',
      Gherkin.Do.pipe(
        Given('a scenario whose action follows an asserted outcome')(
          'defect',
          () => Effect.sync(() => caughtDeclarationError('Conformance/WhenAfterThen', whenAfterThenSteps)),
        ),
        Then('the refusal is the WhenAfterThen tagged error')((s, expect) =>
          expect(s.defect).toMatchObject({ _tag: 'WhenAfterThen' })
        ),
      ),
    )
  })
