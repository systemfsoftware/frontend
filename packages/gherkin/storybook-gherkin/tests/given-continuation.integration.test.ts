import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { And, control, Given as StoryGiven, Then as StoryThen } from '@systemfsoftware/storybook-gherkin'
import { Effect, Layer } from 'effect'

import { caughtDeclarationError } from './__fixtures__/caught-declaration-error.js'

const Feature = makeFeature({ it })

const accountExists = control('the user has an account', () => {})

const continuedGivenSteps = [
  StoryGiven`the user has an account`(accountExists),
  And`the account is funded`((ctx) => ctx.expect(true).toBe(true)),
  StoryThen`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
]

Feature('A scenario whose continuation follows a Given')
  .withLayer(Layer.empty)
  .live('the conformance project declares the scenario in jsdom')
  .body(({ scenario }) => {
    scenario(
      'Declaring the scenario raises the GivenContinuation tagged error',
      Gherkin.Do.pipe(
        Given('a scenario whose precondition is continued by And')(
          'defect',
          () => Effect.sync(() => caughtDeclarationError('Conformance/GivenContinuation', continuedGivenSteps)),
        ),
        Then('the refusal is the GivenContinuation tagged error')((s, expect) =>
          expect(s.defect).toMatchObject({ _tag: 'GivenContinuation', keyword: 'And', step: 'the account is funded' })
        ),
      ),
    )
  })
