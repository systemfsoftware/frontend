import { capture, control, feature, Given, Then, When } from '@systemfsoftware/storybook-gherkin'
import { Effect } from 'effect'
import type { StoryContext } from 'storybook/internal/csf'
import { screen, userEvent } from 'storybook/test'
import type { CorpusFixture } from './record.js'
import { StepMishap } from './step-mishap.schema.js'

export const defectFile = 'packages/gherkin/storybook-gherkin/tests/__fixtures__/failure-corpus/failing-story.ts'

const STEP = 'Then the greeting mentions {greeting}'

const accountExists = control('the user has an account', () => {})

const greetingStory = () =>
  feature({ _tag: 'Meta', input: { tags: ['!manifest'] } }, {}).scenario(
    'Alice receives a greeting that names her',
    { with: { user: 'alice', greeting: 'Hello, alice' } },
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(() => undefined),
    Then`the greeting mentions ${capture('greeting')}`(() => {
      throw StepMishap.make({ step: STEP, detail: 'the greeting never arrived' })
    }),
  )

const playContext = () => ({
  canvas: screen,
  canvasElement: document.createElement('div'),
  step: (_label: string, promised: () => Promise<void>) => promised(),
  userEvent: userEvent.setup(),
  args: {},
  globals: {},
  parameters: {},
  loaded: {},
  abortSignal: new AbortController().signal,
  reporting: { reports: [], addReport: () => undefined },
})

type AnyValue<V = unknown> = V

const asStoryContext = (context: ReturnType<typeof playContext>): StoryContext => context as AnyValue as StoryContext

export const failingStory: CorpusFixture<never> = {
  name: 'a story step failure',
  defectFile,
  raisingFile: defectFile,
  program: () =>
    Effect.promise(() => Promise.resolve(greetingStory().play(asStoryContext(playContext())))).pipe(Effect.asVoid),
}
