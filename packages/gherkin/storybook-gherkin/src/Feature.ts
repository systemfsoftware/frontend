import { Cause, Context, Effect, Exit, Fiber, Match } from 'effect'
import { dual } from 'effect/Function'
import type { Meta, PlayFunction, Renderer } from 'storybook/internal/csf'
import { expect as storybookExpect, screen } from 'storybook/test'
import type { TestContext } from 'vitest'

import {
  BackgroundNotGiven,
  CaptureDecodeFailed,
  EmptyScenario,
  ForeignWitness,
  GivenAfterAction,
  GivenContinuation,
  ManifestTagMissing,
  MissingThen,
  OutlineDuplicateRowName,
  OutlineEmpty,
  OutlineInconsistentKeys,
  OutlineMissingCapture,
  UnresolvedCapture,
  WhenAfterThen,
} from './Errors.schema.js'
import type {
  AnyKindStep,
  AnyStep,
  ConcreteKeyword,
  ExampleRow,
  PlayContext,
  SequenceGuard,
  StepModel,
  ThenContext,
  WhenContext,
} from './Steps.js'
import { displayPattern, isStep, renderStepText, resolveKeywords } from './Steps.js'
import { Witness } from './Witness.js'
import type { RealExpect } from './Witness.js'

export interface StoryInput<TArgs = unknown> {
  readonly name: string
  readonly beforeEach: PlayFunction<Renderer, TArgs>
  readonly play: PlayFunction<Renderer, TArgs>
}

export type CSF4Meta = Pick<Meta<Renderer>, '_tag'> & {
  readonly input: {
    readonly title?: string | undefined
    readonly tags?: readonly string[] | undefined
  }
}

export interface ScenarioOptions {
  /** Capture values for a plain (non-outline) scenario, keyed by capture name. */
  readonly with?: Readonly<Record<string, string>>
}

export interface FeatureOptions {
  /**
   * Context that interprets a scenario's step program at the play edge,
   * defaulting to `Context.empty()`. Supply a context carrying services
   * or a custom scheduler to make them available to the run.
   */
  readonly context?: Context.Context<never>
  /**
   * Keeps the feature's stories in the component manifest. Opting in requires
   * the literal `manifest` tag on the meta and no `!manifest` tag; the default
   * keeps the stories out and requires `!manifest`. The indexer reads tags
   * statically from the `preview.meta(...)` call, so the tag is never computed.
   */
  readonly manifest?: boolean
}

/**
 * Anything positional after the scenario name: a step, a step group from
 * `Steps(...)`, or — in first position only — an options object.
 */
export type StepArg<TArgs> = AnyKindStep<TArgs> | readonly AnyKindStep<TArgs>[]

/**
 * A scenario title that names a concrete situation in natural-language prose.
 * Two shape checks keep DAMP `Should_[Behavior]_When_[Condition]` unit-test
 * names — and every concatenated-token title shaped like one — out of the
 * call site:
 *  1. the literal must not start with `Should`;
 *  2. the literal must contain at least one ASCII space (a single-word title is
 *     a test name, not prose).
 * Either check failing maps to `ScenarioTitleRejected`, so the call fails to
 * type-check with the rule in the diagnostic. Non-literal titles (widened
 * `string`) pass through untouched — a runtime guard would catch those, but
 * the brand is the contract this skill ships.
 */
export type ScenarioTitle<T extends string> = T extends `Should${string}` ? ScenarioTitleRejected<T>
  : T extends `${string} ${string}` ? T
  : ScenarioTitleRejected<T>

/** A scenario title refused by the prose-shape check, carrying the rule in its message. */
export type ScenarioTitleRejected<T extends string> =
  | `Scenario titles are natural-language prose of a concrete situation, not DAMP Should_[Behavior]_When_[Condition] unit-test names. Got: ${T}`
  | `Scenario title must be natural-language prose (at least one space separates words); got: ${T}`

