import { Array as Arr, Effect, Match, Schema } from 'effect'
import { dual } from 'effect/Function'
import type { Canvas as StorybookCanvas } from 'storybook/internal/csf'
import type { screen, UserEventObject } from 'storybook/test'
import type { Simplify, UnionToIntersection } from 'type-fest'

import type { AnyConstraintDecoder, Capture } from './Capture.js'
import { isControl } from './Control.js'
import type { Control } from './Control.js'
import { CaptureDecodeFailed, DuplicateCapture, ForeignWitness } from './Errors.schema.js'
import { Witness } from './Witness.js'
import type { ThenResult, WitnessEventually, WitnessExpect } from './Witness.js'

export type Keyword = 'Given' | 'When' | 'Then' | 'And' | 'But' | 'Star'

export type ConcreteKeyword = 'Given' | 'When' | 'Then'

type AnyValue<V = unknown> = V
type AnyEffect<E, R, A = unknown> = Effect.Effect<A, E, R>

export interface CaptureModel {
  readonly name: string
  /** Service-free decode view — the v4 counterpart of the removed no-context alias. */
  readonly schema: AnyConstraintDecoder | undefined
  readonly default: string | undefined
}

export interface StepModel {
  readonly keyword: Keyword
  /** Static segments around the holes — length is always captures.length + 1. */
  readonly parts: readonly string[]
  readonly captures: readonly CaptureModel[]
}

export type ExampleRow = { readonly name: string } & Readonly<Record<string, string>>

const emptyIfMissing = (part: string | undefined): string => {
  if (part === undefined) return ''
  return part
}

const joinStep = (
  step: StepModel,
  renderHole: (cap: CaptureModel) => string,
): string =>
  [
    emptyIfMissing(step.parts[0]),
    ...step.captures.flatMap((cap, i) => [renderHole(cap), emptyIfMissing(step.parts[i + 1])]),
  ].join('')

export const displayPattern = (step: StepModel): string => joinStep(step, (cap) => `{${cap.name}}`)

const firstString = (left: string | undefined, right: string): string => {
  if (left !== undefined) return left
  return right
}

const holeText = (cap: CaptureModel, values: Readonly<Record<string, string>>): string => {
  const fromValues = values[cap.name]
  if (fromValues !== undefined) return fromValues
  return firstString(cap.default, `{${cap.name}}`)
}

const renderStepTextImpl = (step: StepModel, values: Readonly<Record<string, string>>): string =>
  joinStep(step, (cap) => holeText(cap, values))

export const renderStepText: {
  (values: Readonly<Record<string, string>>): (step: StepModel) => string
  (step: StepModel, values: Readonly<Record<string, string>>): string
} = dual(2, renderStepTextImpl)

const resolveKeyword = (keyword: Keyword, previous: ConcreteKeyword): ConcreteKeyword =>
  Match.value(keyword).pipe(
    Match.when('Given', () => 'Given' as const),
    Match.when('When', () => 'When' as const),
    Match.when('Then', () => 'Then' as const),
    Match.when('And', () => previous),
    Match.when('But', () => previous),
    Match.when('Star', () => previous),
    Match.exhaustive,
  )

export const resolveKeywords = <S extends { readonly keyword: Keyword }>(
  steps: readonly S[],
): readonly (S & { readonly resolved: ConcreteKeyword })[] => {
  const initial: ConcreteKeyword = 'Given'
  return Arr.mapAccum(steps, initial, (previous: ConcreteKeyword, s) => {
    const resolved = resolveKeyword(s.keyword, previous)
    return [resolved, { ...s, resolved }]
  })[1]
}

export type Canvas = StorybookCanvas

export type StepFn = (label: string, fn: () => Promise<void>) => Promise<void> | void

export interface Report<Result = unknown> {
  readonly type: string
  readonly version?: number
  readonly result: Result
  readonly status: 'failed' | 'passed' | 'warning'
}

export interface ReportingAPI {
  readonly reports: Report[]
  readonly addReport: (report: Report) => void
}

