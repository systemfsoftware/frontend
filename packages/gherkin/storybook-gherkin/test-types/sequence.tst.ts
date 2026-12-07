import { And, capture, control, Given, Then, When } from '@systemfsoftware/storybook-gherkin'
import type { Feature, Step, ThenContext } from '@systemfsoftware/storybook-gherkin'
import { describe, expect, it } from 'tstyche'

declare const feature: Feature<never>

const accountExists = control('the user has an account', () => {})
const given = Given`the user ${capture('user')} has an account`(accountExists)
const firstWhen = When`the system greets the user`(() => {})
const secondWhen = When`the system greets the user a second time`(() => {})
const thenStep = Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true))
const andThen = And`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))

describe('scenario step sequence', () => {
  it('Should_RefuseASecondWhen_When_TwoWhensAreDeclared', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'two actions in one scenario',
      firstWhen,
      secondWhen,
      thenStep,
    )
  })

  it('Should_RefuseAnAndAfterAWhen_When_TheContinuationResolvesToWhen', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'an action continued by And',
      firstWhen,
      andThen,
      thenStep,
    )
  })

  it('Should_RefuseAGivenAfterAWhen_When_ThePreconditionFollowsAnAction', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'a precondition written after an action',
      firstWhen,
      given,
      thenStep,
    )
  })

  it('Should_RefuseAScenarioWithoutThen_When_NoStepAsserts', () => {
    expect(feature.scenario).type.not.toBeCallableWith('an action with no asserted outcome', given, firstWhen)
  })

  it('Should_AcceptGivensThen_When_ThePreconditionsLeadOneAssertion', () => {
    expect(feature.scenario).type.toBeCallableWith(
      'preconditions then an asserted outcome',
      given,
      given,
      thenStep,
    )
  })

  it('Should_AcceptWhenThenAnd_When_TheContinuationFollowsAThen', () => {
    expect(feature.scenario).type.toBeCallableWith(
      'an action then an asserted outcome and its continuation',
      given,
      firstWhen,
      thenStep,
      andThen,
    )
  })

  it('Should_AcceptAThenOnlyArray_When_NoActionPrecedesTheAssertions', () => {
    const thenOnly: readonly Step<'Then'>[] = [thenStep]
    expect(feature.scenario).type.toBeCallableWith('assertions built from a step array', thenOnly)
  })
})

describe('Then witness', () => {
  it('Should_RefuseAnEmptyHandler_When_AThenAssertsNothing', () => {
    expect(Then`the page loads`).type.not.toBeCallableWith(() => {})
  })

  it('Should_RefuseAVoidHandler_When_AThenReturnsNothing', () => {
    expect(Then`the page loads`).type.not.toBeCallableWith((): void => {})
  })

  it('Should_AcceptAnAssertion_When_AThenReturnsItsWitness', () => {
    expect(Then`the page loads`).type.toBeCallableWith((ctx: ThenContext) => ctx.expect(true).toBe(true))
  })
})