export interface ScenarioFn<TArgs> {
  <TName extends string, const TSteps extends readonly StepArg<TArgs>[]>(
    name: ScenarioTitle<TName>,
    ...steps: TSteps & SequenceGuard<TSteps>
  ): StoryInput<TArgs>
  <TName extends string, const TSteps extends readonly StepArg<TArgs>[]>(
    name: ScenarioTitle<TName>,
    options: ScenarioOptions,
    ...steps: TSteps & SequenceGuard<TSteps>
  ): StoryInput<TArgs>
}

export interface OutlineBuilder<TArgs> {
  readonly examples: (rows: readonly ExampleRow[]) => Record<string, StoryInput<TArgs>>
}

export interface OutlineFn<TArgs> {
  <TName extends string, const TSteps extends readonly StepArg<TArgs>[]>(
    name: ScenarioTitle<TName>,
    ...steps: TSteps & SequenceGuard<TSteps>
  ): OutlineBuilder<TArgs>
  <TName extends string, const TSteps extends readonly StepArg<TArgs>[]>(
    name: ScenarioTitle<TName>,
    options: ScenarioOptions,
    ...steps: TSteps & SequenceGuard<TSteps>
  ): OutlineBuilder<TArgs>
}

export interface RuleScope<TArgs> {
  readonly scenario: ScenarioFn<TArgs>
  readonly scenarioOutline: OutlineFn<TArgs>
}

export interface Feature<M extends CSF4Meta, TArgs = unknown> {
  readonly meta: M
  readonly type: <TNext>() => Feature<M, TNext>
  readonly background: (...steps: readonly AnyStep<TArgs>[]) => void
  readonly scenario: ScenarioFn<TArgs>
  readonly scenarioOutline: OutlineFn<TArgs>
  readonly rule: (name: string) => RuleScope<TArgs>
}

const displayKeyword = (model: StepModel): string => {
  if (model.keyword === 'Star') return '*'
  return model.keyword
}

type StepExpect = RealExpect

const vitestBrowserMode = (): boolean => Reflect.get(globalThis, '__vitest_browser__') === true

interface VitestWorkerGlobal {
  readonly current?: { readonly context?: TestContext }
}

const isVitestWorker = (value: unknown): value is VitestWorkerGlobal => typeof value === 'object' && value !== null

const vitestWorkerOf = <A = unknown>(value: A): VitestWorkerGlobal | undefined =>
  isVitestWorker(value) ? value : undefined

const vitestBrowserWorker = (): VitestWorkerGlobal | undefined => {
  if (!vitestBrowserMode()) return undefined
  return vitestWorkerOf(Reflect.get(globalThis, '__vitest_worker__'))
}

const currentContext = (worker: VitestWorkerGlobal): TestContext | undefined => {
  const current = worker.current
  if (current === undefined) return undefined
  return current.context
}

const contextExpect = (context: TestContext | undefined): TestContext['expect'] | undefined => context?.expect

const perTestExpect = (): TestContext['expect'] | undefined => {
  const worker = vitestBrowserWorker()
  if (worker === undefined) return undefined
  return contextExpect(currentContext(worker))
}

const isStepExpect = (value: unknown): value is StepExpect => typeof value === 'function'

const vitestExpect = (): StepExpect | undefined => {
  const fromVitest = perTestExpect()
  if (!isStepExpect(fromVitest)) return undefined
  return fromVitest
}

const storybookExpectStatic = (): StepExpect => {
  if (!isStepExpect(storybookExpect)) throw new Error('storybook/test no longer exports a callable expect')
  return storybookExpect
}

const resolveExpect = (): StepExpect => vitestExpect() ?? storybookExpectStatic()

const whenContext = <TArgs>(ctx: PlayContext<TArgs>): WhenContext => ({
  canvas: ctx.canvas,
  screen,
  userEvent: ctx.userEvent,
  abortSignal: ctx.abortSignal,
})

const thenContext = <TArgs>(ctx: PlayContext<TArgs>, real: StepExpect): ThenContext => {
  const then: ThenContext = {
    ...whenContext(ctx),
    expect: Witness.expect(() => then, real),
    eventually: Witness.eventually(() => then),
  }
  Witness.begin(then)
  return then
}