export interface PlayContext<TArgs = unknown> {
  readonly canvas: Canvas
  readonly canvasElement: HTMLElement
  readonly step: StepFn
  readonly userEvent: UserEventObject
  readonly args: TArgs
  readonly globals: Record<string, AnyValue>
  readonly parameters: Record<string, AnyValue>
  readonly loaded: Record<string, AnyValue>
  readonly abortSignal: AbortSignal
  readonly reporting: ReportingAPI
}

export interface WhenContext {
  readonly canvas: Canvas
  readonly screen: typeof screen
  readonly userEvent: UserEventObject
  /**
   * Fires on story teardown (remount, navigation, HMR). Since the 2026-08-09
   * Effect-composition refactor, the play edge interrupts the in-flight step
   * on abort — steps no longer run to completion after teardown. The step
   * handler's own promise is abandoned, not cancelled: observe this signal
   * for cleanup or to race long-running work.
   */
  readonly abortSignal: AbortSignal
}

export interface ThenContext extends WhenContext {
  readonly expect: WitnessExpect
  readonly eventually: WitnessEventually
}

export type Hole = Capture | string | number

export type CapsOf<THoles extends readonly Hole[]> = THoles extends readonly [] ? {}
  : Simplify<
    UnionToIntersection<
      { [K in keyof THoles]: THoles[K] extends Capture<infer N, infer A> ? { [P in N]: A } : {} }[number]
    >
  >

export type StepPhase = 'Given' | 'When' | 'Then'
export type ContinuationKind = 'Continuation'
export type StepKind = StepPhase | ContinuationKind

export type WrittenKeyword<K extends StepKind> = K extends ContinuationKind ? 'And' | 'But' | 'Star' : K

/** A `Given` and a `When` assert nothing; a `Then` and a continuation mint witnesses. */
export type StepResultOf<K extends StepKind> = [K] extends ['Given' | 'When'] ? void : ThenResult

export type StepHandler<TCaps, TCtx extends WhenContext = WhenContext, TResult = void> = (
  ctx: TCtx,
  caps: TCaps,
) => TResult | Promise<TResult>

const STEP_TAG = 'Step'
export const StepTag = { _tag: STEP_TAG } as const
export type StepTag = typeof StepTag

export interface Step<K extends StepKind = StepPhase, _TArgs = unknown> extends StepTag {
  readonly model: StepModel & { readonly keyword: WrittenKeyword<K> }
  readonly run: (
    values: Readonly<Record<string, string>>,
    ctx: WhenContext | ThenContext,
  ) => Effect.Effect<void, CaptureDecodeFailed | ForeignWitness>
}

export type AnyStep<TArgs = unknown> =
  | Step<'Given', TArgs>
  | Step<'When', TArgs>
  | Step<'Then', TArgs>
  | Step<ContinuationKind, TArgs>

/**
 * A step whose kind is not yet known, or not a single kind. `Step` is covariant
 * in its keyword, so every `AnyStep` member is one of these; a union kind, or a
 * union of steps, is also one, and the sequence guard refuses it.
 */
export type AnyKindStep<TArgs = unknown> = Step<StepKind, TArgs>

export interface StepBuilder<
  THoles extends readonly Hole[],
  TCtx extends WhenContext = WhenContext,
  TKind extends StepKind = 'When',
  TArgs = unknown,
> {
  (handler: StepHandler<CapsOf<THoles>, TCtx, StepResultOf<TKind>>): Step<TKind, TArgs>
}

export type ThenStepBuilder<THoles extends readonly Hole[], TArgs = unknown> = StepBuilder<
  THoles,
  ThenContext,
  'Then',
  TArgs
>

export type ContinuationStepBuilder<THoles extends readonly Hole[], TArgs = unknown> = StepBuilder<
  THoles,
  ThenContext,
  ContinuationKind,
  TArgs
>

export interface GivenStepBuilder<THoles extends readonly Hole[], TArgs = unknown> {
  (registered: Control<CapsOf<THoles>>): Step<'Given', TArgs>
}

