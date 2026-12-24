---
title: A delegated sandbox loses the delegation key for the tools it runs
date: 2026-12-24
category: build-errors
module: git-hooks
problem_type: build_error
component: tooling
symptoms:
  - "dprint sandbox: bubblewrap cannot start here, from a pre-commit hook inside an agent sandbox"
  - The same formatter call succeeds when run outside the hook
root_cause: config_error
resolution_type: config_change
severity: medium
tags: [husky, sandbox, dprint, delegation]
---

# A delegated sandbox loses the delegation key for the tools it runs

## Problem

Inside a host that forbids nested user namespaces and sets `SANDBOX_DELEGATED=1`, the hook's `sandbox` stands down
correctly, yet the formatter it starts still tries to build its own sandbox and fails:

```
bwrap: Failed to make / slave: Operation not permitted
dprint sandbox: bubblewrap cannot start here. If this already runs inside another sandbox that forbids nested user namespaces, set SANDBOX_DELEGATED=1 to let that sandbox confine dprint instead.
```

The stand-down is `delegationGate` from the `tool-sandbox` package, used by `nix/sandbox/default.nix` of
`pnpm-release-management`.

## What didn't work

The wrong assumption was that a variable set on the host reaches every gated tool below it. Standing down does not
mean running in the host's environment: `sandbox` still starts its child with only the environment it would have
given inside the sandbox. Setting `SANDBOX_DELEGATED=1` in front of the hook changed nothing for the same reason.

## Solution

The hook passes `SANDBOX_DELEGATED` through, like the Git variables. It passes the host's value and never sets one:
the gate refuses to stand down where nesting is still allowed, so a hard-coded value would break unsandboxed hosts.

## Why this works

Each gated tool decides for itself from two facts: the host's key, and a probe showing nesting is forbidden. The
probe already holds for every child. Only the key was missing.

## Prevention

When one sandboxed tool starts another, pass the delegation key with the other variables the child needs. To spot the
problem, compare the failing tool run directly against the same tool run under the outer wrapper.
