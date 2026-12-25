---
title: The late cleanup of a collected atom drops the atom that replaced it
date: 2026-12-25
category: logic-errors
module: effect-atom
problem_type: logic_error
component: tooling
symptoms:
  - A value written to `family(key)` is missing when another component reads `family(key)`
  - The loss is intermittent and gets more likely the longer a page or a browser test file runs
root_cause: async_timing
resolution_type: code_fix
severity: high
tags: [effect-atom, family, weakref, finalization-registry, garbage-collection]
---

# The late cleanup of a collected atom drops the atom that replaced it

## Problem

`Atom.family` keeps a `WeakRef` to each atom under its key, and a `FinalizationRegistry` that removes the key once the
atom is collected. The two are not simultaneous: `deref()` answers `undefined` as soon as the atom is collected, and the
cleanup runs later. In between, a call with the same key makes a new atom and stores it under that key. The cleanup of
the old atom then removed the key, so it removed the new atom. The next call made a third one, and two parts of a page
that asked for the same key held different atoms.

## What didn't work

Longer waits in the tests that failed. The value was not late: it had been written to an atom nobody was reading.

## Solution

The cleanup removes a key only when the atom stored under it is itself collected:

```ts
const live = MutableHashMap.get(atoms, arg).pipe(Option.flatMapNullishOr((ref) => ref.deref()))
if (Option.isNone(live)) MutableHashMap.remove(atoms, arg)
```

## Prevention

A `FinalizationRegistry` callback says only that some earlier value is gone. Any callback that deletes by key must check
what the key holds now. `tests/family-collection.integration.test.ts` runs the order under V8's own collector: collect, ask again,
then let the cleanup run.
