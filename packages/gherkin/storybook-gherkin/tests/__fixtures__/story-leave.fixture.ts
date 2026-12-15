import { capture, control, feature, Given, Then, When } from '@systemfsoftware/storybook-gherkin'
import type { StepFn } from '@systemfsoftware/storybook-gherkin'
import { Context, Effect, Scheduler } from 'effect'
import type * as Scope from 'effect/Scope'
import type { StoryContext } from 'storybook/internal/csf'
import { screen, userEvent } from 'storybook/test'
import { aliceGreeting } from './greeting-story.model.js'

/**
 * One visit to one story, staged for a single play: every promise the play
 * handed Storybook's step function, and the signal Storybook aborts when the
 * visit moves on.
 */
export interface StagedVisit {
  readonly handedToStorybook: Array<Promise<void>>
  readonly movingOn: AbortController
}

export const freshVisit = (): StagedVisit => ({ handedToStorybook: [], movingOn: new AbortController() })

const accountExists = control('the user has an account', () => undefined)

const greetingStory = () =>
  feature(
    { _tag: 'Meta', input: { tags: ['!manifest'] } },
    { context: Context.make(Scheduler.Scheduler, new Scheduler.MixedScheduler('sync')) },
  ).scenario(
    'Alice receives a greeting that names her',
    { with: { user: aliceGreeting.user, greeting: aliceGreeting.greeting } },
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(() => undefined),
    Then`the greeting mentions ${capture('user')} and reads "${capture('greeting')}"`((ctx) =>
      ctx.expect(true).toBe(true)
    ),
  )

/**
 * Storybook's step function as the browser runner calls it: it calls the
 * promise the play hands it and awaits that promise. Every promise it is
 * handed is recorded, so the check can wait on exactly those promises.
 */
const recordingStep = (staged: StagedVisit): StepFn => (_label, promised) => {
  const handed = Promise.resolve(promised())
  staged.handedToStorybook.push(handed)
  return handed
}

/**
 * The context Storybook supplies to a play. The canvas, the user-event helper
 * and the session data are Storybook's own; the element is a real one from the
 * conformance project's DOM environment, which is the only member the lane
 * cannot take from Storybook itself.
 */
const playContextFor = (staged: StagedVisit) => ({
  canvas: screen,
  canvasElement: document.createElement('div'),
  step: recordingStep(staged),
  userEvent: userEvent.setup(),
  args: {},
  globals: {},
  parameters: {},
  loaded: {},
  abortSignal: staged.movingOn.signal,
  reporting: { reports: [], addReport: () => undefined },
})

type AnyValue<V = unknown> = V

const asStoryContext = (context: ReturnType<typeof playContextFor>): StoryContext => context as AnyValue as StoryContext

/**
 * One play of the story, played once. The play runs with the visit's signal,
 * and closing the scope aborts that signal — the path Storybook's teardown
 * takes to the play.
 */
export const playedOnce = (staged: StagedVisit): Effect.Effect<void, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.sync(() => staged.movingOn),
    (movingOn) => Effect.sync(() => movingOn.abort()),
  ).pipe(
    Effect.andThen(
      Effect.promise(() => Promise.resolve(greetingStory().play(asStoryContext(playContextFor(staged))))),
    ),
    Effect.asVoid,
  )

/**
 * Every promise the play handed Storybook's step function, once every one of
 * them has settled. This waits on the promises themselves: nothing here counts
 * steps or sleeps, so a promise that never settles leaves the check waiting on
 * it with nothing else able to run.
 */
export const everyStepSettled = (staged: StagedVisit): Effect.Effect<void> =>
  Effect.asVoid(Effect.promise(() => Promise.allSettled(staged.handedToStorybook)))
