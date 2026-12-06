---
title: The pre-commit sandbox blocked dprint from downloading its plugins
date: 2026-12-06
module: git-hooks
problem_type: build-error
tags: [husky, lint-staged, dprint, sandbox]
---

# The pre-commit sandbox blocked dprint from downloading its plugins

## Invariant

Every tool that lint-staged runs inside the pre-commit `sandbox` can fetch what it needs at run time. The sandbox allows egress to exactly those hosts and nothing else.

## What was wrong

`.husky/pre-commit` runs lint-staged through `sandbox`, which gives the command an empty `$HOME` and blocks all network egress unless `--allow-host` opens it. dprint keeps its compiled plugins under `$HOME/.cache/dprint`. Inside the sandbox that cache is always empty, so dprint must download every plugin `dprint.json` lists from `plugins.dprint.dev`. With no egress, every commit that staged a file dprint formats failed:

```
✖ dprint fmt --allow-no-files -- <file>:
Error resolving plugin https://plugins.dprint.dev/typescript-0.96.1.wasm: … Temporary failure in name resolution.
```

A warm cache on the host did not help, because the sandbox never sees the host's `$HOME`.

## Fix

Add `--allow-host plugins.dprint.dev` to the `sandbox` call in `.husky/pre-commit`. All five plugin URLs in `dprint.json` are on that host. A cold fetch costs about 3 s per commit.

## How to check it

```bash
nix develop -c sandbox --allow-host plugins.dprint.dev -- dprint check <a staged markdown file>
```

passes, and the same call without the flag fails to resolve the plugin host.

## When this recurs

If `dprint.json` adds a plugin from another host, the commit fails the same way. Add that host to the hook's `--allow-host` list, and keep the list to the hosts `dprint.json` names.
