import {
  And,
  capture,
  control,
  feature,
  Given,
  GivenAfterAction,
  GivenContinuation,
  Then,
  When,
} from '@systemfsoftware/storybook-gherkin'
import '@vitest/browser/matchers'
import { createElement } from 'react'
import { expect } from 'storybook/test'

import preview from '../../.storybook/preview.js'
import { ComponentGreetsBob } from './component.stories.js'
import { announce, AnnouncedGreeting, Greeting } from './greeting.js'

const meta = preview.meta({
  title: 'StorybookGherkin/Greeting',
  component: Greeting,
  args: { name: 'alice' },
})

export default meta

const f = feature(meta, {})

const accountExists = control('the user has an account', () => {})

const greetingIsAnnounced = control('the page announces the greeting', (caps: { greeting: string }) => {
  announce(caps.greeting)
})

export const AliceReceivesAGreeting = meta.story(
  f.scenario(
    'Alice receives a greeting that names her',
    { with: { user: 'alice', greeting: 'Hello, alice' } },
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(() => {}),
    Then`the greeting mentions ${capture('user')} and reads "${capture('greeting')}"`(
      (ctx, caps) => ctx.expect(caps.greeting).toContain(caps.user),
    ),
  ),
)

const GreetingsByName = f
  .scenarioOutline(
    'a greeting names the user it addresses',
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(() => {}),
    Then`the greeting mentions ${capture('user')} and reads "${capture('greeting')}"`(
      (ctx, caps) => ctx.expect(caps.greeting).toContain(caps.user),
    ),
  )
  .examples([
    { name: 'Alice is greeted by name', user: 'alice', greeting: 'Hello, alice' },
    { name: 'Bob is greeted by name', user: 'bob', greeting: 'Welcome back, bob' },
  ])

export const AliceIsGreetedByName = meta.story(GreetingsByName['Alice is greeted by name']!)
export const BobIsGreetedByName = meta.story(GreetingsByName['Bob is greeted by name']!)

export const GreetingIsAnnounced = meta.story({
  ...f.scenario(
    'the greeting is announced to the user',
    { with: { greeting: 'Hello, alice' } },
    Given`the page announces "${capture('greeting')}"`(greetingIsAnnounced),
    Then`the announcement is visible`((ctx) => ctx.expect(ctx.canvas.getByRole('status')).toBeVisible()),
    Then`the announcement reads "${capture('greeting')}"`((ctx, caps) =>
      ctx.expect(ctx.canvas.getByRole('status')).toMatchAriaInlineSnapshot(`- status: ${caps.greeting}`)
    ),
  ),
  render: () => createElement(AnnouncedGreeting),
})

export const JourneyReusesTheComponentStoryArgs = meta.story({
  ...f.scenario(
    'the journey renders the args of a component story',
    { with: { name: 'Bob' } },
    Then`the page greets ${capture('name')}`((ctx, caps) =>
      ctx.expect(ctx.canvas.getByText(`Hello, ${caps.name}`)).toBeVisible()
    ),
  ),
  args: ComponentGreetsBob.input.args,
})

const extendedBase = meta.story(
  f.scenario(
    'the extended journey greets Carol',
    { with: { name: 'Carol' } },
    Then`the page greets ${capture('name')}`((ctx, caps) =>
      ctx.expect(ctx.canvas.getByText(`Hello, ${caps.name}`)).toBeVisible()
    ),
  ),
)

export const JourneyExtendedWithCarol = extendedBase.extend({ args: { name: 'Carol' } })

const continuedGiven = () =>
  f.scenario(
    'a precondition continued by And',
    { with: { user: 'alice' } },
    // @ts-expect-error the And below continues this Given; this story proves the runtime guard too
    Given`the user ${capture('user')} has an account`(accountExists),
    And`the account is funded`((ctx) => ctx.expect(true).toBe(true)),
    Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
  )

export const AGivenContinuedByAndIsRefused = meta.story({
  play: () =>
    Promise.all([
      expect(continuedGiven).toThrow(GivenContinuation),
      expect(continuedGiven).toThrow('The step "the account is funded" is written with And and resolves to Given'),
    ]).then(() => undefined),
})

const givenAfterWhen = () =>
  f.scenario(
    'a precondition written after an action',
    { with: { user: 'alice' } },
    // @ts-expect-error a Given after a When is a compile error; this story proves the runtime guard too
    When`the system greets ${capture('user')}`(() => {}),
    Given`the user ${capture('user')} has an account`(accountExists),
    Then`the greeting names the user`((ctx) => ctx.expect(true).toBe(true)),
  )

export const AGivenAfterAWhenIsRefused = meta.story({
  play: () =>
    Promise.all([
      expect(givenAfterWhen).toThrow(GivenAfterAction),
      expect(givenAfterWhen).toThrow(
        'The step "the user {user} has an account" is a Given written after a When or Then',
      ),
    ]).then(() => undefined),
})

export const AnAndAfterAThenAsserts = meta.story(
  f.scenario(
    'an And after a Then asserts with expect',
    { with: { user: 'alice', greeting: 'Hello, alice' } },
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(() => {}),
    Then`the greeting reads "${capture('greeting')}"`((ctx, caps) => ctx.expect(caps.greeting).toContain('Hello')),
    And`the greeting names ${capture('user')}`((ctx, caps) => ctx.expect(caps.user).toBe('alice')),
  ),
)

const matcherDiff = () =>
  f.scenario(
    'an assertion reports its matcher diff',
    Then`the greeting mismatches what the page shows`((ctx) => ctx.expect('Hello, alice').toBe('Goodbye, bob')),
  )

export const AFailedAssertionShowsItsMatcherDiff = meta.story({
  play: (ctx) => {
    const scenario = matcherDiff()
    return Promise.resolve(scenario.play(ctx as Parameters<typeof scenario.play>[0]))
      .then(
        (): Error | undefined => undefined,
        (error) => (error instanceof Error ? error : undefined),
      )
      .then((failure) =>
        Promise.all([expect(failure).toBeInstanceOf(Error), expect(failure?.name).toBe('AssertionError')])
      )
      .then(() => undefined)
  },
})
