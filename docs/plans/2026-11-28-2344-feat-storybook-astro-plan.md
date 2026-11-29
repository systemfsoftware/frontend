---
title: Storybook for Astro components - Plan
type: feat
topic: storybook-astro
date: 2026-11-28
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Storybook for Astro components - Plan

## Goal Capsule

- **Objective:** A developer on an Astro and React site writes stories for `.astro` components next to their React islands, and those stories render, hydrate, run their scripts and animate in a real browser the way the built site does, so section-level behaviour and motion can be reviewed and tested in Storybook.
- **Means:** a Storybook framework and renderer for Astro, written clean-room in this repository and published as `@systemfsoftware/storybook-astro` and `@systemfsoftware/storybook-astro-renderer`.
- **Product authority:** this repository owns the framework rather than depending on third-party code. Sites that consume it plan their own page-level testing separately.
- **Open blockers:** none.

## Product Contract

### Summary

Ship our own Storybook framework for Astro: `.astro` components render through Astro's Container API, their React islands hydrate under their real client directives, and their scripts and styles run in the canvas as on the site. Stories run under Vitest browser mode and the existing `@systemfsoftware/storybook-gherkin` play functions, so motion and behaviour can be checked one section at a time.

### Problem Frame

Storybook's official frameworks cannot render `.astro` files, so an Astro site's stories cover only its React islands. Page sections, which are `.astro` files that wrap islands and carry page scripts, can only be checked by loading a whole page. That hides which section broke and makes motion hard to isolate.

The community `storybook-astro` project covers this, but depending on third-party code is ruled out. #76 brought in a snapshot of upstream 1.17.0 (33,580 added lines) and was closed on 2026-11-26 as superseded by a clean-room implementation. That implementation never landed: `main` has no Astro package.

### Key Decisions

- **Clean-room, owned here.** Written against public Astro and Storybook APIs with no upstream code, licensed Apache-2.0 like the rest of this repository. Governs R9, R10.
- **React is the only island framework.** It is the only UI framework this stack uses. Governs R2.

### Requirements

**Rendering**

- R1. A story whose component is an `.astro` file renders through Astro's Container API with its props and slots, in `storybook dev` and in a static `storybook build`.
- R2. React islands inside a rendered `.astro` component hydrate in the canvas under their own client directive: `load`, `idle`, `visible`, `media` and `only` behave as they do on the built site.
- R3. Component `<script>` tags and scoped styles run and apply in the canvas as on the built site, including module scripts that run once per page.
- R4. A render failure shows its error in the canvas and fails the story's test; it never falls back to a partial render.

**Testing**

- R5. Astro stories run under `@storybook/addon-vitest` in Vitest browser mode, with the same portable-stories API React stories use.
- R6. `@systemfsoftware/storybook-gherkin` play functions run against Astro stories unchanged.
- R7. A play function can control animation time on a rendered section, by pausing, seeking and reading the page's animations, so a test can sample a section's motion at fixed points.

**Developer loop**

- R8. Editing an `.astro` component or its island in `storybook dev` re-renders the open story with the change.

**Repository bar**

- R9. The packages pass this repository's lint preset and enrolled compound packs with no per-package rule disabled.
- R10. No file contains or derives from upstream `storybook-astro` code.
- R11. The packages are published to npm with the rest of this repository's packages and are exercised by a story set in this repository that runs in CI.

### Acceptance Examples

- AE1. **Covers R1, R2.** An `.astro` section that wraps a React island marked `client:visible` renders server-side; the island stays unhydrated until the story scrolls it into view, then hydrates.
- AE2. **Covers R3, R7.** A section whose page script animates charts on entry renders in a story; a play function pauses the animations, seeks to 50%, and reads each chart's computed style.
- AE3. **Covers R4.** An `.astro` component that throws while rendering fails its Vitest story test with the thrown error; it does not show an empty canvas.
- AE4. **Covers R6.** A Gherkin scenario written for a React story runs against an Astro story of the same section with no change to its steps.

### Scope Boundaries

- Vue, Svelte, Preact, Solid and Alpine islands are out of scope.
- Editing Astro story args through the Controls panel in a static build is deferred.
- A separate render server for production Storybook builds is deferred.
- Astro's font API (preload links and fallback metrics) in stories is deferred.

<!-- ce-section: work-relationships -->

### How This Work Fits Together

This plan covers the Storybook framework for Astro. The breakdown below is the current understanding, not a committed roadmap.

- **Consuming Astro sites** add section stories that use it. Each consuming site plans its own page-level tests (throttled browser runs against the built site) separately. Those tests can proceed independently of this plan; this plan enables section-level motion checks in them.

### Outstanding Questions

**Deferred to Planning**

- Supported version ranges for Storybook (10 and 11), Astro and Vite.
- Package layout under `packages/`.
