# @systemfsoftware/effect-atom

## 9.0.1

### Patch Changes

- Function atoms made with `concurrent: true` finish the work they start. Before, a run that took any time was interrupted on the next tick, even when it was the only one and its atom was mounted, and a run that answered right away left a `Failure` in place of its value. Writing `Atom.Interrupt` or `Atom.Reset` stops every run that is still going, at once.

## 9.0.0

### Major Changes

- Require Node.js 26 or later. The packages now declare `engines.node` as `>=26.0.0`, the line the workspace tests on.

### Minor Changes

- Export every type the public API mentions, read the registry implementation through its public engine interface, and keep one shared top type.

### Patch Changes

- Write the published declaration files and API reports with @systemfsoftware/api-extractor, from the raw declarations the bundler writes.

## 8.0.4

### Patch Changes

- `Atom.Registry.Registry` is now an interface instead of a type alias. Before, TypeScript could run out of memory when it wrote declarations or reused incremental build info for code whose inferred types include a registry, such as a component with a `registry` prop. If declaration output now reports `TS4023` for such an export, give that export an explicit type.

- Update dependencies, including Effect 4.2.2, TypeScript 7.1.2 and oxlint 1.99.

## 8.0.3

### Patch Changes

- `Atom.family` keeps returning one atom for a key. Before, when an atom was garbage-collected and its key was used again, the late cleanup of the collected atom could drop the new one, and the next call made a second atom for the same key.

## 8.0.2

### Patch Changes

- Consolidate pending dependency updates: Effect moves to the 4.2 line, oxlint to 1.97, and other catalog pins update, verified against the new versions.

- Test with `effect-schema-law` 6.3.0.

## 8.0.1

### Patch Changes

Build tooling only: the build task runner moves to turbo 2.11.13 (a devDependency; no runtime or API change).

Build-time Node.js type definitions move to `@types/node` 26 (a devDependency; no runtime or API change).

## 8.0.0

### Major Changes

`Atom.keepAlive`, `Atom.setIdleTTL`, `Atom.withLabel` and every other configuration step applied to a runtime atom now return a runtime whose `atom`, `fn`, `pull` and `subscriptionRef` members read that returned runtime, and each runtime keeps the same member functions on every read. Before, they read the runtime `Atom.context()` first returned, so `Atom.keepAlive(Atom.context()(layer))` did not keep the Layer alive. `Atom.runtime` now takes `members` as a function of the runtime it builds for: `members: (self) => RuntimeMembers`.

The React README documents how a page with several independently mounted roots, such as an island architecture, shares one registry and one built runtime Layer.

## 7.0.1

### Patch Changes

Depend on caret ranges of `@systemfsoftware` packages that npm serves, so every package installs from the registry; `oxlint-config-frontend` no longer pins `oxlint-config-recommended` to a version npm does not publish.

## 7.0.0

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

- `DuplicateCapture` carries its capture name in `capture` and `OutlineDuplicateRowName` carries its row name in `rowName`, where both carried it in `name`. A `name` payload field shadows the error's own `name`, so logs showed the field value instead of the error type. Read `capture` or `rowName`.
- Every `Schema.Class`, `TaggedClass` and `TaggedError` the packages export is branded, so two classes with the same shape are no longer assignable to each other.
