import { Match, Schema } from 'effect'

export const RunsCommand = Schema.Union([
  Schema.TaggedStruct('Start', {}),
  Schema.TaggedStruct('StartAnsweredAtOnce', {}),
  Schema.TaggedStruct('Interrupt', {}),
  Schema.TaggedStruct('Reset', {}),
  Schema.TaggedStruct('ResetAndStartTogether', {}),
  Schema.TaggedStruct('AnswersArrive', {}),
  Schema.TaggedStruct('Look', {}),
])

export type RunsCommand = Schema.Schema.Type<typeof RunsCommand>

export const RunsState = Schema.Struct({
  running: Schema.Finite,
  finished: Schema.Finite,
  shown: Schema.Literals(['Initial', 'Success', 'Failure']),
})

export type RunsState = Schema.Schema.Type<typeof RunsState>

export interface PageView {
  readonly shown: RunsState['shown']
  readonly working: boolean
  readonly finished: number
}

export const seenAs = (view: PageView): string =>
  `${view.shown}, ${view.working ? 'working' : 'idle'}, ${view.finished} finished`

const startedAnsweredAtOnce = (state: RunsState): RunsState => ({
  ...state,
  finished: state.finished + 1,
  shown: state.running === 0 ? 'Success' : state.shown,
})

const answered = (state: RunsState): RunsState =>
  state.running === 0
    ? state
    : { running: 0, finished: state.finished + state.running, shown: 'Success' }

const nextState = (state: RunsState, command: RunsCommand): RunsState =>
  Match.value(command).pipe(
    Match.tagsExhaustive({
      Start: (): RunsState => ({ ...state, running: state.running + 1 }),
      StartAnsweredAtOnce: () => startedAnsweredAtOnce(state),
      Interrupt: (): RunsState => ({ ...state, running: 0, shown: 'Failure' }),
      Reset: (): RunsState => ({ ...state, running: 0, shown: 'Initial' }),
      ResetAndStartTogether: (): RunsState => ({ ...state, running: 1 }),
      AnswersArrive: () => answered(state),
      Look: () => state,
    }),
  )

const observed = (state: RunsState, command: RunsCommand): string | undefined =>
  Match.value(command).pipe(
    Match.tag('Look', () => seenAs({ ...state, working: state.running > 0 })),
    Match.orElse(() => undefined),
  )

const runsStepped = (state: RunsState, command: RunsCommand): readonly [RunsState, string | undefined] => [
  nextState(state, command),
  observed(state, command),
]

const initialRunsState: RunsState = { running: 0, finished: 0, shown: 'Initial' }

export const runsModel = {
  state: RunsState,
  initial: initialRunsState,
  precondition: (): boolean => true,
  step: runsStepped,
}