export type StepCtor<TCtx extends WhenContext = WhenContext, TKind extends StepKind = 'When'> = {
  <const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): StepBuilder<THoles, TCtx, TKind>
  <TArgs, const THoles extends readonly Hole[] = readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): StepBuilder<THoles, TCtx, TKind, TArgs>
}

export type ThenStepCtor = StepCtor<ThenContext, 'Then'>

export type ContinuationStepCtor = StepCtor<ThenContext, ContinuationKind>

export type GivenStepCtor = {
  <const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): GivenStepBuilder<THoles>
  <TArgs, const THoles extends readonly Hole[] = readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): GivenStepBuilder<THoles, TArgs>
}

export type SequenceRule =
  | 'SecondWhen'
  | 'GivenContinuation'
  | 'GivenAfterWhen'
  | 'WhenAfterThen'
  | 'OpaqueSequence'
  | 'NoThen'

/**
 * The brand key that marks a refused sequence verdict.
 *
 * @since 4.0.0
 */
export const sequenceViolation: unique symbol = Symbol.for('@systemfsoftware/storybook-gherkin/SequenceViolation')

/** The refusal of a sequence with the rule it broke, branded by {@link sequenceViolation}. */
export type SequenceViolation<Rule extends SequenceRule> = {
  readonly [sequenceViolation]: Rule
}

/**
 * The step arguments a scenario passes to the sequence guard.
 */
export type SequenceArgs = readonly (AnyKindStep | readonly AnyKindStep[])[]

/**
 * The whole journey as one literal: nothing yet, one `When`, or at least one
 * `Then`. A `Given` leaves `Initial` unchanged because preconditions run before
 * the first render, so they never follow an action.
 */
export type SequenceState = 'Initial' | 'AfterWhen' | 'AfterThen'

/** A sequence check that accepted its steps and reached state `S`. */
export interface SequenceOk<S extends SequenceState> {
  readonly ok: true
  readonly state: S
}

/** A sequence check that refused its steps with the rule they broke. */
export interface SequenceBad<Rule extends SequenceRule> {
  readonly ok: false
  readonly rule: Rule
}

/**
 * The sequence kind of one step or step type, resolving continuations to
 * `ContinuationKind`.
 *
 * Rule for this guard: no conditional type may distribute over its input. A
 * naked `X extends Y` over a union judges each member separately and answers a
 * union of verdicts, and one acceptable member then satisfies the guard. Every
 * tested parameter is therefore wrapped in a one-element tuple: write `[X]`
 * around the tested type, never a bare `X extends`. One table then decides the
 * next state from the whole kind and the whole current state, so a union kind
 * matches no row and is refused instead of read one member at a time.
 */
export type KindOf<S> = [S] extends [{ readonly model: { readonly keyword: infer W extends Keyword } }]
  ? [W] extends ['And' | 'But' | 'Star'] ? ContinuationKind : W
  : never

/**
 * The transition table: one row per phase, tested against the whole state. A
 * continuation takes the phase before it, so `And` after a `Then` is a `Then`
 * and after a `When` is a second `When`; with nothing before it, it would be a
 * `Given` written as a step handler, which the runtime refuses and so does this
 * table.
 */
export type PhaseTransition<K, S extends SequenceState> = [K] extends [never] ? SequenceBad<'OpaqueSequence'>
  : [K] extends ['Given'] ? [S] extends ['Initial'] ? SequenceOk<'Initial'>
    : SequenceBad<'GivenAfterWhen'>
  : [K] extends ['When'] ? [S] extends ['Initial'] ? SequenceOk<'AfterWhen'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceBad<'WhenAfterThen'>
  : [K] extends ['Then'] ? SequenceOk<'AfterThen'>
  : [K] extends [ContinuationKind] ? [S] extends ['Initial'] ? SequenceBad<'GivenContinuation'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceOk<'AfterThen'>
  : SequenceBad<'OpaqueSequence'>

