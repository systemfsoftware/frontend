# @systemfsoftware/storybook-gherkin

Feature specs as Storybook stories — Gherkin Given/When/Then embedded in CSF4, with typed captures, registered fixture controls and scenario outlines, executing under Storybook's browser-mode play functions.

## Install

```sh
pnpm add -D @systemfsoftware/storybook-gherkin 'effect@^4' 'storybook@^11.0.2'
```

Those are peer dependencies: this package declares them but does not install them, so one copy is shared with the rest of your project. `vitest@^5.0.0` is an optional peer, needed only when the stories run through the Vitest Storybook plugin.

## Setup

A story is a CSF4 story: the file exports a meta made by `preview.meta(...)`, and every story is a call on that meta.

```ts
// .storybook/preview.ts
import { definePreview } from '@storybook/react-vite'

export default definePreview({ addons: [] })
```

```ts
// src/greeting.stories.ts
import { capture, control, feature, Given, Then, When } from '@systemfsoftware/storybook-gherkin'

import preview from '../.storybook/preview'

const meta = preview.meta({
  title: 'Greeting',
  component: Greeting,
  args: { name: 'alice' },
  tags: ['!manifest'],
})

export default meta

const f = feature(meta, {})

const accountExists = control('the user has an account', () => {})

export const AliceReceivesAGreeting = meta.story(
  f.scenario(
    'Alice receives a greeting that names her',
    { with: { user: 'alice', greeting: 'Hello, alice' } },
    Given`the user ${capture('user')} has an account`(accountExists),
    When`the system greets ${capture('user')}`(async () => {}),
    Then`the greeting mentions ${capture('user')} and reads "${capture('greeting')}"`((ctx, caps) =>
      ctx.expect(caps.greeting).toContain(caps.user)
    ),
  ),
)
```

`feature(meta, options)` takes the `preview.meta(...)` result and returns the builders. `f.scenario`, `f.scenarioOutline` and `f.rule(...).scenario` all return a story input (`name`, `beforeEach`, `play`); the indexer sees it only when the export is a `meta.story(...)` call. Passing `{ context }` to `feature` makes services and a scheduler available to the play edge.

### Annotations are literal

Storybook's CSF4 indexer reads `name`, `tags`, `parameters`, `decorators` and `globals` statically from the literal passed to `meta.story(...)`. To annotate a scenario story, spread its input into that literal:

```ts
export const Smoke = meta.story({
  ...f.scenario(
    'the greeting renders',
    Then`the page is visible`((ctx) => ctx.expect(ctx.canvas.getByRole('status')).toBeVisible()),
  ),
  tags: ['smoke'],
})
```

`ScenarioOptions` is exact: `{ with }` only.

## The manifest tag

A feature's stories leave the component manifest by default. Tag the meta `!manifest` (as above), or opt the feature in:

```ts
const meta = preview.meta({ title: 'Greeting', tags: ['manifest'] })
const f = feature(meta, { manifest: true })
```

`feature(meta, options)` throws `ManifestTagMissing` at import unless the meta's tags carry `!manifest`, or the feature passes `manifest: true` and the tags carry the literal `manifest` (and not `!manifest`). The tags must be literal in the `preview.meta(...)` call, because the indexer reads them statically; leaving the manifest never removes a story from test runs.

## Steps

`Given`, `When`, `Then`, `And`, `But` and `Star` are template tags. A `capture(name)` hole becomes a typed value the handler receives next to its context; its value comes from the step's own string hole, the scenario's `{ with }` record, or an outline row.

A scenario's sequence is zero or more `Given`, at most one `When`, then one or more `Then`. `And`, `But` and `*` take the keyword before them, so an `And` after a `When` is a second `When`. The sequence is a compile error when it breaks the rule, and the same rule throws at run time for untyped callers.

### Given is a control

A precondition seeds state before the first render, so a `Given` takes only a control registered with `control(name, apply)`, never a step handler:

