import { Array as Arr, Effect, Match, Schema } from 'effect'
import { dual } from 'effect/Function'
import type { Canvas as StorybookCanvas } from 'storybook/internal/csf'
import type { screen, UserEventObject } from 'storybook/test'
import type { Simplify, UnionToIntersection } from 'type-fest'

import type { Capture } from './Capture.js'
import { isControl } from './Control.js'
import type { Control } from './Control.js'
import { CaptureDecodeFailed, DuplicateCapture, ForeignWitness } from './Errors.schema.js'
import { Witness } from './Witness.js'
import type { ThenResult, WitnessEventually, WitnessExpect } from './Witness.js'

export type Keyword = 'Given' | 'When' | 'Then' | 'And' | 'But' | 'Star'

export type ConcreteKeyword = 'Given' | 'When' | 'Then'

type AnyConstraintDecoder<A = unknown> = Schema.ConstraintDecoder<A>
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

export type StepResultOf<K extends StepKind> = K extends 'When' | 'Given' ? void : ThenResult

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

export type SequenceRule = 'SecondWhen' | 'GivenAfterWhen' | 'WhenAfterThen' | 'NoThen'

declare const sequenceViolation: unique symbol

export type SequenceViolation<Rule extends SequenceRule> = {
  readonly [sequenceViolation]: Rule
}

interface SequenceState {
  readonly prev: ConcreteKeyword
  readonly when: boolean
  readonly then: boolean
}

interface SequenceOk<S extends SequenceState> {
  readonly ok: true
  readonly state: S
}

interface SequenceBad<Rule extends SequenceRule> {
  readonly ok: false
  readonly rule: Rule
}

type InitialSequenceState = { readonly prev: 'Given'; readonly when: false; readonly then: false }

/**
 * Rule for this guard: no conditional type may distribute over its input. A
 * naked `X extends Y` over a union judges each member separately and answers a
 * union of verdicts, and one acceptable member then satisfies the guard. Every
 * tested parameter is therefore wrapped in a one-element tuple: write `[X]`
 * around the tested type, never a bare `X extends`. `IsUnion` is the deliberate
 * exception: distributing over its input is how it detects a union, and its
 * answer feeds a refusal.
 */
type KindOfKeyword<W extends Keyword> = [W] extends ['And' | 'But' | 'Star'] ? ContinuationKind
  : W

type KindOf<S> = [S] extends [{ readonly model: { readonly keyword: infer W extends Keyword } }] ? KindOfKeyword<W>
  : never

type ResolvePhase<K extends StepKind, Prev extends ConcreteKeyword> = [K] extends [ContinuationKind] ? Prev
  : [K] extends [StepPhase] ? K
  : never

type ResolvePhaseVerdict<R, S extends SequenceState> = [R] extends ['Given']
  ? [S['when']] extends [true] ? SequenceBad<'GivenAfterWhen'>
  : [S['then']] extends [true] ? SequenceBad<'GivenAfterWhen'>
  : SequenceOk<{ prev: 'Given'; when: false; then: false }>
  : [R] extends ['When'] ? [S['when']] extends [true] ? SequenceBad<'SecondWhen'>
    : [S['then']] extends [true] ? SequenceBad<'WhenAfterThen'>
    : SequenceOk<{ prev: 'When'; when: true; then: false }>
  : [R] extends ['Then'] ? SequenceOk<{ prev: 'Then'; when: S['when']; then: true }>
  : SequenceBad<'SecondWhen'>

type PhaseVerdict<K extends StepKind, S extends SequenceState> = ResolvePhaseVerdict<ResolvePhase<K, S['prev']>, S>

type OpaqueKindVerdict<K, S extends SequenceState> = [K] extends [never] ? SequenceBad<'SecondWhen'>
  : [K] extends ['Given'] ? [S['when']] extends [true] ? SequenceBad<'GivenAfterWhen'>
    : [S['then']] extends [true] ? SequenceBad<'GivenAfterWhen'>
    : SequenceOk<S>
  : [K] extends ['When'] ? [S['when']] extends [true] ? SequenceBad<'SecondWhen'>
    : [S['then']] extends [true] ? SequenceBad<'WhenAfterThen'>
    : SequenceOk<{ prev: 'When'; when: true; then: false }>
  : [K] extends ['Then'] ? SequenceOk<{ prev: 'Then'; when: S['when']; then: true }>
  : SequenceBad<'SecondWhen'>

type OpaqueGroupVerdict<E, S extends SequenceState> = [E] extends [AnyStep] ? OpaqueKindVerdict<KindOf<E>, S>
  : SequenceBad<'SecondWhen'>

type SequenceArg = AnyStep | readonly AnyStep[]
type SequenceArgs = readonly SequenceArg[]

type GroupVerdict<A extends readonly AnyStep[], S extends SequenceState> = number extends A['length']
  ? OpaqueGroupVerdict<A[number], S>
  : SequenceVerdict<A, S>

type IsUnion<T, U = T> = T extends T ? ([U] extends [T] ? false : true) : never

type SingleArgVerdict<A, S extends SequenceState> = [A] extends [AnyStep]
  ? [KindOf<A>] extends [never] ? SequenceBad<'SecondWhen'>
  : IsUnion<KindOf<A>> extends true ? SequenceBad<'SecondWhen'>
  : PhaseVerdict<Extract<KindOf<A>, StepKind>, S>
  : SequenceBad<'SecondWhen'>

type ArgVerdict<A, S extends SequenceState> = [A] extends [readonly AnyStep[]]
  ? GroupVerdict<Extract<A, readonly AnyStep[]>, S>
  : SingleArgVerdict<A, S>

type SequenceVerdict<Args extends SequenceArgs, S extends SequenceState> = [Args] extends [
  readonly [infer H, ...infer R],
] ? NextSequenceVerdict<ArgVerdict<H, S>, R>
  : SequenceOk<S>

type NextSequenceVerdict<V, Rest> = [V] extends [SequenceOk<infer S2 extends SequenceState>]
  ? [Rest] extends [SequenceArgs] ? SequenceVerdict<Rest, S2>
  : SequenceOk<S2>
  : [V] extends [SequenceBad<SequenceRule>] ? V
  : SequenceBad<'SecondWhen'>

type GuardVerdict<V> = [V] extends [SequenceOk<infer S extends SequenceState>] ? [S['then']] extends [true] ? object
  : SequenceViolation<'NoThen'>
  : [V] extends [SequenceBad<infer Rule extends SequenceRule>] ? SequenceViolation<Rule>
  : SequenceViolation<'SecondWhen'>

export type SequenceGuard<Args extends SequenceArgs> = GuardVerdict<SequenceVerdict<Args, InitialSequenceState>>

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
