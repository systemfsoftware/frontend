import type { Feature } from '../../src/Feature.js'
import { And, But, capture, control, Given, Star, Then, When } from '../../src/index.js'
import type { AnyStep, Step } from '../../src/index.js'

declare const feature: Feature<never>

const accountExists = control('the user has an account', () => {})

const given = Given`the user ${capture('user')} has an account`(accountExists)
const firstWhen = When`the system greets the user`(() => {})
const secondWhen = When`the system greets the user a second time`(() => {})
const thenStep = Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true))
const andThen = And`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))
const butThen = But`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))
const starThen = Star`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))

const denyTwoWhens = (): void => {
  // @ts-expect-error a second When is refused; an And after a When counts as that second When
  feature.scenario('two actions in one scenario', firstWhen, secondWhen, thenStep)
}

const denyAndAfterWhen = (): void => {
  // @ts-expect-error an And after a When resolves to When, so the sequence holds a second When
  feature.scenario('an action continued by And', firstWhen, andThen, thenStep)
}

const denyGivenAfterWhen = (): void => {
  // @ts-expect-error a Given after a When is refused; preconditions run before the first render
  feature.scenario('a precondition written after an action', firstWhen, given, thenStep)
}

const denyNoThen = (): void => {
  // @ts-expect-error a scenario without a Then asserts nothing
  feature.scenario('an action with no asserted outcome', given, firstWhen)
}

const denyWhenAfterThen = (): void => {
  // @ts-expect-error a When after a Then is refused; an assertion must follow its action
  feature.scenario('an action written after an asserted outcome', thenStep, firstWhen, thenStep)
}

const denyLeadingAnd = (): void => {
  // @ts-expect-error an And with no keyword before it has nothing to continue
  feature.scenario('a continuation with nothing before it', andThen, thenStep)
}

const denyLeadingBut = (): void => {
  // @ts-expect-error a But with no keyword before it has nothing to continue
  feature.scenario('a continuation with nothing before it', butThen, thenStep)
}

const denyLeadingStar = (): void => {
  // @ts-expect-error a * with no keyword before it has nothing to continue
  feature.scenario('a continuation with nothing before it', starThen, thenStep)
}

const denyAndAfterGiven = (): void => {
  // @ts-expect-error an And after a Given continues it into a step handler; write its own Given
  feature.scenario('a precondition continued by And', given, andThen, thenStep)
}

const denyButAfterGiven = (): void => {
  // @ts-expect-error a But after a Given continues it into a step handler; write its own Given
  feature.scenario('a precondition continued by But', given, butThen, thenStep)
}

const denyStarAfterGiven = (): void => {
  // @ts-expect-error a * after a Given continues it into a step handler; write its own Given
  feature.scenario('a precondition continued by *', given, starThen, thenStep)
}

const whenOnlySteps: readonly Step<'When'>[] = [firstWhen]

const denyWhenOnlyStepArray = (): void => {
  // @ts-expect-error an opaque array of actions cannot prove a single When
  feature.scenario('an array of actions only', whenOnlySteps, thenStep)
}

const continuationSteps: readonly Step<'Continuation'>[] = [andThen]

const allowContinuationArrayAfterThen = (): void => {
  feature.scenario('assertions continued as an opaque array', given, firstWhen, thenStep, continuationSteps)
}

const thenOrContinuationSteps: readonly Step<'Then' | 'Continuation'>[] = [thenStep, andThen]

const allowThenOrContinuationArrayAfterThen = (): void => {
  feature.scenario('assertions continued as a mixed opaque array', given, firstWhen, thenStep, thenOrContinuationSteps)
}

const opaqueSteps: AnyStep[] = [given, firstWhen, thenStep]

const denySpreadOpaqueStepArray = (): void => {
  // @ts-expect-error a spread opaque array is not a tuple, so the guard sees no Then and answers NoThen
  feature.scenario('an opaque step array spread into a scenario', ...opaqueSteps)
}

const denyOpaqueStepArray = (): void => {
  // @ts-expect-error an opaque AnyStep array's element kind is a union, so no single phase is proven
  feature.scenario('an opaque step array passed as one group', opaqueSteps)
}

declare const opaqueStepArg: AnyStep

const denyOpaqueStepArg = (): void => {
  // @ts-expect-error a single step carrying a union kind cannot prove its phase
  feature.scenario('an opaque step passed as one argument', given, opaqueStepArg, thenStep)
}

declare const ambiguousStepArg: AnyStep | readonly AnyStep[]

const denyAmbiguousStepArg = (): void => {
  // @ts-expect-error an argument typed as a step or a step array is neither, so it is refused
  feature.scenario('a step that may be a whole step group', given, ambiguousStepArg, thenStep)
}

declare const phaseTuples: [Step<'Given'>] | [Step<'Then'>]

const denyUnionOfTupleSpreads = (): void => {
  // @ts-expect-error a union of argument tuples spread into a scenario has no single sequence
  feature.scenario('a union of argument tuples spread into a scenario', ...phaseTuples)
}

const mixedKindSteps: readonly Step<'When' | 'Then'>[] = [firstWhen, thenStep]

const denyMixedKindStepArray = (): void => {
  // @ts-expect-error a step array whose kind is a union cannot prove a single sequence
  feature.scenario('a step array mixing actions and assertions', mixedKindSteps)
}

const allowGivenPreconditionsThen = (): void => {
  feature.scenario('preconditions then an asserted outcome', given, given, thenStep)
}

const allowWhenThenAnd = (): void => {
  feature.scenario('an action then an asserted outcome and its continuation', given, firstWhen, thenStep, andThen)
}

void denyTwoWhens
void denyAndAfterWhen
void denyGivenAfterWhen
void denyNoThen
void denyWhenAfterThen
void denyLeadingAnd
void denyLeadingBut
void denyLeadingStar
void denyAndAfterGiven
void denyButAfterGiven
void denyStarAfterGiven
void denyWhenOnlyStepArray
void allowContinuationArrayAfterThen
void allowThenOrContinuationArrayAfterThen
void denySpreadOpaqueStepArray
void denyOpaqueStepArray
void denyOpaqueStepArg
void denyAmbiguousStepArg
void denyUnionOfTupleSpreads
void denyMixedKindStepArray
void allowGivenPreconditionsThen
void allowWhenThenAnd
