# @systemfsoftware/oxlint-config-frontend

## 1.0.0

### Major Changes

- Require Node.js 26 or later. The packages now declare `engines.node` as `>=26.0.0`, the line the workspace tests on.

### Minor Changes

- Set `complexity` to off in the frontend lint preset so function branching is not limited, while every other rule stays in force.

## 0.1.5

### Patch Changes

- Update dependencies, including Effect 4.2.2, TypeScript 7.1.2 and oxlint 1.99.

## 0.1.4

### Patch Changes

- Consolidate pending dependency updates: Effect moves to the 4.2 line, oxlint to 1.97, and other catalog pins update, verified against the new versions.

## 0.1.3

### Patch Changes

Build tooling only: the build task runner moves to turbo 2.11.13 (a devDependency; no runtime or API change).

Build-time Node.js type definitions move to `@types/node` 26 (a devDependency; no runtime or API change).

## 0.1.2

### Patch Changes

Depend on caret ranges of `@systemfsoftware` packages that npm serves, so every package installs from the registry; `oxlint-config-frontend` no longer pins `oxlint-config-recommended` to a version npm does not publish.

## 0.1.1

### Patch Changes

These packages are now verified against effect 4.1.0. The published peer range on `effect` stays `^4`, so no install requirement changes.

A pull atom in `@systemfsoftware/effect-atom` now keeps the longest batch it has delivered: when two concurrent pulls finish out of order, the atom no longer drops back to the shorter batch.

The frontend oxlint preset moved into the frontend repository with its rules unchanged.
