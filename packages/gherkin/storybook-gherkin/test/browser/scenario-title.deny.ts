import type { Feature } from '../../src/Feature.js'

declare const feature: Feature<never>

// Compile-time denial: a DAMP title must not typecheck. The functions are never
// invoked — the @ts-expect-error directives are verified by `pnpm typecheck`.
export const denyDampTitle = (): void => {
  // @ts-expect-error scenario titles are prose, never DAMP Should_[Behavior]_When_[Condition]
  feature.scenario('Should_ReportARegression_When_ACheckStartsFailing', [])
}

export const denyDampTitleWithOptions = (): void => {
  // @ts-expect-error scenario titles are prose, never DAMP Should_[Behavior]_When_[Condition]
  feature.scenario('Should_ReportARegression_When_ACheckStartsFailing', {}, [])
}

export const denyConcatenatedDampTitle = (): void => {
  // @ts-expect-error scenario titles are prose, never a concatenated-token DAMP shape
  feature.scenario('Reports_A_Regression_When_Check_Fails', [])
}

export const denyCamelCaseDampTitle = (): void => {
  // @ts-expect-error scenario titles are prose, never a CamelCase DAMP shape
  feature.scenario('ACheckThatFailsIsReportedAsARegression', [])
}

export const denySnakeCaseDampTitle = (): void => {
  // @ts-expect-error scenario titles are prose, never a snake_case DAMP shape
  feature.scenario('reports_a_regression_when_check_fails', [])
}

export const denySingleWordTitle = (): void => {
  // @ts-expect-error scenario titles are prose, at least one space separates words
  feature.scenario('Login', [])
}

export const denyDampOutlineTitle = (): void => {
  // @ts-expect-error outline titles are prose, never DAMP Should_[Behavior]_When_[Condition]
  feature.scenarioOutline('Should_ReportARegression_When_ACheckStartsFailing', [])
}

export const denyDampRuleScenarioTitle = (): void => {
  // @ts-expect-error rule scenario titles are prose, never DAMP Should_[Behavior]_When_[Condition]
  feature.rule('a failing check').scenario('Should_ReportARegression_When_ACheckStartsFailing', [])
}

export const denyDampRuleOutlineTitle = (): void => {
  // @ts-expect-error rule outline titles are prose, never DAMP Should_[Behavior]_When_[Condition]
  feature.rule('a failing check').scenarioOutline('Should_ReportARegression_When_ACheckStartsFailing', [])
}
