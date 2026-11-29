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
- **Means:** a Storybook framework and renderer for Astro, written clean-room in this repository and published as `@systemfsoftware/storybook-astro` and `@systemfsoftware/storybook-astro-renderer` (KTD1, KTD3).
- **Product authority:** this repository owns the framework rather than depending on third-party code. Sites that consume it plan their own page-level testing separately.
- **Authority order:** Product Contract requirements win on behaviour; Key Technical Decisions win on mechanism within them; a unit overrides neither.
- **Execution profile:** one pull request holding U1 through U8.
- **Stop conditions:** stop and report if Astro's Vite plugins cannot share Storybook's dev server without taking over its routes (U3's first proof), or if an `.astro` render cannot run inside Vitest browser mode's Vite server. Either one invalidates KTD3, and the plan returns to planning.
- **Who finishes:** an implementer working from this plan builds and opens the pull request. Merging goes through this repository's merge queue. The first npm publish of the two new names waits on the gate under Outstanding Questions.
- **Open blockers:** none for building and merging.

---

## Product Contract

Product Contract preservation: Product Contract unchanged; the two Deferred-to-Planning questions are resolved by KTD1 and KTD2, and one release gate is added under Outstanding Questions.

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

#### Considered and not built

- Decorators that wrap an Astro story's markup are not supported: the canvas receives server HTML, and no requirement asks for wrapping. A consumer need for a wrapper layout would change this.
- No animation helper API ships for R7: the Web Animations API already pauses, seeks and reads animations in the canvas (KTD9). A consumer whose motion library bypasses the Web Animations API would change this.
- Story args are not passed to Astro as functions or class instances: props cross a process boundary as JSON (KTD5).

#### Deferred to Follow-Up Work

- Storybook 11 support: widen the peer range once `storybook` 11.0.0 is stable and in the workspace catalog (KTD2).

<!-- ce-section: work-relationships -->

### How This Work Fits Together

This plan covers the Storybook framework for Astro. The breakdown below is the current understanding, not a committed roadmap.

- **Consuming Astro sites** add section stories that use it. Each consuming site plans its own page-level tests (throttled browser runs against the built site) separately. Those tests can proceed independently of this plan; this plan enables section-level motion checks in them.

### Outstanding Questions

**Gate on first publish (does not block merge)**

- npm trusted publishing for the two new package names must be set up by whoever holds this repository's npm publishing rights before the release workflow can publish them (AGENTS.md Boundaries: publishing is user-confirmed). Until then R11's "published to npm" is met by the release pull request versioning them, and the first publish follows that setup.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Two packages under `packages/storybook-astro/`: a Node framework and a browser renderer.** `packages/storybook-astro/framework` publishes `@systemfsoftware/storybook-astro` (Storybook preset, Vite plugin, render endpoint, static prerender). `packages/storybook-astro/renderer` publishes `@systemfsoftware/storybook-astro-renderer` (canvas rendering, portable stories, story types, the wire contract). The framework depends on the renderer at its exact workspace version. The renderer never imports the framework, `astro`, `vite` or a Node built-in, so story files and the canvas bundle load no server code. `pnpm-workspace.yaml` gains the `packages/storybook-astro/*` glob. This follows Storybook's own framework/renderer split (`@storybook/react-vite` over `@storybook/react`) and keeps both names the Goal Capsule commits to.
- KTD2. **Supported ranges: Storybook `^10.6.2`, Astro `^7.4.8`, `@astrojs/react` `^7.1.5`, Vite `^8.3.6`, React `^19.3.0`.** Storybook 10.6.2 is the catalog pin. 11 is at `11.0.0-rc.1` on its `next` tag and is not in the catalog, so it moves to follow-up work. The Astro floor is 7.4.8 because the story set runs on 7.4.x and 7.4.8 declares `vite ^8.3.6`, the lowest Vite this plan supports (7.4.13 declares `^8.3.8`). The catalog's `vite` therefore moves from 8.3.4 to 8.3.8 (released 2026-11-11, past the workspace's three-day `minimumReleaseAge`), so Astro's plugins and Storybook's builder share one Vite instance. The catalog gains `astro: 7.4.13` and `@astrojs/react: 7.1.9`. Vitest stays 5.0.5, which `@storybook/addon-vitest` 10.6.2 accepts (`^3 || ^4 || ^5`).
- KTD3. **`.astro` components render in Node, in the Vite dev server's SSR environment, never in the browser.** The framework preset's `viteFinal` calls the config function `getViteConfig` from `astro/config` returns (it loads the consumer's `astro.config` and its `@astrojs/react` integration) with Storybook's Vite `ConfigEnv`. It keeps Astro's compiler, virtual-module and React plugins, drops every Astro plugin that adds dev-server middleware or serves HTML, and merges the result into Storybook's builder config. On top of that it adds one framework plugin with three jobs:
  1. An `.astro` import resolves by who imports it, in every environment. Imported from another `.astro` file, or by `render.ts` through its own marked import of a component id, it resolves to the compiled component. Imported from anything else, a story file above all, it resolves to a small handle module carrying the component's root-relative POSIX module id and no dependency on the file's content. So a story file imports the same handle in the browser and in KTD8's Node prerender, and no machine path reaches a bundle.
  2. A dev-server middleware takes a render request, resolves the id against the Vite root, imports the component through the SSR environment's module runner, and renders it with `experimental_AstroContainer` from `astro/container`.
  3. The container gets React's server renderer through `addServerRenderer` with the default export of `@astrojs/react/server.js`, React's client renderer through `addClientRenderer` with `@astrojs/react/client.js`, and a `resolve` function that maps each island's component and renderer specifier to a URL the same dev server serves.

  `@storybook/addon-vitest` builds Vitest's browser-mode server from the same preset, so stories under Vitest use the same endpoint (R5). This is the one design that keeps islands, directives and scripts byte-for-byte Astro's own output.
- KTD4. **One wire contract, owned by the renderer, decoded at every boundary.** A render request (component id, props, slots) and a render outcome, a tagged union of `Rendered` (HTML plus the style and script assets the render used) and `RenderFailed` (message and stack), are Effect Schemas in the renderer package. They are exported from its root because the framework, a consumer, builds its responses against their encoded type (pack: package-surface, subpaths-serve-consumers.md). The renderer decodes every response and every static outcome. A transport failure or an undecodable body becomes a `RenderFailed`, so no code path can insert unvalidated HTML (SF-IMP-1). Both packages take `effect` as a regular dependency from the catalog, not a peer, so an Astro site that does not use Effect installs nothing extra by hand.
- KTD5. **Story args are JSON props plus a `slots` record, and the type refuses anything else.** The renderer's story types bind an Astro story's args to JSON values. Under the reserved `slots` key, each named slot (`default` for the default slot) maps to an HTML string, and every other key is a prop. A function-valued arg, a class-instance arg and a non-string slot each fail to compile (SF-IMP-1), with one tstyche assertion per closed state under SF-IMP-4. Args that arrive at runtime through argTypes enhancers are still encoded by the request schema, and a non-JSON value becomes a `RenderFailed` that names the arg.
- KTD6. **The canvas takes the HTML as one page load, and the render resolves only after its scripts ran.** The renderer replaces the canvas content with the rendered HTML, inserts the render's styles (KTD12), appends its script modules, and runs every script with Storybook's public `simulatePageLoad` from `storybook/preview-api`. That covers Astro's inline island bootstrap, directive scripts and component module scripts (R2, R3). `simulatePageLoad` replaces each script element with a fresh one, so only after it returns does `renderToCanvas` select the live module scripts in the canvas, await each one's `load` or `error` event, then call `showMain` and resolve. A play function therefore never races a section's script. Island hydration after that point follows each directive, and plays wait for it with `findBy` queries. Each render counts as one page load: the server gives each render's module-script URLs a per-render query, so a script that runs "once per page" runs once per rendered story rather than once per canvas iframe (R3).
- KTD7. **A failed render throws after showing its error.** The server catches any render exception and answers `RenderFailed` with Astro's message and stack. The renderer calls Storybook's `showError` with them and throws, so the play function never runs, the Vitest story test fails with the thrown message (AE3), and no HTML from a failed render reaches the canvas (R4).
- KTD8. **A static build prerenders each story's declared args and bundles what the HTML points at.** In `storybook build`, at the client build's start, the framework plugin starts a private Vite SSR server with the same Astro configuration. It imports every story file that imports an `.astro` handle, along with `.storybook/preview`, and composes them with the renderer's portable `composeStories`, which merges project, meta and story args exactly as a test does. It renders each composed story's request through the same `render.ts` as dev.
  1. In build mode `render.ts` takes a `resolve` that emits each island component and `@astrojs/react/client.js` as a client chunk and returns a placeholder URL keyed by that chunk's reference. Every script and style module the renders reference (KTD12) is emitted the same way.
  2. When the bundle is generated, the plugin replaces every placeholder in each outcome with its chunk's emitted file name: the style and script lists, and each `astro-island`'s `component-url` and `renderer-url` attributes in the HTML. A style module maps to the CSS file Vite extracted for its chunk, not the chunk's JavaScript file. The plugin then writes one outcomes file at a fixed path beside `iframe.html`, keyed by component id and the canonical JSON of the request.
  3. In a production build the renderer fetches that file relative to the document once, decodes it (KTD4), and looks up each request. A missing key, which means args edited through Controls, renders a `RenderFailed` naming the deferred scope boundary.

  Story files that import `.astro` handles, and the preview, must be importable in Node: they may import browser components but not touch the DOM at module scope. A file that fails to import fails the build with its path and error. Keying by request rather than story id avoids recomputing Storybook's auto-titles in Node.
- KTD9. **R7 adds no framework API.** Once R3 holds, the page script's animations live in the canvas document, and a play function controls them through the Web Animations API, scoped to the story with `canvasElement.getAnimations({ subtree: true })`, then `pause` and `currentTime`. AE2's story is the proof.
- KTD10. **Hot reload has one path: the SSR graph's update re-renders the open story.** The client handle does not depend on the `.astro` file's content (KTD3 job 1), so no edit reaches the story through client HMR. Any update to a module in the SSR graph, whether an `.astro` file, an island's source or a style, is caught by the framework plugin's SSR hot-update hook, which sends one custom HMR event. The renderer's preview entry registers one listener at module scope and re-renders the current story only when it is an Astro story (R8). An island whose client module Vite also updates in place is replaced by that re-render, so the visible result is the edited code either way.
- KTD11. **Stories are the tests, and the framework package's `test` script runs them.** CI's full run calls `turbo run test` and not `test:browser` (`.github/workflows/ci.yml`), so the framework package's `test` script runs both its Vitest projects: the Storybook project in Chromium browser mode, with the browser context pinned to `reducedMotion: 'no-preference'`, and the Node integration project holding U8's static-build test. Stories and tests import both packages only by their published names (pack: testing, tests-reach-only-the-published-surface.md). That satisfies R11's "runs in CI" without touching the evaluator (pack: ui-testing, stories-are-the-ui-tests.md). Fixture `.astro` sections and React islands are invented for the tests (pack: public-repository, material-is-invented-generated-or-public.md).
- KTD12. **Scripts and styles come from the SSR module graph, not from the container.** `renderToString` resolves only island specifiers, so after each render `render.ts` walks the rendered component's transitive imports in the SSR environment's module graph. It collects every Astro style module and every component script module into the `Rendered` outcome's asset lists, as client URLs. Styles go in as stylesheet links, which Vite's dev server answers with CSS because the browser asks for `text/css`. The renderer removes the previous render's style elements before inserting the new ones, so styles never leak between stories (R3).

### High-Level Technical Design

Components and their dependencies:

```mermaid
flowchart TB
  Story["story file (*.stories.ts)"] --> Handle["client handle for Comp.astro"]
  Story --> RendererPkg["@systemfsoftware/storybook-astro-renderer"]
  RendererPkg --> Contract["RenderRequest / RenderOutcome schemas"]
  FrameworkPkg["@systemfsoftware/storybook-astro (preset)"] --> RendererPkg
  FrameworkPkg --> AstroVite["Astro Vite config (getViteConfig)"]
  FrameworkPkg --> Plugin["framework Vite plugin"]
  Plugin --> Endpoint["dev render endpoint"]
  Plugin --> Prerender["static prerender"]
  Endpoint --> Container["experimental_AstroContainer + React renderers"]
  Prerender --> Container
  Endpoint --> Contract
  Prerender --> Contract
```

One dev render, from story selection to a hydrated island:

```mermaid
sequenceDiagram
  participant C as Canvas (renderer)
  participant E as Render endpoint (framework)
  participant S as SSR module runner
  participant A as Astro container
  C->>C: encode RenderRequest from handle id and args (KTD5)
  C->>E: POST request
  E->>S: import component by module id
  E->>A: renderToString(component, props, slots)
  A-->>E: HTML with astro-island and script specifiers resolved to dev URLs
  E-->>C: RenderOutcome (Rendered or RenderFailed)
  C->>C: decode; on RenderFailed showError and throw (KTD7)
  C->>C: insert HTML and styles, simulatePageLoad (KTD6)
  C->>C: islands hydrate under their directives (R2)
```

Static build:

```mermaid
flowchart TB
  B["storybook build (client bundle)"] --> F["story files that import .astro handles"]
  F --> P["private SSR server imports stories and preview"]
  P --> CS["composeStories: final args per story"]
  CS --> R["render each request through render.ts"]
  R --> E["emit referenced islands, renderers, scripts and styles as client chunks"]
  E --> J["rewrite outcome URLs to emitted files; write outcomes file beside iframe.html"]
  J --> L["renderer in production fetches the file, decodes it, looks up the key; a miss is RenderFailed"]
```

### Output Structure

```text
packages/storybook-astro/
  framework/
    package.json, LICENSE, README.md, oxlint.config.ts, tsdown.config.ts, tsconfig*.json, vitest.config.ts
    astro.config.ts                      fixture site config with the React integration
    src/
      index.ts                           StorybookConfig type for .storybook/main.ts
      preset.ts                          core, previewAnnotations, viteFinal
      vite-plugin.ts                     client handle, render endpoint, HMR event, static prerender
      render.ts                          container setup and one render
    .storybook/main.ts, .storybook/preview.ts
    test/browser/
      fixtures/                          invented .astro sections and React islands
      *.stories.ts                       one story file per capability
    tests/static-build.integration.test.ts
  renderer/
    package.json, LICENSE, README.md, oxlint.config.ts, tsdown.config.ts, tsconfig*.json
    src/
      index.ts                           types, portable stories, wire contract
      contract.schema.ts                 RenderRequest, RenderOutcome
      render.ts                          renderToCanvas
      preview.ts                         preview annotations entry
    test-types/args.tst.ts
```

This tree shows the expected shape. Each unit's **Files** list is authoritative.

### Assumptions

- After the middleware-adding Astro plugins are dropped (KTD3), the remaining plugins still compile `.astro` and serve Astro's virtual modules inside Storybook's server. U3 proves this first. If it fails, the stop condition applies.
- A rendered component's style and script modules appear among its transitive imports in the SSR module graph after the render (KTD12). U3 checks this against real output before U4 builds on it.
- Chromium under the repository's Nix Playwright browsers, already used by `@systemfsoftware/storybook-gherkin`'s browser project, runs these stories in CI.

### Sequencing

U1 then U2, then U3, which carries the go/no-go proof. U4 through U7 build on U3 and can proceed in any order. U8 needs U2 and U3.

---

## Implementation Units

### U1. Workspace, catalog and package scaffolding

- **Goal:** Both packages exist as buildable, lintable, typecheckable workspace members with their published metadata.
- **Requirements:** R9, R11; KTD1, KTD2.
- **Dependencies:** none.
- **Files:**
  - `pnpm-workspace.yaml` (add the `packages/storybook-astro/*` glob; catalog `astro: 7.4.13`, `@astrojs/react: 7.1.9`, `vite: 8.3.8`)
  - `pnpm-lock.yaml`
  - `packages/storybook-astro/framework/{package.json,LICENSE,README.md,oxlint.config.ts,tsdown.config.ts,tsconfig.json,tsconfig.app.json,tsconfig.build.json,tsconfig.node.json,tsconfig.test.json}`
  - `packages/storybook-astro/renderer/{package.json,LICENSE,README.md,oxlint.config.ts,tsdown.config.ts,tsconfig.json,tsconfig.app.json,tsconfig.build.json,tsconfig.node.json,tstyche.json}`
  - `.changeset/<new>.md` (minor intent for both new packages)
  - `AGENTS.md` (the release bullet's count of published packages)
- **Approach:**
  1. Mirror `packages/gherkin/storybook-gherkin` for package.json shape, the `@systemfsoftware/source` export condition, `publishConfig`, tsdown and tsconfig layering.
  2. The framework's exports are `.` (config types), `./preset` (Storybook host contract) and `./package.json`. The renderer's exports are `.` and `./preview` (the preview-annotations entry Storybook loads). Each subpath has a named consumer (pack: package-surface, subpaths-serve-consumers.md).
  3. Peers follow KTD2. `effect` is a dependency per KTD4.
  4. Both `oxlint.config.ts` files extend `@systemfsoftware/oxlint-config-frontend` with no rule disabled (R9).
- **Patterns to follow:** `packages/gherkin/storybook-gherkin/package.json`, `tsdown.config.ts`, `oxlint.config.ts`.
- **Test expectation:** none -- scaffolding; U2 through U8 exercise it.
- **Verification:** both packages build, typecheck and lint clean from a fresh install, and `attw` passes on their packed output.

### U2. Renderer: wire contract, story types, canvas rendering and portable stories

- **Goal:** The renderer package turns an Astro story into a decoded render outcome and a live canvas, and offers the portable-stories API.
- **Requirements:** R1, R4, R5; KTD4, KTD5, KTD6, KTD7.
- **Dependencies:** U1.
- **Files:**
  - `packages/storybook-astro/renderer/src/index.ts`
  - `packages/storybook-astro/renderer/src/contract.schema.ts`
  - `packages/storybook-astro/renderer/src/render.ts`
  - `packages/storybook-astro/renderer/src/preview.ts`
  - `packages/storybook-astro/renderer/test-types/args.tst.ts`
- **Approach:**
  1. Define the `AstroRenderer` Storybook renderer type: its component is the client handle and its args follow KTD5. Export `Meta`, `StoryObj` and `Preview` types bound to it.
  2. `renderToCanvas` encodes the request, obtains an outcome from the active source (the dev endpoint, or the static lookup from U8), decodes it, then either inserts and runs it per KTD6 or shows and throws per KTD7.
  3. Export `setProjectAnnotations`, `composeStory` and `composeStories` bound to the renderer's preview annotations, the same API `@storybook/react` offers (R5).
  4. `renderToCanvas` calls `showMain` only after the awaited script loads (KTD6). The preview entry registers the hot-reload listener once at module scope (KTD10).
  5. Add one tstyche assertion per state KTD5 closes, importing types by the package's published name. The package's `typecheck` script runs tstyche.
- **Patterns to follow:** `storybook/preview-api` (`composeStories`, `setProjectAnnotations`, `simulatePageLoad`) as `@storybook/react` and Storybook's HTML renderer use them. Effect Schema tagged unions as in `packages/gherkin/storybook-gherkin/src/Errors.schema.ts`.
- **Test scenarios:** the renderer's behaviour is proven through the framework's stories in U3 through U6, the only seam with a real server and browser. The tstyche file catches the args type re-widening. It cannot catch runtime behaviour.
  - Type: a `StoryObj` whose args include `onClick: () => {}` fails to compile.
  - Type: a `StoryObj` whose args include `publishedAt: new Date()` fails to compile.
  - Type: a `StoryObj` whose args include `slots: { default: 123 }` fails to compile.
- **Verification:** the renderer builds, its tstyche assertions pass under `typecheck`, and nothing it imports resolves to `astro`, `vite` or a `node:` module.

### U3. Framework: preset, Astro Vite integration and the dev render endpoint

- **Goal:** `storybook dev` and Vitest browser mode render an `.astro` story server-side and hydrate its island.
- **Requirements:** R1, R2, R5; AE1; KTD3, KTD11, KTD12.
- **Dependencies:** U2.
- **Files:**
  - `packages/storybook-astro/framework/src/index.ts`
  - `packages/storybook-astro/framework/src/preset.ts`
  - `packages/storybook-astro/framework/src/vite-plugin.ts`
  - `packages/storybook-astro/framework/src/render.ts`
  - `packages/storybook-astro/framework/astro.config.ts`
  - `packages/storybook-astro/framework/.storybook/main.ts`
  - `packages/storybook-astro/framework/.storybook/preview.ts`
  - `packages/storybook-astro/framework/vitest.config.ts`
  - `packages/storybook-astro/framework/test/browser/fixtures/` (invented section and island)
  - `packages/storybook-astro/framework/test/browser/rendering-a-section.stories.ts`
- **Approach:**
  1. The preset sets `core.builder` to `@storybook/builder-vite` and the renderer, adds the renderer's `./preview` to `previewAnnotations`, and in `viteFinal` merges the filtered Astro config and adds the framework plugin (KTD3).
  2. The plugin implements the environment-guarded client handle and the render endpoint. `render.ts` owns container creation, one render and the module-graph asset walk (KTD12), so U8 reuses it.
  3. `vitest.config.ts` mirrors storybook-gherkin's `storybook` and node projects, and the package's `test` script runs both (KTD11).
  4. `.storybook/main.ts` and every story import the two packages by their published names, resolved to source through the `@systemfsoftware/source` condition as storybook-gherkin does.
- **Execution note:** prove AE1 end to end first, once under `storybook dev` and once under the Vitest storybook project, before writing U4 through U8. A failure here triggers the Goal Capsule's stop condition.
- **Patterns to follow:** `packages/gherkin/storybook-gherkin/vitest.config.ts` and `.storybook/main.ts`. Astro's documented Container API and `getViteConfig`.
- **Test scenarios:** stories catch what a person sees in the canvas, under the real dev server. They miss the static build, which U8 covers.
  - Covers AE1. A section wrapping a `client:visible` island renders its server HTML. In a viewport pinned below the island's offset, the island's button does not respond. After the play scrolls it into view, clicking the button changes its text (pack: ui-testing, layout-claims-pin-the-viewport.md, queries-are-accessible.md).
  - A section given props `{ title: 'Spring catalogue' }` shows that heading, found by role.
  - A section given `slots: { default: '<p>Free returns</p>' }` shows that paragraph inside the section's landmark.
  - Two sections differing only in an island's props hydrate independently in two stories of one file.
- **Verification:** the story file passes under the package's `test` script, and the same stories render in `storybook dev`.

### U4. Directives, scripts and styles as on the built site

- **Goal:** Every React client directive, component script and scoped style behaves in the canvas as on a built page.
- **Requirements:** R2, R3; KTD6, KTD12.
- **Dependencies:** U3.
- **Files:**
  - `packages/storybook-astro/framework/src/vite-plugin.ts`
  - `packages/storybook-astro/framework/src/render.ts`
  - `packages/storybook-astro/framework/test/browser/fixtures/` (one island per directive, a section with a script and scoped style)
  - `packages/storybook-astro/framework/test/browser/hydrating-islands.stories.ts`
  - `packages/storybook-astro/framework/test/browser/running-section-scripts.stories.ts`
- **Approach:** the server reports each render's style and script assets (KTD12) and applies the per-render script query (KTD6). The renderer swaps the previous render's styles for the new ones before running scripts, so a script that measures layout sees styled content.
- **Patterns to follow:** U3's story file.
- **Test scenarios:** stories catch directive timing and script and style effects in a real browser. They do not catch differences against a production build of the same site; the consuming site's page tests own that.
  - A `client:load` island responds to a click right after render.
  - A `client:idle` island responds once the browser reports idle.
  - A `client:media="(max-width: 600px)"` island stays inert at a pinned 1024 px viewport and responds at a pinned 375 px viewport.
  - A `client:only="react"` island has no server HTML and appears after hydration.
  - A section's `<script>` adds text to the section on load, and that text is visible.
  - A section's scoped style gives its heading a colour that a second, unstyled section of the same markup does not get.
  - Two stories in one file that render the same section each run its script once: the added text appears exactly once in each.
  - A story rendering the unstyled section after a story rendering the styled one shows the heading without the scoped colour.
- **Verification:** both story files pass under the package's `test` script.

### U5. Render failures fail the story

- **Goal:** A component that throws fails its story with the thrown error and leaves no partial HTML.
- **Requirements:** R4; AE3; KTD7.
- **Dependencies:** U3.
- **Files:**
  - `packages/storybook-astro/framework/src/vite-plugin.ts`
  - `packages/storybook-astro/framework/test/browser/fixtures/throws-while-rendering.astro`
  - `packages/storybook-astro/framework/test/browser/fixtures/throws-while-rendering.fixture.ts` (a story module outside the `stories` glob)
  - `packages/storybook-astro/framework/test/browser/reporting-render-failures.stories.ts`
- **Approach:** the failing story lives outside the indexed glob. A passing story composes it with the renderer's `composeStory`, runs it, and asserts on the rejection and on the canvas, so the suite stays green while it proves the failure.
- **Test scenarios:** this seam catches the error contract a story author sees. It misses Storybook UI rendering of the error panel beyond the canvas.
  - Covers AE3. Running the composed throwing story rejects with an error whose message contains the fixture's thrown text ("inventory count is negative").
  - After that rejection the canvas shows the error text and contains no element from the fixture's markup.
  - A story whose args include a value that cannot encode as JSON at runtime rejects with a message naming that arg.
- **Verification:** the story file passes under the package's `test` script.

### U6. Testing integration: portable stories, Gherkin and motion

- **Goal:** Astro stories work with portable stories, unchanged storybook-gherkin play functions, and animation sampling.
- **Requirements:** R5, R6, R7; AE2, AE4; KTD9.
- **Dependencies:** U4.
- **Files:**
  - `packages/storybook-astro/framework/package.json` (devDependency on `@systemfsoftware/storybook-gherkin` from the workspace)
  - `packages/storybook-astro/framework/test/browser/fixtures/` (a chart section whose page script animates bars on scroll entry under `prefers-reduced-motion: no-preference`, and a React twin of a section with a sign-up form)
  - `packages/storybook-astro/framework/test/browser/sampling-section-motion.stories.ts`
  - `packages/storybook-astro/framework/test/browser/signing-up-for-the-newsletter.stories.ts`
- **Approach:**
  1. AE2's play scrolls the chart section into view, waits for its animations to exist in the story's canvas (KTD9), pauses them, sets each to half its duration, and reads each bar's computed height.
  2. AE4's journey is written once as storybook-gherkin steps and played against a React story and an Astro story of the same section from one step set (pack: ui-testing, journeys-are-embedded-gherkin.md).
- **Patterns to follow:** `packages/gherkin/storybook-gherkin/test/browser/spec.stories.ts`.
- **Test scenarios:** stories catch animation control and Gherkin interoperability in the canvas. They do not judge whether a site's motion is well designed.
  - Covers AE2. With animations paused at 50%, each bar's computed height is half its target height within one pixel, the target being the fixture's declared value.
  - Before the chart section enters the viewport, the canvas holds no running animation for it.
  - Covers AE4. The scenario "A visitor who signs up is told to check their inbox" passes against both the React story and the Astro story with identical step text and step definitions.
- **Verification:** both story files pass under the package's `test` script, and the AE2 story's reading of computed style is named in the pull request as the behaviour R7 requires.

### U7. Hot reload in `storybook dev`

- **Goal:** Editing an `.astro` component or its island re-renders the open story.
- **Requirements:** R8; KTD10.
- **Dependencies:** U3.
- **Files:**
  - `packages/storybook-astro/framework/src/vite-plugin.ts`
  - `packages/storybook-astro/renderer/src/preview.ts`
- **Approach:** add the SSR hot-update hook and its single custom event to the plugin (KTD10). The renderer's preview entry handles the event.
- **Execution note:** hot reload depends on file watching in a live dev server, which no story can drive. Prove it by hand in `storybook dev` and record the observation in the pull request description (pack: check-hygiene, ci-never-grades-the-repository-itself.md).
- **Test expectation:** none -- dev-server file watching is outside every test seam this repository runs. The pull request records the manual check.
- **Verification:** with a story open in `storybook dev`, editing the section's heading text, then its island's button label, then its scoped style each shows the change without a manual reload.

### U8. Static build prerender

- **Goal:** A static `storybook build` shows every Astro story with its declared args.
- **Requirements:** R1; KTD8.
- **Dependencies:** U2, U3.
- **Files:**
  - `packages/storybook-astro/framework/src/vite-plugin.ts`
  - `packages/storybook-astro/framework/src/render.ts`
  - `packages/storybook-astro/renderer/src/render.ts`
  - `packages/storybook-astro/framework/tests/static-build.integration.test.ts`
- **Approach:**
  1. At build start the plugin prerenders through a private SSR server and emits every referenced module as a client chunk or asset (KTD8 step 1).
  2. At bundle generation it rewrites outcome URLs to emitted file names and writes the outcomes file (KTD8 step 2).
  3. The renderer fetches and decodes that file once in a production build and looks requests up (KTD8 step 3).
- **Patterns to follow:** the conformance and integration projects in `packages/gherkin/storybook-gherkin/vitest.config.ts`.
- **Test scenarios:** the integration test runs a real Vite build of the fixture story set into a temporary output directory, the lightest seam that executes the build hook (pack: testing, integration-io-runs-in-the-lightest-scoped-engine.md). It misses the browser half of the static path, which shares U2's code with dev.
  - The outcomes for AE1's story hold the section's server HTML with an unhydrated island for the `client:visible` directive, and every island, script and style URL in that outcome, including each `astro-island`'s `component-url` and `renderer-url`, names a file present in the output directory. Every style URL names a `.css` file.
  - No outcome contains the build machine's absolute path to the fixture directory.
  - A story declaring props `{ title: 'Spring catalogue' }` has an outcome whose HTML contains that heading text.
  - The throwing fixture, when included in the build's story set, yields a `RenderFailed` outcome carrying its thrown message, and the build itself still completes.
  - A story file that touches `document` at module scope fails the build with an error naming that file.
- **Verification:** the integration test passes, and a manual `storybook build` of the fixture set served over local HTTP shows AE1's section and hydrates its island on scroll. The missing-key `RenderFailed` (args edited through Controls) is checked in the same manual session, since only a browser drives that lookup.

---

## Verification Contract

| Gate                                                  | Command                                                                                                        | Proves               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------- |
| Format                                                | `pnpm format:check`                                                                                            | START-1              |
| Typecheck, including the renderer's tstyche assertion | `pnpm typecheck --filter @systemfsoftware/storybook-astro --filter @systemfsoftware/storybook-astro-renderer`  | START-2, KTD5        |
| Lint with the frontend preset                         | `pnpm lint --filter @systemfsoftware/storybook-astro --filter @systemfsoftware/storybook-astro-renderer`       | R9                   |
| Stories and static-build test                         | `pnpm --filter @systemfsoftware/storybook-astro test`                                                          | R1 to R7, AE1 to AE4 |
| Packaging                                             | `pnpm --filter @systemfsoftware/storybook-astro --filter @systemfsoftware/storybook-astro-renderer build attw` | R11 packaging        |
| Full gate                                             | CI on the pushed head: `turbo run format:check lint typecheck test` on merge-queue drafts and main (START-4)   | START-4              |
| Hot reload                                            | manual `storybook dev` check, recorded in the pull request                                                     | R8                   |

Run the story command under `timeout -k 10` with a bound above its usual run time. Never run the full gate, the whole workspace's tests or e2e on a shared host.

---

## Definition of Done

- Every unit's Verification holds, and every gate in the Verification Contract is green on the pull request's head in CI.
- AE1 through AE4 each map to a passing story or test named in the pull request.
- No file disables a lint rule, and no `// oxlint-disable` or `@ts-expect-error` appears in either package (R9).
- The pull request states that the code was written from Astro and Storybook public APIs and documentation only, with no upstream `storybook-astro` source or #76 diff consulted (R10).
- A changeset carries a minor intent for both new packages, and the release pull request versions them (R11). The first npm publish follows the gate under Outstanding Questions.
- No dead-end code, experimental branches or unused exports from abandoned approaches remain in the diff.

---

## Risks

| Risk                                                                                         | Effect                                            | Mitigation                                                                                                                                                                |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Astro's Vite plugins register dev middleware that takes over Storybook's routes              | The canvas never loads                            | U3 proves it first; the stop condition returns to planning                                                                                                                |
| Vitest browser mode's server does not expose a runnable SSR environment                      | R5 fails                                          | Same U3 proof; stop condition                                                                                                                                             |
| The SSR module graph does not list a component's script or style modules                     | R3 fails                                          | U3's assumption check against real output before U4                                                                                                                       |
| `simulatePageLoad` and the per-render query diverge from built-page script order             | A section script runs before its island or styles | U4's script and once-per-render stories                                                                                                                                   |
| A page script's listeners from an earlier story stay attached after the canvas swaps stories | A later story sees stray handlers                 | Accepted: the per-render query makes each story's own script run; consumers that need isolation run one story per canvas, which Vitest browser mode already does per file |
| AE2 reads computed style, which the ui-testing pack keeps out of journeys                    | A review flags it                                 | AE2 is a plain story, not a journey; its element is found by role, and the reading is the behaviour R7 names                                                              |
| Astro 7.x or Storybook 10.x minor releases change Container or preview APIs                  | Render breaks on upgrade                          | Peer floors per KTD2; Dependabot bumps run the story set                                                                                                                  |

---

## Sources

- `astro@7.4.13` package: `astro/container` declares `experimental_AstroContainer` with `create`, `addServerRenderer`, `addClientRenderer`, `renderToString`, and a `resolve` option. `astro/config` exports `getViteConfig`, which returns a Vite config function, not a config object. Its `vite` dependency is `^8.3.8`; 7.4.8 declares `^8.3.6`.
- `@astrojs/react@7.1.9` package: exports `./server.js`, whose default export is the server renderer `addServerRenderer` takes, and `./client.js`.
- `storybook@10.6.2` installed: `storybook/preview-api` exports `composeStories`, `composeStory`, `setProjectAnnotations` and `simulatePageLoad`. `@storybook/addon-vitest@10.6.2` peers accept Vitest 3 to 5. `@storybook/builder-vite@10.6.2` peers accept Vite 5 to 8.
- npm dist-tags on 2026-11-28: `storybook` latest 10.6.9, next 11.0.0-rc.1.
- `.github/workflows/ci.yml`: the full run is `turbo run format:check lint typecheck test`.
- `packages/gherkin/storybook-gherkin`: package, Storybook and Vitest configuration patterns this plan mirrors.