const stepContext = <TArgs>(
  resolved: ConcreteKeyword,
  ctx: PlayContext<TArgs>,
  expect: StepExpect,
): WhenContext | ThenContext => {
  if (resolved === 'Then') return thenContext(ctx, expect)
  return whenContext(ctx)
}

type AnyExit<A, E = unknown> = Exit.Exit<A, E>

const settleFrom = (
  settled: { resolve: (exit: Exit.Exit<void, CaptureDecodeFailed | ForeignWitness>) => void },
  exit: AnyExit<AnyExit<void, CaptureDecodeFailed | ForeignWitness>, never>,
): void => {
  settled.resolve(Exit.isSuccess(exit) ? exit.value : Exit.failCause(exit.cause))
}

const squashExit = <A>(exit: AnyExit<A>): A | undefined =>
  Exit.match(exit, {
    onSuccess: (value) => value,
    onFailure: (cause) => {
      if (Exit.hasInterrupts(exit)) return undefined
      throw Cause.squash(cause)
    },
  })

const runStep = <TArgs>(
  step: AnyStep<TArgs>,
  values: Readonly<Record<string, string>>,
  stepCtx: WhenContext | ThenContext,
  stepFn: PlayContext<TArgs>['step'],
): Effect.Effect<void, CaptureDecodeFailed | ForeignWitness> => {
  const label = `${displayKeyword(step.model)} ${renderStepText(step.model, values)}`
  return Effect.forkChild(step.run(values, stepCtx).pipe(Effect.exit)).pipe(
    Effect.flatMap((fiber) => {
      const settled = Promise.withResolvers<Exit.Exit<void, CaptureDecodeFailed | ForeignWitness>>()
      const removeObserver = fiber.addObserver((exit) => settleFrom(settled, exit))
      const polled = fiber.pollUnsafe()
      if (polled !== undefined) {
        settleFrom(settled, polled)
      }
      const bridge = (): Promise<void> => settled.promise.then(squashExit)
      return Effect.promise(() => Promise.resolve(stepFn(label, bridge))).pipe(
        Effect.flatMap(() => Fiber.join(fiber)),
        Effect.asVoid,
        Effect.ensuring(Effect.sync(() => settled.resolve(Exit.failCause(Cause.interrupt())))),
        Effect.ensuring(Effect.sync(() => removeObserver())),
        Effect.ensuring(Fiber.interrupt(fiber).pipe(Effect.asVoid)),
      )
    }),
  )
}

const resolvedEntries = <TArgs>(
  ordered: readonly AnyStep<TArgs>[],
): readonly { readonly resolved: ConcreteKeyword }[] => resolveKeywords(ordered.map((s) => s.model))

const keywordAt = (
  resolved: readonly { readonly resolved: ConcreteKeyword }[],
  index: number,
): ConcreteKeyword | undefined => resolved[index]?.resolved

const runPlayStep = <TArgs>(
  step: AnyStep<TArgs>,
  keyword: ConcreteKeyword | undefined,
  values: Readonly<Record<string, string>>,
  ctx: PlayContext<TArgs>,
  expect: StepExpect,
): Effect.Effect<void, CaptureDecodeFailed | ForeignWitness> =>
  Match.value(keyword).pipe(
    Match.when(undefined, () => Effect.void),
    Match.when('Given', () => Effect.void),
    Match.orElse((resolved) =>
      runStep(step, values, stepContext(contextKeyword(step.model.keyword, resolved), ctx, expect), ctx.step)
    ),
  )

const contextKeyword = (written: StepModel['keyword'], resolved: ConcreteKeyword): ConcreteKeyword =>
  Match.value(continuationKeyword(written)).pipe(
    Match.when(undefined, () => resolved),
    Match.orElse(() => 'Then' as const),
  )

