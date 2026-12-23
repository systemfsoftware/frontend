---
title: Browser tests cannot start when npm's Playwright and the Nix browser differ
date: 2026-12-23
category: build-errors
module: dev-shell-browsers
problem_type: build_error
component: frontend
severity: high
symptoms:
  - "`@systemfsoftware/effect-atom-react#test` fails because the Chromium executable does not exist."
  - "Every merge-queue draft fails, whatever the pull request changed."
root_cause: config_error
resolution_type: config_change
tags: [playwright, nix, chromium, vitest-browser, dependency-bumps]
---

# Browser tests cannot start when npm's Playwright and the Nix browser differ

## Problem

Wrong assumption: any recent Chromium from nixpkgs will do for npm's Playwright. Playwright looks for one exact build number, the `revision` in its own `browsers.json`, and accepts no other.

The catalog moved `playwright` to 1.66.0, which looks for build 1259. The dev shell took its browser from nixpkgs, which packaged Playwright 1.64.1 and build 1248. The two versions had no link between them, so nothing failed until a browser test ran.

## How to spot it

- The error names a missing `chromium_headless_shell-<number>` path, and `PLAYWRIGHT_BROWSERS_PATH` holds a different number.
- Unrelated pull requests fail on the same test.

## Solution

`nix/playwright-headless-shell.nix` reuses the nixpkgs package but downloads the build the npm version asks for. It compares its version with `pnpm-workspace.yaml` and refuses to evaluate when they differ, so the next bump fails with the file and fields to change instead of a missing executable.

## Prevention

- When you bump `playwright`, update `playwrightVersion`, `revision`, `browserVersion` and both hashes in that file. `revision` and `browserVersion` come from `packages/playwright-core/browsers.json` at the matching Playwright tag.
- Do not lower the npm version to match nixpkgs.
