---
title: A check that nothing is left running passes when the work dies too early
date: 2027-01-01
category: logic-errors
module: effect-atom
problem_type: logic_error
component: tooling
symptoms:
  - Work started by a mounted `concurrent: true` function atom is interrupted one tick later, while every fiber check passes
root_cause: async_timing
resolution_type: code_fix
severity: high
tags: [effect-atom, conformance, fibers, interruption, dependency-tracking, idle-eviction]
---

# A check that nothing is left running passes when the work dies too early

## Problem: the wrong assumption

`Conformance.released` had a scenario for concurrent runs, so they looked covered. It asks one thing: after the owner lets
go, is anything still running? Work that is killed at once answers that perfectly. The ordinary test beside it did ask
whether runs finish, but it started and finished them in one tick, and the kill came on the next one.

## Mechanism: how work dies early in the registry

Calling the context, `get(atom)`, records a dependency only until `get.isFn` is set. After that the same call still returns
the value and records nothing. An atom read that way has no reader the registry knows of, so with an idle time of zero it is
collected on the next tick and its finalizer runs. When that finalizer interrupts fibers, the work stops although its
owner is mounted. Nothing at the call site shows it.

## The trap in the repair

Recording the dependency is not enough by itself. The early kill was also the only thing that made `Atom.Interrupt` and
`Atom.Reset` stop concurrent runs, so a repair that only keeps the work alive leaves those two without effect. Before
removing an accidental cleanup, find out what relies on it.

## What catches it

- Pair every "nothing is left running" check with one that asks whether work finishes when nobody stops it. A
  `Conformance.sequential` model that counts started, stopped and finished runs asks both, and finds the repair's trap too.
- Let time pass between starting work and looking at it. A test that never leaves the tick cannot see a collection.
- In a simulated run, hold the work open with a `Deferred`, not a sleep. The registry runs work on its own scheduler, and a
  sleep there fails as `no task to run`, which looks like a broken fix and is a broken test.