const runControlStep = <TArgs>(
  step: AnyStep<TArgs>,
  keyword: ConcreteKeyword | undefined,
  values: Readonly<Record<string, string>>,
  ctx: PlayContext<TArgs>,
  stepCtx: WhenContext,
): Effect.Effect<void, CaptureDecodeFailed | ForeignWitness> =>
  Match.value(keyword).pipe(
    Match.when('Given', () => runStep(step, values, stepCtx, ctx.step)),
    Match.orElse(() => Effect.void),
  )

const executeSteps = <TArgs>(
  ordered: readonly AnyStep<TArgs>[],
  values: Readonly<Record<string, string>>,
  ctx: PlayContext<TArgs>,
): Effect.Effect<void, CaptureDecodeFailed | ForeignWitness> => {
  const resolved = resolvedEntries(ordered)
  const expect = resolveExpect()
  return Effect.forEach(
    ordered,
    (s, i) => runPlayStep(s, keywordAt(resolved, i), values, ctx, expect),
    { discard: true },
  )
}

const executeControls = <TArgs>(
  ordered: readonly AnyStep<TArgs>[],
  values: Readonly<Record<string, string>>,
  ctx: PlayContext<TArgs>,
): Effect.Effect<void, CaptureDecodeFailed | ForeignWitness> => {
  const resolved = resolvedEntries(ordered)
  const stepCtx = whenContext(ctx)
  return Effect.forEach(
    ordered,
    (s, i) => runControlStep(s, keywordAt(resolved, i), values, ctx, stepCtx),
    { discard: true },
  )
}

const interpretPlay = <A, E>(
  context: Context.Context<never>,
  program: Effect.Effect<A, E>,
  ctx: { readonly abortSignal: AbortSignal },
): Promise<A | undefined> => Effect.runPromiseExitWith(context)(program, { signal: ctx.abortSignal }).then(squashExit)

const rowValuesFor = (row: ExampleRow): Readonly<Record<string, string>> =>
  Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'name'))

const sortKeys = (keys: readonly string[]): readonly string[] => {
  const sorted = keys.slice()
  sorted.sort()
  return sorted
}

const assertNonEmptyScenario = (fullName: string, models: readonly StepModel[]): void => {
  if (models.length === 0) {
    throw EmptyScenario.make({ scenario: fullName })
  }
}

const isThen = (r: { readonly resolved: ConcreteKeyword }): boolean => r.resolved === 'Then'

const assertHasThen = (fullName: string, models: readonly StepModel[]): void => {
  if (!resolveKeywords(models).some(isThen)) {
    throw MissingThen.make({ scenario: fullName })
  }
}

const captureIsBound = (
  cap: { readonly default: string | undefined; readonly name: string },
  withRecord: Readonly<Record<string, string>>,
): boolean => {
  if (cap.default !== undefined) return true
  return Object.prototype.hasOwnProperty.call(withRecord, cap.name)
}

const assertCaptureBound = (
  fullName: string,
  stepModel: StepModel,
  cap: { readonly default: string | undefined; readonly name: string },
  withRecord: Readonly<Record<string, string>>,
): void => {
  if (captureIsBound(cap, withRecord)) return
  throw UnresolvedCapture.make({
    scenario: fullName,
    step: displayPattern(stepModel),
    capture: cap.name,
  })
}

const assertCapturesBound = (
  fullName: string,
  stepModel: StepModel,
  withRecord: Readonly<Record<string, string>>,
): void => {
  for (const cap of stepModel.captures) {
    assertCaptureBound(fullName, stepModel, cap, withRecord)
  }
}

const continuationKeyword = (keyword: StepModel['keyword']): 'And' | 'But' | 'Star' | undefined =>
  Match.value(keyword).pipe(
    Match.when('And', (k) => k),
    Match.when('But', (k) => k),
    Match.when('Star', (k) => k),
    Match.orElse(() => undefined),
  )

const throwIfResolvedGiven = (
  model: StepModel,
  keyword: 'And' | 'But' | 'Star',
  resolved: ConcreteKeyword | undefined,
): void => {
  if (resolved !== 'Given') return
  throw GivenContinuation.make({ step: displayPattern(model), keyword })
}

