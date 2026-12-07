import { definePreview } from '@storybook/react-vite'
import type { Witness } from '@systemfsoftware/storybook-gherkin'
import { feature, Then as StoryThen } from '@systemfsoftware/storybook-gherkin'
import { composeStory } from 'storybook/preview-api'

type AnyValue<V = unknown> = V

/** A value typed as a witness but brandless at run time, for the witness guard's test. */
const emptyWitness = (): Witness => undefined as AnyValue as Witness

const playEmptyWitness = (): Promise<void> => {
  const preview = definePreview({ addons: [] })
  const meta = preview.meta({ title: 'Conformance/EmptyWitness', tags: ['!manifest'] })
  const f = feature(meta, {})
  const story = meta.story(
    f.scenario(
      'a Then returns an empty value cast to a witness',
      StoryThen`the step returns nothing worth asserting`(() => emptyWitness()),
    ),
  )
  const composed = composeStory(story.input, { ...meta.input, args: {} })
  return Promise.resolve(composed.play?.()).then(() => undefined)
}

export const caughtEmptyWitnessDefect = (): Promise<Error | undefined> =>
  playEmptyWitness().then(
    (): Error | undefined => undefined,
    (error) => (error instanceof Error ? error : undefined),
  )
