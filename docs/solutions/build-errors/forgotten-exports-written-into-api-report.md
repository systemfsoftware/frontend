---
title: Forgotten exports are written into API reports instead of failing api:check
date: 2026-12-29
category: build-errors
module: packages
problem_type: build_error
component: api_reporting
symptoms:
  - "api.md contains (ae-forgotten-export) lines naming symbols the entry point does not export"
  - "API reports change dist line numbers on every rebuild"
  - "An unexported public type passes api:check because API Extractor writes the warning into the report"
root_cause: configuration_error
resolution_type: code_fix
severity: medium
tags:
  - api-extractor
  - api-report
  - typescript
---

# Forgotten exports are written into API reports instead of failing api:check

## Problem: the wrong assumption

`ae-forgotten-export` with `logLevel: error` makes a missing export fail the build. API Extractor's message rule also carries `addToApiReportFile`, which defaults to `true`, so the error is written into the report as a `// Warning:` comment and the extractor exits successfully. The report then matches on the next `api:check`, and a public signature that mentions an unexported type passes.

The same default also puts `dist/...:line` references into the report's analysis warning block, so the report changes on every rebuild.

### How to spot it

An `etc/*.api.md` contains an `ae-forgotten-export` line, a `dist/...:line` reference, or mentions an `X_base` name with no declaration of its own in the report. A report generator run with `logLevel: error` exits zero even though the report gained warnings. A `public` type signature names a symbol that the entry point does not export, or carries a `$1`/`_2` suffix from two copies of one type or a `typeof` of a private value.

## Architectural invariants: what prevents it in the code

Messages that must fail the check are configured with `addToApiReportFile: false`; `logLevel` only controls whether the message is printed. Every public type we own that a signature mentions is exported from the entry point. A duplicate type is written once and imported. A private value used in a public position gets a named exported type instead of `typeof` the value. A private spelling of a library type that the lint rules refuse to inline stays one exported type instead of two copies.

A compiler-generated `X_base` class is the base TypeScript synthesizes for a `Schema.TaggedError` or `Schema.Class` subclass; no package can export it. A package containing one sets `apiReport.includeForgottenExports: true` so the report prints the base declaration and the real signature, and sets `ae-forgotten-export` to `{ "logLevel": "none", "addToApiReportFile": false }`. `includeForgottenExports` alone still writes the warning comment when `addToApiReportFile` stays at its default `true`.

A package whose entry point exports everything through one bundled namespace (`export * as Atom`) cannot fail on a forgotten export: API Extractor prints only the namespace's export list and does not check the field types behind it. Setting `logLevel: error` with `addToApiReportFile: false` keeps the setting correct for that shape but does not make `api:check` reject a missing export.

### What would have caught it

A check that asserts no `etc/*.api.md` contains `ae-forgotten-export` or a `dist/...:line` reference. Reviewing a report change for those strings catches both the written warning and the line-number churn before merging.
