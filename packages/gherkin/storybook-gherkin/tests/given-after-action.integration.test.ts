import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { control, Given as StoryGiven, Then as StoryThen, When as StoryWhen } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'

import { caughtDeclarationError } from './__fixtures__/caught-declaration-error.js'

const Feature = makeFeature({ it })

const accountExists = control('the user has an account', () => {})

const givenAfterActionSteps = [
  StoryWhen`the system greets the user`(() => {}),
  StoryGiven`the user has an account`(accountExists),
  StoryThen`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
]

Feature('A scenario whose Given follows a When')
  .withLayer(Layer.empty)
  .live('the conformance project declares the scenario in jsdom')
  .body(({ scenario }) => {
    scenario(
      'Declaring the scenario raises the GivenAfterAction tagged error',
      Gherkin.Do.pipe(
        Given('a scenario whose precondition follows an action')(
          'defect',
          () => Effect.sync(() => caughtDeclarationError('Conformance/GivenAfterAction', givenAfterActionSteps)),
        ),
        Then('the refusal is the GivenAfterAction tagged error')((s, expect) =>
          expect(s.defect).toMatchObject({ _tag: 'GivenAfterAction', step: 'the user has an account' })
        ),
      ),
    )
  })
