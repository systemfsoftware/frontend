import { Conformance } from '@systemfsoftware/conformance-spec'
import { Atom } from '@systemfsoftware/effect-atom'
import { Gherkin, Given, it, makeFeature, Then, When } from '@systemfsoftware/effect-gherkin-spec'
import { Context, Deferred, Effect, Layer, Match, Scheduler } from 'effect'

import { RunsCommand, runsModel, seenAs } from './__fixtures__/function-atom.model.js'

const RUNS_ROUNDS = 300

const Feature = makeFeature({ it })

type Asked = 'answered later' | 'answered at once'

interface RunsHandle {
  readonly page: Atom.Registry.Registry
  readonly task: Atom.AtomResultFn<Asked, void>
  readonly answersArrive: Effect.Effect<void>
  readonly finished: () => number
}

class Runs extends Context.Service<Runs, RunsHandle>()(
  '@systemfsoftware/effect-atom/tests/function-atom.conformance.test/Runs',
) {}

const pageOn = (scheduler: Scheduler.Scheduler): Atom.Registry.Registry => {
  const dispatcher = scheduler.makeDispatcher()
  return Atom.Registry.make({
    scheduleTask: (task) => {
      dispatcher.scheduleTask(task, 0)
      return () => {}
    },
  })
}

const openedPage = (scheduler: Scheduler.Scheduler): RunsHandle => {
  const page = pageOn(scheduler)
  let answers = Deferred.makeUnsafe<void>()
  let finished = 0
  const task = Atom.fn(
    (asked: Asked) =>
      Effect.andThen(
        asked === 'answered later' ? Deferred.await(answers) : Effect.void,
        Effect.sync(() => {
          finished += 1
        }),
      ),
    { concurrent: true },
  )
  Atom.Registry.subscribe(page, task, () => {}, { immediate: true })
  return {
    page,
    task,
    answersArrive: Effect.suspend(() => {
      const arriving = answers
      answers = Deferred.makeUnsafe<void>()
      return Effect.asVoid(Deferred.succeed(arriving, undefined))
    }),
    finished: () => finished,
  }
}

const runsLayer: Layer.Layer<Runs> = Layer.effect(
  Runs,
  Effect.acquireRelease(
    Effect.map(Scheduler.Scheduler, openedPage),
    (handle) => Effect.sync(() => Atom.Registry.dispose(handle.page)),
  ),
)

const settled = (handle: RunsHandle): Effect.Effect<void> =>
  Effect.suspend(() =>
    Atom.Registry.get(handle.page, handle.task).waiting
      ? Effect.exit(Atom.Registry.getResult(handle.page, handle.task, { suspendOnWaiting: true }))
      : Effect.void
  ).pipe(Effect.asVoid)

const look = (handle: RunsHandle): string => {
  const result = Atom.Registry.get(handle.page, handle.task)
  return seenAs({ shown: result._tag, working: result.waiting, finished: handle.finished() })
}

const wrote = (write: () => void): Effect.Effect<undefined> => Effect.as(Effect.sync(write), undefined)

const runRunsCommand = (command: RunsCommand): Effect.Effect<string | undefined, never, Runs> =>
  Effect.flatMap(Runs, (handle) => {
    const write = (input: Asked | Atom.Interrupt | Atom.Reset) => Atom.Registry.set(handle.page, handle.task, input)
    return Match.value(command).pipe(
      Match.tagsExhaustive({
        Start: () => wrote(() => write('answered later')),
        StartAnsweredAtOnce: () => wrote(() => write('answered at once')),
        Interrupt: () => wrote(() => write(Atom.Interrupt)),
        Reset: () => wrote(() => write(Atom.Reset)),
        ResetAndStartTogether: () =>
          wrote(() =>
            Atom.batch(handle.page, () => {
              write(Atom.Reset)
              write('answered later')
            })
          ),
        AnswersArrive: () =>
          Effect.yieldNow.pipe(
            Effect.andThen(handle.answersArrive),
            Effect.andThen(settled(handle)),
            Effect.as(undefined),
          ),
        Look: () => Effect.sync(() => look(handle)),
      }),
    )
  })

const runsCheck = (
  subject: Layer.Layer<Runs>,
  spec: { readonly sequences: number; readonly operations: number },
) =>
  Conformance.sequential(subject, {
    commands: RunsCommand,
    model: runsModel,
    run: runRunsCommand,
    sequences: spec.sequences,
    operations: spec.operations,
  })

Feature('A page where one computation can run several times at once', { timeout: 0 })
  .withLayer(Layer.empty)
  .live('each scenario drives the simulation kernel itself, and a conformance check cannot run inside a kernel run')
  .body(({ scenario }) => {
    scenario(
      'Every run left alone finishes and shows its answer, and a stopped run never does',
      Gherkin.Do.pipe(
        Given('an open page with a computation that can run several times at once')(
          'subject',
          () => Effect.succeed(runsLayer),
        ),
        When('three hundred rounds of starting, interrupting, clearing, answering, and looking are replayed')(
          'report',
          (s) => runsCheck(s.subject, { sequences: RUNS_ROUNDS, operations: 12 }),
        ),
        Then('the page shows what it should after every step')((s, expect) =>
          expect(s.report, Conformance.render(s.report)).toMatchObject({ _tag: 'Pass', histories: RUNS_ROUNDS })
        ),
      ),
    )
  })
