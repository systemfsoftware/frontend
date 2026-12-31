# @systemfsoftware/storybook-gherkin

## 8.0.0

### Major Changes

- Require Node.js 26 or later. The packages now declare `engines.node` as `>=26.0.0`, the line the workspace tests on.

### Minor Changes

- Types that public scenario and witness signatures mention are now exported or written out in full in the API report, so the report no longer contains forgotten-export warnings.

- Export the witness and sequence brand symbols the public types mention.

### Patch Changes

- Write the published declaration files and API reports with @systemfsoftware/api-extractor, from the raw declarations the bundler writes.

## 7.0.2

### Patch Changes

- Update dependencies, including Effect 4.2.2, TypeScript 7.1.2 and oxlint 1.99.

## 7.0.1

### Patch Changes

- Consolidate pending dependency updates: Effect moves to the 4.2 line, oxlint to 1.97, and other catalog pins update, verified against the new versions.

## 7.0.0

### Major Changes

Build tooling only: the build task runner moves to turbo 2.11.13 (a devDependency; no runtime or API change).

A feature's stories leave the component manifest: its meta carries the literal '!manifest' tag. A meta without that tag, and without `manifest: true` plus the literal 'manifest' tag, throws ManifestTagMissing at construction.

Build-time Node.js type definitions move to `@types/node` 26 (a devDependency; no runtime or API change).

Steps see only what they need, preconditions are controls, and a journey's shape is a compile error.

- **Breaking:** `StepContext` and `PlayContext` are no longer exported. A `When` step receives a `WhenContext` (`canvas`, `screen`, `userEvent`, `abortSignal`); a `Then` step receives a `ThenContext`, which adds `expect` and `eventually`. Neither exposes `loaded`, `args`, `parameters`, `canvasElement` or the raw story context.
- **Breaking:** `Given` takes only a control made with `control(name, apply)`, never a step handler. Background and scenario `Given` controls run in `beforeEach`, before the first render, in background-then-scenario order.
- **Breaking:** a `Then` and every `And`, `But` or `*` handler must return an assertion witness — the value `ctx.expect(actual).<matcher>(…)` or `ctx.eventually(fn)` resolves to, or a non-empty tuple of witnesses. A handler that returns `void`, `undefined` or an empty value does not compile, and a witness minted for another step fails the step at run time with `ForeignWitness`.
- **Breaking:** the step sequence is refused at compile time, and the refusal is a branded `SequenceViolation` type: a second `When` (an `And`, `But` or `*` after a `When` counts as that second `When`), a `When` after a `Then`, a `Given` after a `When` or `Then`, a continuation with no keyword before it, and a sequence with no `Then` at all. The runtime applies the same rules and throws the matching tagged error; the compile error and the runtime error now agree on every case.
- **Breaking:** a continuation that follows a `Given` is refused at compile time with `GivenContinuation`, and at run time with the same error. A continuation carries a step handler that would run before the first render; write each precondition as its own `Given`.
- **Breaking:** an opaque step array is accepted only where every element it may hold is legal: `readonly Step<'Given'>[]` or `readonly Step<'Then'>[]` before the first action, and an array of `Then` or continuation steps after a `Then`. An array or step whose kind is a union, such as `AnyStep[]` or `Step<'When' | 'Then'>`, is refused as `OpaqueSequence`, because it cannot prove the phase it leaves behind.
- **Breaking:** `Step`'s type parameters are now `<K extends StepKind, TArgs>` — the keyword first, where v6 had `Step<TArgs>`. `Steps(...steps)` returns the `readonly` tuple of the steps it was given, not `Step<TArgs>[]`.
- **Breaking:** `ctx.expect` is only the callable witness factory, `ctx.expect(actual, message?)`. The `ExpectStatic` members (`poll`, `soft`, `any`, `extend` and the rest) are no longer exposed, because a static does not mint a witness. For an asynchronous condition whose `Then` must return a witness, use `ctx.eventually(fn)`, whose callback returns the witness an assertion mints — `ctx.eventually(() => {})` does not compile.
- A continuation receives a `ThenContext`, so an `And`, `But` or `*` after a `Then` can call `expect` and return its witness.

## 6.0.1

### Patch Changes

Depend on caret ranges of `@systemfsoftware` packages that npm serves, so every package installs from the registry; `oxlint-config-frontend` no longer pins `oxlint-config-recommended` to a version npm does not publish.

## 6.0.0

### Major Changes

The published `effect` and `@effect/*` dependency ranges now start at 4.0.1 (`^4.0.1`, was `^4`), so a consumer resolves at least Effect 4.0.1. `@systemfsoftware/discern` also bundles `@effect/platform-node` and `@effect/platform-node-shared` 4.0.1 instead of 4.0.0.

The Effect dependency resolved to 4.0.5, and so did every `@effect/*` package installed with it.

- Effect 4.0.5 requires `effect@^4.0.5` as a peer, so a tree mixing 4.0.5 with an earlier 4.0.x fails at import, not at install. Install the versions your tree's `@effect/*` packages name.
- `FileSystem.File.Info` reports `dev`, `ino`, `rdev`, `nlink` and `blocks` as `bigint` where it reported `number`. Convert at your own boundary with `BigInt` or `Number`.
- A decision's `instructions` and its classify and probability `criteria` accept a JSON object or array as well as a string, and a rating's `criteria` are `{ label, description }` entries rather than bare labels. Read a level's `label`, not the entry.

These packages are now verified against effect 4.1.0. The published peer range on `effect` stays `^4`, so no install requirement changes.

A pull atom in `@systemfsoftware/effect-atom` now keeps the longest batch it has delivered: when two concurrent pulls finish out of order, the atom no longer drops back to the shorter batch.

Published dependency ranges now name a full version: `vitest`, `@vitest/*` and `@types/node` ranges start at 5.0.1 and 26.6.2 (were `^5` and `^26`), `typescript` at 7.0.2 (was `^7`) and `playwright` at 1.63.0 (was `^1`). The `vitest` peer dependency of `@systemfsoftware/effect-gherkin-spec`, `@systemfsoftware/effect-schema-law`, `@systemfsoftware/effect-schema-vite`, `@systemfsoftware/effect-spec-runtime`, `@systemfsoftware/storybook-gherkin`, `@systemfsoftware/trace-spec`, `@systemfsoftware/vitest` and `@systemfsoftware/vitest-config` is now `^5.0.1`, so a consumer needs at least Vitest 5.0.1. `@systemfsoftware/trace-spec` depends on `@opentelemetry/semantic-conventions` `^1.43.0` (was `^1.33`).

The packed `devDependencies` range on `@systemfsoftware/oxlint-config-recommended` moves to its new major.

Step contexts now carry `expect`: the assertions of whichever runner the play runs in.

Under Storybook it stays `storybook/test`'s `expect`. In vitest browser mode (through `@storybook/addon-vitest`) it is vitest's own `expect`, so a step handler can reach the matchers only vitest has — `toMatchScreenshot`, `toMatchAriaInlineSnapshot`, `toMatchTextContent` — as `await ctx.expect(locator).toMatchAriaInlineSnapshot(…)`, without importing `vitest` where a project bans that import.

The assertions are promise-shaped: `await` them. `vitest` is an optional peer dependency.

- `DuplicateCapture` carries its capture name in `capture` and `OutlineDuplicateRowName` carries its row name in `rowName`, where both carried it in `name`. A `name` payload field shadows the error's own `name`, so logs showed the field value instead of the error type. Read `capture` or `rowName`.
- Every `Schema.Class`, `TaggedClass` and `TaggedError` the packages export is branded, so two classes with the same shape are no longer assignable to each other.