const assertNotGivenContinuation = (model: StepModel, resolved: ConcreteKeyword | undefined): void => {
  const keyword = continuationKeyword(model.keyword)
  if (keyword === undefined) return
  throwIfResolvedGiven(model, keyword, resolved)
}

const assertNoGivenContinuation = (models: readonly StepModel[]): void => {
  const resolved = resolveKeywords(models)
  models.forEach((model, i) => assertNotGivenContinuation(model, keywordAt(resolved, i)))
}

const throwIfGiven = (fullName: string, model: StepModel): void => {
  if (model.keyword !== 'Given') return
  throw GivenAfterAction.make({ scenario: fullName, step: displayPattern(model) })
}

const assertGivensLeadTheScenario = (fullName: string, models: readonly StepModel[]): void => {
  const firstAction = resolveKeywords(models).findIndex((entry) => entry.resolved !== 'Given')
  if (firstAction === -1) return
  models.slice(firstAction).forEach((model) => throwIfGiven(fullName, model))
}

const whenFollowsThen = (
  resolved: readonly { readonly resolved: ConcreteKeyword }[],
  index: number,
): boolean => {
  if (keywordAt(resolved, index) !== 'When') return false
  return resolved.slice(0, index).some(isThen)
}

const throwWhenAfterThen = (fullName: string, model: StepModel): never => {
  throw WhenAfterThen.make({ scenario: fullName, step: displayPattern(model) })
}

const assertWhenPrecedesThen = (fullName: string, models: readonly StepModel[]): void => {
  const resolved = resolveKeywords(models)
  models.forEach((model, i) => {
    if (whenFollowsThen(resolved, i)) throwWhenAfterThen(fullName, model)
  })
}

const assertStepOrder = (fullName: string, models: readonly StepModel[]): void => {
  assertNoGivenContinuation(models)
  assertGivensLeadTheScenario(fullName, models)
  assertWhenPrecedesThen(fullName, models)
}

const validateScenarioSteps = (
  fullName: string,
  models: readonly StepModel[],
  withRecord: Readonly<Record<string, string>>,
): void => {
  assertNonEmptyScenario(fullName, models)
  assertHasThen(fullName, models)
  assertStepOrder(fullName, models)
  for (const stepModel of models) {
    assertCapturesBound(fullName, stepModel, withRecord)
  }
}

const isScenarioOptions = <TArgs>(value: StepArg<TArgs> | ScenarioOptions): value is ScenarioOptions =>
  !isStep<TArgs>(value) && !Array.isArray(value)

const optionsIfPresent = <TArgs>(
  firstArg: StepArg<TArgs> | ScenarioOptions,
): ScenarioOptions | undefined => {
  if (!isScenarioOptions<TArgs>(firstArg)) return undefined
  return firstArg
}

const readOptions = <TArgs>(
  rest: readonly (StepArg<TArgs> | ScenarioOptions)[],
): ScenarioOptions | undefined => {
  const firstArg = rest[0]
  if (firstArg === undefined) return undefined
  return optionsIfPresent(firstArg)
}

const bodyAfterOptions = <TArgs>(
  rest: readonly (StepArg<TArgs> | ScenarioOptions)[],
  options: ScenarioOptions | undefined,
): readonly (StepArg<TArgs> | ScenarioOptions)[] => {
  if (options === undefined) return rest
  return rest.slice(1)
}

const pushInnerStep = <TArgs, I = unknown>(steps: AnyStep<TArgs>[], inner: I): void => {
  if (!isStep<TArgs>(inner)) {
    throw new TypeError(`Steps group contains a non-step value of type ${typeof inner}`)
  }
  steps.push(inner)
}

const pushStepGroup = <TArgs, I = unknown>(steps: AnyStep<TArgs>[], item: readonly I[]): void => {
  for (const inner of item) {
    pushInnerStep(steps, inner)
  }
}

