import { And, But, capture, control, Given, Star, Then, When } from '@systemfsoftware/storybook-gherkin'
import type { AnyStep, Feature, Step, ThenContext, Witness } from '@systemfsoftware/storybook-gherkin'
import { describe, expect, it } from 'tstyche'

declare const feature: Feature<never>
declare const ctx: ThenContext

const accountExists = control('the user has an account', () => {})
const given = Given`the user ${capture('user')} has an account`(accountExists)
const firstWhen = When`the system greets the user`(() => {})
const secondWhen = When`the system greets the user a second time`(() => {})
const thenStep = Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true))
const andThen = And`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))
const butThen = But`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))
const starThen = Star`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))

declare const opaqueSteps: AnyStep[]
declare const opaqueStepArg: AnyStep
declare const ambiguousStepArg: AnyStep | readonly AnyStep[]
declare const phaseTuples: [Step<'Given'>] | [Step<'Then'>]

const whenOnlySteps: readonly Step<'When'>[] = [firstWhen]
const mixedKindSteps: readonly Step<'When' | 'Then'>[] = [firstWhen, thenStep]
const thenOnlySteps: readonly Step<'Then'>[] = [thenStep]
const continuationSteps: readonly Step<'Continuation'>[] = [andThen]
const thenOrContinuationSteps: readonly Step<'Then' | 'Continuation'>[] = [thenStep, andThen]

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

  it('Should_RefuseAWhenAfterAThen_When_TheActionFollowsAnAssertion', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'an action written after an asserted outcome',
      thenStep,
      firstWhen,
      thenStep,
    )
  })

  it('Should_RefuseALeadingContinuation_When_NothingPrecedesIt', () => {
    expect(feature.scenario).type.not.toBeCallableWith('a continuation with nothing before it', andThen, thenStep)
    expect(feature.scenario).type.not.toBeCallableWith('a continuation with nothing before it', butThen, thenStep)
    expect(feature.scenario).type.not.toBeCallableWith('a continuation with nothing before it', starThen, thenStep)
  })

  it('Should_RefuseAContinuationOfAGiven_When_ThePreconditionIsContinued', () => {
    expect(feature.scenario).type.not.toBeCallableWith('a precondition continued by And', given, andThen, thenStep)
    expect(feature.scenario).type.not.toBeCallableWith('a precondition continued by But', given, butThen, thenStep)
    expect(feature.scenario).type.not.toBeCallableWith('a precondition continued by *', given, starThen, thenStep)
  })

  it('Should_RefuseAWhenOnlyArray_When_NoOtherPhaseIsProven', () => {
    expect(feature.scenario).type.not.toBeCallableWith('an array of actions only', whenOnlySteps, thenStep)
  })

  it('Should_RefuseAContinuationArrayAfterAWhen_When_TheArrayResolvesToASecondWhen', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'an action continued by an array of continuations',
      given,
      firstWhen,
      continuationSteps,
      thenStep,
    )
  })

  it('Should_RefuseAMixedAssertionArrayAfterAWhen_When_ItMayResolveToASecondWhen', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'an action followed by an array of assertions and continuations',
      given,
      firstWhen,
      thenOrContinuationSteps,
    )
  })

  it('Should_RefuseAnOpaqueStepGroup_When_ItsElementKindIsAUnion', () => {
    expect(feature.scenario).type.not.toBeCallableWith('an opaque step array passed as one group', opaqueSteps)
    expect(feature.scenario).type.not.toBeCallableWith('a step array mixing actions and assertions', mixedKindSteps)
  })

  it('Should_RefuseAnOpaqueStep_When_AUnionKindCannotProveItsPhase', () => {
    expect(feature.scenario).type.not.toBeCallableWith(
      'an opaque step passed as one argument',
      given,
      opaqueStepArg,
      thenStep,
    )
    expect(feature.scenario).type.not.toBeCallableWith(
      'a step that may be a whole step group',
      given,
      ambiguousStepArg,
      thenStep,
    )
  })

  it('Should_RefuseASpreadOpaqueArray_When_ItIsNotATuple', () => {
    expect(feature.scenario).type.not.toBeCallableWith('an opaque step array spread into a scenario', ...opaqueSteps)
    expect(feature.scenario).type.not.toBeCallableWith(
      'a union of argument tuples spread into a scenario',
      ...phaseTuples,
    )
  })

  it('Should_AcceptGivensThen_When_ThePreconditionsLeadOneAssertion', () => {
    expect(feature.scenario).type.toBeCallableWith('preconditions then an asserted outcome', given, given, thenStep)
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
    expect(feature.scenario).type.toBeCallableWith('assertions built from a step array', thenOnlySteps)
  })

  it('Should_AcceptContinuationArraysAfterAThen_When_EveryElementContinuesTheAssertion', () => {
    expect(feature.scenario).type.toBeCallableWith(
      'assertions continued as an opaque array',
      given,
      firstWhen,
      thenStep,
      continuationSteps,
    )
    expect(feature.scenario).type.toBeCallableWith(
      'assertions continued as a mixed opaque array',
      given,
      firstWhen,
      thenStep,
      thenOrContinuationSteps,
    )
  })
})

describe('Then witness', () => {
  it('Should_RefuseAnEmptyHandler_When_AThenAssertsNothing', () => {
    expect(Then`the page loads`).type.not.toBeCallableWith(() => {})
  })

  it('Should_RefuseAVoidHandler_When_AThenReturnsNothing', () => {
    expect(Then`the page loads`).type.not.toBeCallableWith((): void => {})
  })

  it('Should_RefuseAnUnsettledWitness_When_TheHandlerResolvesToNothing', () => {
    expect(Then`the page loads`).type.not.toBeCallableWith(() => Promise.resolve())
  })

  it('Should_RefuseAnEmptyValue_When_ItIsNotTheWitnessAnAssertionMints', () => {
    expect<undefined>().type.not.toBeAssignableTo<Witness>()
  })

  it('Should_RefuseAnEmptyEventually_When_TheCallbackAssertsNothing', () => {
    expect(ctx.eventually).type.not.toBeCallableWith(() => {})
  })

  it('Should_AcceptAnAssertion_When_AThenReturnsItsWitness', () => {
    expect(Then`the page loads`).type.toBeCallableWith((ctx: ThenContext) => ctx.expect(true).toBe(true))
  })

  it('Should_AcceptAnAssertion_When_AnEventuallyCallbackReturnsItsWitness', () => {
    expect(ctx.eventually).type.toBeCallableWith(() => ctx.expect(true).toBe(true))
  })
})
