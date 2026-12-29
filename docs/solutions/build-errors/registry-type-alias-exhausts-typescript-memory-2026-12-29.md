---
title: A type alias for the registry handle makes TypeScript run out of memory
date: 2026-12-29
category: build-errors
module: effect-atom
problem_type: build_error
component: tooling
symptoms:
  - An incremental typecheck grows until it is killed after one file that declares globals changes
  - Declaration output for a component with a `registry` prop never finishes
  - The same project typechecks from scratch in under a second
root_cause: wrong_api
resolution_type: code_fix
severity: high
tags: [effect-atom, typescript, declaration-emit, incremental, tsbuildinfo, type-alias]
---

# A type alias for the registry handle makes TypeScript run out of memory

## Problem

`Registry` was a type alias for `Handle.Handle<TypeId, Record<never, never>, RegistryImpl>`. When a file inferred a type
that contains a registry without importing the name, TypeScript printed the type by expanding it, and the expansion did
not finish.

Two things print types this way: declaration output, and an incremental typecheck after a file that affects the global
scope has changed. A first incremental typecheck prints nothing, so it passes and hides the problem.

## What didn't work

Running the check again. A killed run leaves the old build info in place, so the next run starts from the same state and
fails the same way.

## Solution

Give the type a name of its own:

```ts
export interface Registry extends Handle.Handle<TypeId, Record<never, never>, RegistryImpl> {}
```

TypeScript refers to an interface by name and does not expand it.

Measured with TypeScript 7.1.2 on a project of three files, using the package's built declarations and a 1.5 GB limit:

| Case                                   | Alias              | Interface     |
| -------------------------------------- | ------------------ | ------------- |
| Incremental typecheck, first run       | 0.2 s, 114 MB      | 0.2 s, 126 MB |
| Incremental typecheck, globals changed | killed after 5.8 s | 0.1 s, 114 MB |
| Declaration output                     | killed after 5.9 s | 0.2 s, 116 MB |

In the last case the interface version reports `TS4023`, because the exported value has an inferred type whose name the
file cannot reach. An explicit type on that export settles it.

## Prevention

Test a public handle type from a consumer that infers it and does not import it. A from-scratch typecheck is not enough:
change a file that declares globals and run the incremental typecheck a second time. `ReadonlyRef`, `AtomRef` and
`Collection` are also aliases of `Handle.Handle`; they passed the same test and stay aliases.