/**
 * An opaque array's element kind is judged as a whole because its length is
 * unknown, so the array is accepted only where every element it may hold is
 * legal. It advances the state to what its weakest element guarantees: an array
 * of `Then` proves an assertion, while a mixed `Then`/continuation array may
 * hold no `Then` at all and so proves none on its own. After a `When` it is
 * therefore refused as a second `When`, which a leading continuation would
 * resolve to; after a `Then` it stays accepted.
 */
export type OpaqueArrayTransition<E, S extends SequenceState> = [E] extends [Step<'Given'>]
  ? [S] extends ['Initial'] ? SequenceOk<'Initial'>
  : SequenceBad<'GivenAfterWhen'>
  : [E] extends [Step<'When'>] ? [S] extends ['Initial' | 'AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceBad<'WhenAfterThen'>
  : [E] extends [Step<'Then'>] ? SequenceOk<'AfterThen'>
  : [E] extends [Step<'Then' | ContinuationKind>] ? [S] extends ['Initial'] ? SequenceBad<'GivenContinuation'>
    : [S] extends ['AfterWhen'] ? SequenceBad<'SecondWhen'>
    : SequenceOk<S>
  : SequenceBad<'OpaqueSequence'>

/** The step group inside one scenario argument. */
export type ArgGroup<A> = Extract<A, readonly AnyKindStep[]>

/** The verdict for one scenario step argument, including a whole step group. */
export type ArgVerdict<A, S extends SequenceState> = [A] extends [readonly AnyKindStep[]]
  ? number extends ArgGroup<A>['length'] ? OpaqueArrayTransition<ArgGroup<A>[number], S>
  : SequenceVerdict<ArgGroup<A>, S>
  : SingleArgVerdict<A, S>

/** The verdict for one single step argument, judged by its step kind. */
export type SingleArgVerdict<A, S extends SequenceState> = [A] extends [AnyKindStep]
  ? [KindOf<A>] extends [never] ? SequenceBad<'OpaqueSequence'>
  : PhaseTransition<KindOf<A>, S>
  : SequenceBad<'OpaqueSequence'>

/** The verdict after checking every argument in `Args` from state `S` onward. */
export type SequenceVerdict<Args extends SequenceArgs, S extends SequenceState> = [Args] extends [
  readonly [infer H, ...infer R],
] ? NextSequenceVerdict<ArgVerdict<H, S>, R>
  : SequenceOk<S>

/** Continues a sequence check with the remaining arguments after a verdict. */
export type NextSequenceVerdict<V, Rest> = [V] extends [SequenceOk<infer S2 extends SequenceState>]
  ? [Rest] extends [SequenceArgs] ? SequenceVerdict<Rest, S2>
  : SequenceOk<S2>
  : [V] extends [SequenceBad<SequenceRule>] ? V
  : SequenceBad<'OpaqueSequence'>

/** Turns the final sequence verdict into an accepted marker or the broken rule. */
export type GuardVerdict<V> = [V] extends [SequenceOk<infer S extends SequenceState>]
  ? [S] extends ['AfterThen'] ? object
  : SequenceViolation<'NoThen'>
  : [V] extends [SequenceBad<infer Rule extends SequenceRule>] ? SequenceViolation<Rule>
  : SequenceViolation<'OpaqueSequence'>

/** Refuses a scenario step sequence that breaks the Given/When/Then order. */
export type SequenceGuard<Args extends SequenceArgs> = GuardVerdict<SequenceVerdict<Args, 'Initial'>>

const partAt = (statics: TemplateStringsArray, index: number): string => emptyIfMissing(statics[index])

const appendLiteral = (current: string, literal: string, trailing: string): string => current + literal + trailing

const consumeNonStringHole = (
  current: string,
  hole: Exclude<Hole, string>,
  trailing: string,
  parts: string[],
  captures: CaptureModel[],
): string => {
  if (typeof hole === 'number') return appendLiteral(current, String(hole), trailing)
  parts.push(current)
  captures.push({ name: hole.name, schema: hole.schema, default: hole.default })
  return trailing
}

const consumeHole = (
  current: string,
  hole: Hole,
  trailing: string,
  parts: string[],
  captures: CaptureModel[],
): string => {
  if (typeof hole === 'string') return appendLiteral(current, hole, trailing)
  return consumeNonStringHole(current, hole, trailing, parts, captures)
}

const rememberCapture = (model: StepModel, seen: Set<string>, cap: CaptureModel): void => {
  if (seen.has(cap.name)) {
    throw DuplicateCapture.make({ step: displayPattern(model), capture: cap.name })
  }
  seen.add(cap.name)
}

const assertUniqueCaptures = (model: StepModel, captures: readonly CaptureModel[]): void => {
  const seen = new Set<string>()
  for (const cap of captures) {
    rememberCapture(model, seen, cap)
  }
}

const buildModel = <K extends Keyword>(
  keyword: K,
  statics: TemplateStringsArray,
  holes: readonly Hole[],
): StepModel & { readonly keyword: K } => {
  const parts: string[] = []
  const captures: CaptureModel[] = []
  let current = partAt(statics, 0)
  for (const [i, hole] of holes.entries()) {
    current = consumeHole(current, hole, partAt(statics, i + 1), parts, captures)
  }
  parts.push(current)
  const model: StepModel & { readonly keyword: K } = { keyword, parts, captures }
  assertUniqueCaptures(model, captures)
  return model
}

const captureRaw = (
  cap: CaptureModel,
  values: Readonly<Record<string, string>>,
): string | undefined => {
  const fromValues = values[cap.name]
  if (fromValues !== undefined) return fromValues
  return cap.default
}

const rawOrEmpty = (raw: string | undefined): string => {
  if (raw === undefined) return ''
  return raw
}

const decodeCapture = (
  cap: CaptureModel,
  values: Readonly<Record<string, string>>,
  model: StepModel,
): AnyEffect<CaptureDecodeFailed, never> => {
  const raw = captureRaw(cap, values)
  if (cap.schema === undefined) return Effect.succeed(raw)
  return Schema.decodeEffect(cap.schema)(raw).pipe(
    Effect.mapError((error) =>
      CaptureDecodeFailed.make({
        step: displayPattern(model),
        capture: cap.name,
        value: rawOrEmpty(raw),
        cause: error,
      })
    ),
  )
}

const decodeCaps = (
  model: StepModel,
  values: Readonly<Record<string, string>>,
): AnyEffect<CaptureDecodeFailed, never, Record<string, AnyValue>> =>
  Effect.forEach(model.captures, (cap) => decodeCapture(cap, values, model)).pipe(
    Effect.map((decoded) => {
      const caps: Record<string, AnyValue> = {}
      for (const [cap, value] of Arr.zip(model.captures, decoded)) caps[cap.name] = value
      return caps
    }),
  )

const isThenContext = (ctx: WhenContext | ThenContext): ctx is ThenContext => 'expect' in ctx

const asThenContext = (ctx: WhenContext | ThenContext): ThenContext => {
  if (isThenContext(ctx)) return ctx
  throw new TypeError('A Then step ran without a Then context')
}

const makeWhenStepCtor = (): StepCtor<WhenContext, 'When'> => {
  function ctor<const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): StepBuilder<THoles, WhenContext, 'When'>
  function ctor<TArgs, const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): StepBuilder<THoles, WhenContext, 'When', TArgs>
  function ctor(statics: TemplateStringsArray, ...holes: readonly Hole[]): AnyValue {
    return (handler: StepHandler<Record<string, AnyValue>, WhenContext>): Step<'When'> => {
      const model = buildModel('When', statics, holes)
      const _step: Step<'When'> = {
        ...StepTag,
        model,
        run: (values: Readonly<Record<string, string>>, ctx) =>
          decodeCaps(model, values).pipe(
            Effect.flatMap((caps) => Effect.promise(() => Promise.resolve(handler(ctx, caps)))),
          ),
      }
      return _step
    }
  }
  return ctor
}