const pushIfGroup = <TArgs>(
  steps: AnyStep<TArgs>[],
  item: StepArg<TArgs> | ScenarioOptions,
): void => {
  if (Array.isArray(item)) {
    pushStepGroup(steps, item)
    return
  }
  throw new TypeError(`Scenario arguments must be steps or step groups; got type ${typeof item}`)
}

const pushScenarioItem = <TArgs>(
  steps: AnyStep<TArgs>[],
  item: StepArg<TArgs> | ScenarioOptions,
): void => {
  if (isStep<TArgs>(item)) {
    steps.push(item)
    return
  }
  pushIfGroup(steps, item)
}

const parseScenarioArgs = <TArgs>(
  rest: readonly (StepArg<TArgs> | ScenarioOptions)[],
): { readonly options: ScenarioOptions | undefined; readonly steps: readonly AnyStep<TArgs>[] } => {
  const options = readOptions(rest)
  const body = bodyAfterOptions(rest, options)
  const steps: AnyStep<TArgs>[] = []
  for (const item of body) {
    pushScenarioItem(steps, item)
  }
  return { options, steps }
}

const qualifyName = (prefix: string, name: string): string => {
  if (prefix === '') return name
  return `${prefix}: ${name}`
}

const recordOrEmpty = (
  value: Readonly<Record<string, string>> | undefined,
): Readonly<Record<string, string>> => {
  if (value === undefined) return {}
  return value
}

const withRecordOf = (options: ScenarioOptions | undefined): Readonly<Record<string, string>> => {
  if (options === undefined) return {}
  return recordOrEmpty(options.with)
}

const makeScenario = <TArgs>(
  background: readonly AnyStep<TArgs>[],
  prefix: string,
  context: Context.Context<never>,
): ScenarioFn<TArgs> => {
  function scenario(
    name: string,
    ...steps: readonly StepArg<TArgs>[]
  ): StoryInput<TArgs>
  function scenario(
    name: string,
    options: ScenarioOptions,
    ...steps: readonly StepArg<TArgs>[]
  ): StoryInput<TArgs>
  function scenario(
    name: string,
    ...rest: readonly (StepArg<TArgs> | ScenarioOptions)[]
  ): StoryInput<TArgs> {
    const { options, steps } = parseScenarioArgs(rest)
    const fullName = qualifyName(prefix, name)
    const withRecord = withRecordOf(options)
    validateScenarioSteps(fullName, steps.map((s) => s.model), withRecord)
    return {
      name: fullName,
      beforeEach: (ctx: PlayContext<TArgs>) =>
        interpretPlay(context, executeControls([...background, ...steps], withRecord, ctx), ctx),
      play: (ctx: PlayContext<TArgs>) =>
        interpretPlay(context, executeSteps([...background, ...steps], withRecord, ctx), ctx),
    }
  }
  return scenario
}

const assertOutlineNonEmpty = (rows: readonly ExampleRow[], fullName: string): void => {
  if (rows.length === 0) throw OutlineEmpty.make({ outline: fullName })
}

const isNotName = (k: string): boolean => k !== 'name'

const keysExceptName = (row: object): readonly string[] => sortKeys(Object.keys(row).filter(isNotName))

const firstRowKeys = (rows: readonly ExampleRow[]): readonly string[] => {
  const first = rows[0]
  if (first === undefined) return []
  return keysExceptName(first)
}

const rememberRowName = (seen: Set<string>, row: ExampleRow, fullName: string): void => {
  if (seen.has(row.name)) {
    throw OutlineDuplicateRowName.make({ outline: fullName, rowName: row.name })
  }
  seen.add(row.name)
}

const keyAtMatches = (actual: readonly string[], expected: readonly string[], i: number): boolean =>
  actual[i] === expected[i]

const keysMatch = (actual: readonly string[], expected: readonly string[]): boolean => {
  if (actual.length !== expected.length) return false
  return actual.every((_, i) => keyAtMatches(actual, expected, i))
}

