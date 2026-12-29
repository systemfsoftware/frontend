---
title: Opening the dev shell built every npm package first
date: 2026-12-29
category: build-errors
module: flake.nix
problem_type: build_error
component: tooling
symptoms:
  - "`nix develop` or direnv builds hundreds of derivations before the shell opens"
  - A dependency update makes everyone who enters the repository wait, even to edit a file
root_cause: config_error
resolution_type: config_change
severity: medium
tags: [nix, devshell, direnv, pnpm-store]
---

# Opening the dev shell built every npm package first

## Problem

The default dev shell set `SANDBOX_PNPM_STORE` to the pnpm store derivation and listed `release-tools` among its
packages. A shell's environment and packages are built before it opens, so entering the repository built one derivation
per npm package in both: 318 of them in the state measured.

## Solution

Build each only where it is used. `bin/bootstrap`, which `pnpm bootstrap` runs, builds the store and exports
`SANDBOX_PNPM_STORE`, with an out-link under `.cache` so garbage collection keeps it. The release tools moved to a
`release` shell. The shared release workflow fetches its own copy.

## Prevention

Do not put a derivation that follows the lockfile in a dev shell's environment or packages. Every shell entry pays for
it. To check what entering the shell needs, search the output of `nix derivation show -r` on the shell for the
derivation's name.