const makeWitnessStep = <K extends 'Then' | ContinuationKind>(
  keyword: WrittenKeyword<K>,
  statics: TemplateStringsArray,
  holes: readonly Hole[],
  handler: StepHandler<Record<string, AnyValue>, ThenContext, ThenResult>,
): Step<K> => {
  const model = buildModel(keyword, statics, holes)
  const _step: Step<K> = {
    ...StepTag,
    model,
    run: (values: Readonly<Record<string, string>>, ctx: WhenContext | ThenContext) => {
      const thenCtx = asThenContext(ctx)
      return decodeCaps(model, values).pipe(
        Effect.flatMap((caps) => Effect.promise(() => Promise.resolve(handler(thenCtx, caps)))),
        Effect.flatMap((returned) => {
          const failure = Witness.violation(thenCtx, returned, displayPattern(model))
          return failure === undefined ? Effect.void : Effect.fail(failure)
        }),
      )
    },
  }
  return _step
}

const makeThenStepCtor = (): ThenStepCtor => {
  function ctor<const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): ThenStepBuilder<THoles>
  function ctor<TArgs, const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): ThenStepBuilder<THoles, TArgs>
  function ctor(statics: TemplateStringsArray, ...holes: readonly Hole[]): AnyValue {
    return (handler: StepHandler<Record<string, AnyValue>, ThenContext, ThenResult>): Step<'Then'> =>
      makeWitnessStep('Then', statics, holes, handler)
  }
  return ctor
}

