---
title: A test fixture is read through Effect FileSystem when package lint bans node builtins
date: 2026-12-07
category: workflow-patterns
module: '@systemfsoftware/storybook-gherkin'
problem_type: test-environment
tags: [effect-file-system, oxlint, no-restricted-imports, storybook-csf, vitest]
---

# A test fixture is read through Effect FileSystem when package lint bans node builtins

## Invariant

A test that reads a file off disk resolves its path from the test module and reads it through a service the test's own layer provides. It never asks the process working directory where it is, and never reaches for a Node builtin the package lint refuses.

Two independent gates impose this in `@systemfsoftware/storybook-gherkin`, and either one alone is enough to break a fixture read that ignores it:

- the package's lint preset (`@systemfsoftware/oxlint-config-frontend`) reports `eslint(no-restricted-imports)` on a Node builtin import in a file the preset calls source, so `node:fs` and `node:url` are not available to the test;
- the pre-push test gate loads every test module before it decides whether the module is an integration test, so a module-scope binding it cannot resolve fails the push regardless of what the test does at run time.

## Problem: what was wrong

The CSF4 index conformance lane in `@systemfsoftware/storybook-gherkin` — `indexedFile` in `csf4-index.integration.test.ts`, feeding `loadCsf` and `CsfFile.parse` — needs the CSF4 text of a fixture story file to feed Storybook's indexer. The fixture is `journey.stories.ts` in the `__fixtures__` directory beside the test.

Reading it with `node:fs` was refused by the package lint. Reading it with Vite's `?raw` import satisfied lint, but left a module-scope binding that the pre-push test gate could not resolve, so the gate failed on the module itself rather than on the test. The two refusals are disjoint: the lint rule is about the specifier, the gate is about module evaluation before any test runs.

A second, quieter defect shared the same line: the fixture path was written relative to the package root, so the read only worked when the process working directory happened to be the package directory. Under a runner that starts the suite from the workspace root, the same test reads a path that does not exist.

## Fix

The read is one effect over Effect's `FileSystem` service, provided by `NodeFileSystem.layer` at the test's `.withLayer(...)` edge:

```ts
const indexedFile = Effect.gen(function*() {
  const fs = yield* FileSystem
  const source = yield* fs.readFileString(fixturePath)
  return loadCsf(source, { fileName: fixturePath, makeTitle: (title) => title }).parse()
})
```

`NodeFileSystem.layer` supplies the only host capability the test needs, and it arrives through a layer instead of a module-scope import, so neither gate sees an unresolved binding or a restricted specifier.

The path is derived from the test module, not the working directory:

```ts
const fixturePath = `${import.meta.dirname}/__fixtures__/csf4-index/journey.stories.ts`
```

`import.meta.dirname` is the directory of the test file itself, so the read is correct from any working directory and needs no import — which is what keeps it clear of the Node-builtin restriction in the first place.

## The rule the fix generalizes to

**When a package lint bans Node builtins, the replacement is a service plus a layer, not another import form.** Substituting one module specifier for another (`?raw`, a Vite alias, a relative re-export) moves the binding rather than removing it, and the module-evaluation gate still has to resolve it. An effect over `FileSystem` removes the binding entirely and makes the dependency explicit in the test's layer, which is the same shape every other host capability in this package takes.

**Any path a test reads is resolved from the test module, never from the process.** A path relative to the package root encodes an assumption about the runner's working directory that nothing in the test states. `import.meta.dirname` states it.

## How to check it

```bash
pnpm --filter @systemfsoftware/storybook-gherkin lint
pnpm --filter @systemfsoftware/storybook-gherkin exec tsc -b
pnpm --filter @systemfsoftware/storybook-gherkin test
```

Lint proves the specifier is gone; the test run proves the fixture was found and indexed, and it is the run that fails first if the path is once again working-directory dependent. The pre-push test gate is the check that catches a reintroduced module-scope binding, since it loads the module before admitting the test.

## When this recurs

Every new test that reads a file in this package is a candidate: a `node:` import in a test module, a `?raw` import, an alias, or a path string anchored at the package root. Ask three questions — does the specifier appear on the restricted list, does the module resolve with no test running, and does the path survive a different working directory? A fixture read that answers all three needs no fixture plumbing at all.

Any other package in the workspace that adopts the same lint preset inherits both refusals, and the same fix shape applies.