const assertKeysConsistent = (row: ExampleRow, firstKeys: readonly string[], fullName: string): void => {
  const actual = keysExceptName(row)
  if (keysMatch(actual, firstKeys)) return
  throw OutlineInconsistentKeys.make({
    outline: fullName,
    row: row.name,
    expected: [...firstKeys],
    actual: [...actual],
  })
}

const assertRowHasCapture = (row: ExampleRow, cap: string, fullName: string): void => {
  if (Object.prototype.hasOwnProperty.call(row, cap)) return
  throw OutlineMissingCapture.make({
    outline: fullName,
    row: row.name,
    capture: cap,
  })
}

const assertRowCaptures = (
  row: ExampleRow,
  captureNames: ReadonlySet<string>,
  fullName: string,
): void => {
  for (const cap of captureNames) {
    assertRowHasCapture(row, cap, fullName)
  }
}

const validateOneRow = (
  seenRowNames: Set<string>,
  row: ExampleRow,
  firstKeys: readonly string[],
  captureNames: ReadonlySet<string>,
  fullName: string,
): void => {
  rememberRowName(seenRowNames, row, fullName)
  assertKeysConsistent(row, firstKeys, fullName)
  assertRowCaptures(row, captureNames, fullName)
}

const validateOutlineRows = (
  rows: readonly ExampleRow[],
  captureNames: ReadonlySet<string>,
  fullName: string,
): void => {
  assertOutlineNonEmpty(rows, fullName)
  const seenRowNames = new Set<string>()
  const firstKeys = firstRowKeys(rows)
  for (const row of rows) {
    validateOneRow(seenRowNames, row, firstKeys, captureNames, fullName)
  }
}

const addModelCaptures = (captureNames: Set<string>, m: StepModel): void => {
  for (const c of m.captures) {
    captureNames.add(c.name)
  }
}

const collectCaptureNames = (models: readonly StepModel[]): Set<string> => {
  const captureNames = new Set<string>()
  for (const m of models) {
    addModelCaptures(captureNames, m)
  }
  return captureNames
}

const makeOutline = <TArgs>(
  background: readonly AnyStep<TArgs>[],
  prefix: string,
  context: Context.Context<never>,
): OutlineFn<TArgs> => {
  function outline(
    name: string,
    ...steps: readonly StepArg<TArgs>[]
  ): OutlineBuilder<TArgs>
  function outline(
    name: string,
    options: ScenarioOptions,
    ...steps: readonly StepArg<TArgs>[]
  ): OutlineBuilder<TArgs>
  function outline(
    name: string,
    ...rest: readonly (StepArg<TArgs> | ScenarioOptions)[]
  ): OutlineBuilder<TArgs> {
    const { options, steps } = parseScenarioArgs(rest)
    const fullName = qualifyName(prefix, name)
    const withRecord = withRecordOf(options)
    const models = steps.map((s) => s.model)
    assertNonEmptyScenario(fullName, models)
    assertHasThen(fullName, models)
    assertStepOrder(fullName, models)
    const captureNames = collectCaptureNames(models)

    const buildRowSpec = (row: ExampleRow): StoryInput<TArgs> => {
      const values = { ...withRecord, ...rowValuesFor(row) }
      return {
        name: `${fullName} — ${row.name}`,
        beforeEach: (ctx: PlayContext<TArgs>) =>
          interpretPlay(
            context,
            executeControls([...background, ...steps], values, ctx),
            ctx,
          ),
        play: (ctx: PlayContext<TArgs>) =>
          interpretPlay(
            context,
            executeSteps([...background, ...steps], values, ctx),
            ctx,
          ),
      }
    }

    const examples = (rows: readonly ExampleRow[]): Record<string, StoryInput<TArgs>> => {
      validateOutlineRows(rows, captureNames, fullName)
      const out: Record<string, StoryInput<TArgs>> = {}
      for (const row of rows) out[row.name] = buildRowSpec(row)
      return out
    }

    const builder: OutlineBuilder<TArgs> = { examples }
    return builder
  }
  return outline
}

