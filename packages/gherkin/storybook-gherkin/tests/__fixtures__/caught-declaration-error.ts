import { definePreview } from '@storybook/react-vite'
import type { AnyStep } from '@systemfsoftware/storybook-gherkin'
import { feature } from '@systemfsoftware/storybook-gherkin'
import { dual } from 'effect/Function'

import { asAssertionGroup } from './as-assertion-group.js'

const caughtDeclarationErrorImpl = (title: string, steps: readonly AnyStep[]): Error | undefined => {
  const preview = definePreview({ addons: [] })
  const meta = preview.meta({ title, tags: ['!manifest'] })
  const f = feature(meta, {})
  try {
    f.scenario('a scenario the sequence guard refuses', asAssertionGroup(...steps))
    return undefined
  } catch (error) {
    return error instanceof Error ? error : undefined
  }
}

/**
 * Declares a scenario with the steps as one group, so the sequence guard accepts
 * the call and the runtime guard is what reads the written keywords. Returns the
 * tagged error the declaration raised, or `undefined` when nothing was refused.
 */
export const caughtDeclarationError: {
  (steps: readonly AnyStep[]): (title: string) => Error | undefined
  (title: string, steps: readonly AnyStep[]): Error | undefined
} = dual(2, caughtDeclarationErrorImpl)
