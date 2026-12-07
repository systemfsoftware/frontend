import type { Feature } from '../../src/Feature.js'
import { And, capture, control, Given, Then, When } from '../../src/index.js'
import type { AnyStep, Step } from '../../src/index.js'

declare const feature: Feature<never>

const accountExists = control('the user has an account', () => {})

const given = Given`the user ${capture('user')} has an account`(accountExists)
const firstWhen = When`the system greets the user`(() => {})
const secondWhen = When`the system greets the user a second time`(() => {})
const thenStep = Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true))
const andThen = And`the greeting stays visible`((ctx) => ctx.expect(true).toBe(true))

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

const opaqueSteps: AnyStep[] = [given, firstWhen, thenStep]

const denyOpaqueStepArray = (): void => {
  // @ts-expect-error an opaque AnyStep array carries a union kind, so it is refused as a second When
  feature.scenario('an opaque step array passed as one group', opaqueSteps)
}

declare const opaqueStepArg: AnyStep

const denyOpaqueStepArg = (): void => {
  // @ts-expect-error a single step carrying a union kind cannot prove its phase, so it is refused as a second When
  feature.scenario('an opaque step passed as one argument', given, opaqueStepArg, thenStep)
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
void denyOpaqueStepArray
void denyOpaqueStepArg
void denyMixedKindStepArray
void allowGivenPreconditionsThen
void allowWhenThenAnd