```ts
const signedIn = control('the user is signed in', (caps: { user: string }) => {
  session.current = caps.user
})

f.background(Given`the user ${capture('user')} is signed in`(signedIn))
```

Background and scenario controls run in the story's `beforeEach`, in background-then-scenario order, before anything renders. A control receives its captures and nothing else: it reaches the consumer's own modules by import.

### When and Then see only their context

A `When` handler receives `{ canvas, screen, userEvent, abortSignal }`. A `Then`, and every `And`, `But` or `*`, receives the same plus `expect` and `eventually`, and returns a witness. No step sees loader output, args, parameters, globals, the canvas element or the raw play context; data a step needs travels in its captures.

### Then must assert

A `Then` returns an assertion witness that only the library's helpers mint: the value of `ctx.expect(actual).<matcher>(...)` or `ctx.eventually(fn)`, or a non-empty tuple of witnesses. A handler that returns `void`, `undefined` or an empty value does not compile, and a witness minted for another step fails the step at run time with `ForeignWitness`. A matcher's rejection propagates as a defect, so Storybook still shows its diff.

```ts
Then`the greeting is announced`((ctx) => ctx.expect(ctx.canvas.getByRole('status')).toBeVisible())

Then`the counter settles at ${capture('total')}`(async (ctx, caps) =>
  ctx.eventually(() => ctx.expect(ctx.canvas.getByTestId('total')).toHaveTextContent(caps.total))
)
```

## Scenario outlines

An outline expands one set of steps over rows. Each row is a story input named by the row's `name`:

```ts
const Greetings = f
  .scenarioOutline(
    'a greeting names the user it addresses',
    When`the system greets ${capture('user')}`(async () => {}),
    Then`the greeting reads "${capture('greeting')}"`((ctx, caps) => ctx.expect(caps.greeting).toContain('Hello')),
  )
  .examples([
    { name: 'Alice is greeted', user: 'alice', greeting: 'Hello, alice' },
    { name: 'Bob is greeted', user: 'bob', greeting: 'Hello, bob' },
  ])

export const AliceIsGreeted = meta.story(Greetings['Alice is greeted'])
export const BobIsGreeted = meta.story(Greetings['Bob is greeted'])
```

Never export the `.examples()` record itself: the indexer turns it into a story with no play.

## Reusing component stories

A journey may take its args from a component story's `.input.args`, and `meta.story(...)` returns the story `preview.meta` built, so `.extend()` and `.composed` work:

```ts
export const WithBob = meta.story({
  ...f.scenario(
    'the page greets Bob',
    Then`Bob is visible`((ctx) => ctx.expect(ctx.canvas.getByText('Hello, Bob')).toBeVisible()),
  ),
  args: ComponentGreetsBob.input.args,
})
```

## Titles

A scenario title is natural-language prose about a concrete situation. A title that starts with `Should`, or is a single concatenated token, does not compile.

## Migration from v6

- **Stories are CSF4.** v6 exported a plain `{ name, play }` object; v7 returns a story input, and the consumer exports it through `preview.meta(...).story(...)`. A v6 export in a CSF4 file is silently not indexed.
- **`feature(meta, options)`** takes the `preview.meta(...)` result instead of an arbitrary meta object. v6's `From` is removed: reuse another story's args with `ComponentStory.input.args`, or share step values.
- **`StepContext` is split.** `WhenContext` and `ThenContext` replace it; `PlayContext` is no longer exported, and neither is the raw story context.
- **`Given` takes a control.** `Given` handlers that rendered, clicked or asserted become `control(name, apply)` values run before the first render; a scenario that only needs a precondition still needs a `Then`.
- **`Then` returns a witness.** `ctx.expect` is the callable witness factory; `ctx.eventually(fn)` replaces polling with a witness-returning `waitFor`.
- **Peers move.** `storybook` is `^11.0.2` and `vitest` is an optional `^5.0.0` range.

## License

Apache-2.0. Part of [systemfsoftware](https://github.com/systemfsoftware/systemfsoftware/tree/main/packages/gherkin/storybook-gherkin#readme).