const assertResolvedGiven = <TArgs>(step: AnyStep<TArgs>, resolved: ConcreteKeyword): void => {
  if (resolved === 'Given') return
  throw BackgroundNotGiven.make({
    step: displayPattern(step.model),
    resolved,
  })
}

const assertBackgroundResolved = <TArgs>(
  step: AnyStep<TArgs>,
  resolvedEntry: { readonly resolved: ConcreteKeyword } | undefined,
): void => {
  if (resolvedEntry === undefined) return
  assertResolvedGiven(step, resolvedEntry.resolved)
}

const assertBackgroundStep = <TArgs>(
  step: AnyStep<TArgs> | undefined,
  resolvedEntry: { readonly resolved: ConcreteKeyword } | undefined,
): void => {
  if (step === undefined) return
  assertBackgroundResolved(step, resolvedEntry)
}

const makeBackground = <TArgs>(background: AnyStep<TArgs>[]) => (...steps: readonly AnyStep<TArgs>[]): void => {
  const resolvedKeywords = resolveKeywords(steps.map((s) => s.model))
  for (let i = 0; i < steps.length; i++) {
    assertBackgroundStep(steps[i], resolvedKeywords[i])
  }
  assertNoGivenContinuation(steps.map((s) => s.model))
  background.push(...steps)
}

const makeFeature = <M extends CSF4Meta, TArgs = unknown>(
  meta: M,
  context: Context.Context<never>,
): Feature<M, TArgs> => {
  const background: AnyStep<TArgs>[] = []
  const feature: Feature<M, TArgs> = {
    meta,
    type: <TNext>(): Feature<M, TNext> => makeFeature<M, TNext>(meta, context),
    background: makeBackground<TArgs>(background),
    scenario: makeScenario<TArgs>(background, '', context),
    scenarioOutline: makeOutline<TArgs>(background, '', context),
    rule: (ruleName: string): RuleScope<TArgs> => ({
      scenario: makeScenario<TArgs>(background, ruleName, context),
      scenarioOutline: makeOutline<TArgs>(background, ruleName, context),
    }),
  }
  return feature
}

const contextOf = (options: FeatureOptions): Context.Context<never> => {
  if (options.context === undefined) return Context.empty()
  return options.context
}

const carriesTag = (meta: CSF4Meta, tag: string): boolean => meta.input.tags?.includes(tag) === true

const manifestOptedIn = (meta: CSF4Meta): boolean => carriesTag(meta, 'manifest') && !carriesTag(meta, '!manifest')

const manifestAllowed = (meta: CSF4Meta, options: FeatureOptions): boolean =>
  options.manifest === true ? manifestOptedIn(meta) : carriesTag(meta, '!manifest')

const manifestTagsConflict = (meta: CSF4Meta): boolean => carriesTag(meta, 'manifest') && carriesTag(meta, '!manifest')

const defaultRefusal = (options: FeatureOptions): 'opted-in-without-tag' | 'no-tag' =>
  options.manifest === true ? 'opted-in-without-tag' : 'no-tag'

const manifestRefusal = (meta: CSF4Meta, options: FeatureOptions): ManifestTagMissing['reason'] =>
  manifestTagsConflict(meta) ? 'both-tags' : defaultRefusal(options)

const metaTitle = (meta: CSF4Meta): string => meta.input.title ?? '(untitled)'

const assertManifestTag = <M extends CSF4Meta>(meta: M, options: FeatureOptions): void => {
  if (manifestAllowed(meta, options)) return
  throw ManifestTagMissing.make({ title: metaTitle(meta), reason: manifestRefusal(meta, options) })
}

const featureImpl = <M extends CSF4Meta>(meta: M, options: FeatureOptions): Feature<M> => {
  assertManifestTag(meta, options)
  return makeFeature<M>(meta, contextOf(options))
}

export const feature: {
  <M extends CSF4Meta>(options: FeatureOptions): (meta: M) => Feature<M>
  <M extends CSF4Meta>(meta: M, options: FeatureOptions): Feature<M>
} = dual(2, featureImpl)