const makeContinuationStepCtor = (keyword: 'And' | 'But' | 'Star'): ContinuationStepCtor => {
  function ctor<const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): ContinuationStepBuilder<THoles>
  function ctor<TArgs, const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): ContinuationStepBuilder<THoles, TArgs>
  function ctor(statics: TemplateStringsArray, ...holes: readonly Hole[]): AnyValue {
    return (handler: StepHandler<Record<string, AnyValue>, ThenContext, ThenResult>): Step<ContinuationKind> =>
      makeWitnessStep<ContinuationKind>(keyword, statics, holes, handler)
  }
  return ctor
}

const makeGivenStepCtor = (): GivenStepCtor => {
  function ctor<const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): GivenStepBuilder<THoles>
  function ctor<TArgs, const THoles extends readonly Hole[]>(
    statics: TemplateStringsArray,
    ...holes: THoles
  ): GivenStepBuilder<THoles, TArgs>
  function ctor(statics: TemplateStringsArray, ...holes: readonly Hole[]): AnyValue {
    return (registered: Control<Record<string, AnyValue>>): Step<'Given'> => {
      if (!isControl(registered)) {
        throw new TypeError(`Given takes a registered control, not a step handler`)
      }
      const model = buildModel('Given', statics, holes)
      const _step: Step<'Given'> = {
        ...StepTag,
        model,
        run: (values: Readonly<Record<string, string>>) =>
          decodeCaps(model, values).pipe(
            Effect.flatMap((caps) => Effect.promise(() => Promise.resolve(registered.apply(caps)))),
          ),
      }
      return _step
    }
  }
  return ctor
}

export const Given: GivenStepCtor = makeGivenStepCtor()
export const When: StepCtor<WhenContext, 'When'> = makeWhenStepCtor()
export const Then: ThenStepCtor = makeThenStepCtor()
export const And: ContinuationStepCtor = makeContinuationStepCtor('And')
export const But: ContinuationStepCtor = makeContinuationStepCtor('But')
export const Star: ContinuationStepCtor = makeContinuationStepCtor('Star')

export const Steps = <const TSteps extends readonly AnyStep[]>(...steps: TSteps): TSteps => steps

const isNonNullObject = (value: unknown): value is object => {
  if (typeof value !== 'object') return false
  return value !== null
}

const hasModelAndRun = (value: object): boolean => {
  if (!('model' in value)) return false
  return 'run' in value
}

const hasStepFields = (value: object): boolean => {
  if (Reflect.get(value, '_tag') !== STEP_TAG) return false
  return hasModelAndRun(value)
}

export const isStep = <TArgs>(value: unknown): value is AnyStep<TArgs> => {
  if (!isNonNullObject(value)) return false
  return hasStepFields(value)
}
