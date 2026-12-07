---
title: storybook-gherkin v7 on Storybook 11 and CSF4, with journey rules in the types - Plan
type: feat
topic: storybook-gherkin-v7
date: 2026-12-06
artifact_contract: ce-unified-plan/v1
product_contract_source: consumer requirements (settled before planning)
execution: code
---

# storybook-gherkin v7 on Storybook 11 and CSF4, with journey rules in the types - Plan

## Goal Capsule

- **Objective:** `@systemfsoftware/storybook-gherkin` 7.0.0 is on npm as `latest`. Its scenarios are CSF4 stories (`preview.meta` / `meta.story`) that Storybook 11's indexer finds and runs. The structural rules of a journey are compile errors, and a step can reach only the canvas, the person's actions and registered fixture controls.
- **Means:** six PR groups. PR1 moves the workspace to Storybook 11 and pins, as a committed conformance test, the story shape Storybook 11's indexer accepts. PR2 to PR5 build v7 on that shape. PR6 releases it through the repository's changeset release.
- **Authority order:** the Requirements below win on behaviour; Key Technical Decisions win on mechanism within them; a unit overrides neither.
- **Stop condition:** if PR1 shows that Storybook 11.0.2's indexer accepts neither candidate shape (KTD1), stop with the failing conformance test as the reproduction. Every later group depends on that shape.
- **Who finishes:** each group is one pull request through this repository's merge queue. PR6 ends when `npm view @systemfsoftware/storybook-gherkin version` prints `7.0.0` and `dist-tags.latest` is `7.0.0`.
- **Open blockers:** none.

---

## Product Contract

### Summary

v6 emits CSF3 story objects for Storybook 10. Consumers moving to Storybook 11 write CSF4, where every story export must be a factory call on the file's meta, so a v6 scenario export in a CSF4 file is silently not indexed (KTD1 evidence). v7 emits CSF4 stories, drops CSF3, and moves the journey rules that today live in review and docs into the type system. v6 stays published for CSF3 consumers.

### Problem Frame

- `Feature.scenario` returns a plain `{ name, play }` object (`src/Feature.ts:20`). In a file whose meta is a `preview.meta(...)` factory, Storybook's `CsfFile` skips any export that is not a `<identifier>.story(...)` or `<identifier>.extend(...)` call: it returns without an error (`csf-tools` `CsfFile`, `self._metaIsFactory && !storyIsFactory` branch, read in storybook 10.6.1). A v6 journey in a CSF4 file therefore yields zero stories and passes.
- `StepContext` hands every step the whole play context: `args`, `globals`, `parameters`, `loaded`, `canvasElement`, `reporting` and `context` (`src/Steps.ts:119-142`). A step can read loader output and write a stand-in's state through it, so a story can prove a state the real system never reaches.
- A `Given` takes the same handler as any step, so it can render, click or assert. Nothing stops two `When` steps, and a `Then` whose handler asserts nothing still passes (`assertHasThen` checks only that a `Then` exists, `src/Feature.ts:246`).
- The peers are `storybook >=10.0.0` and `vitest` from `catalog:`, which publishes the exact `5.0.5` pin.

### Requirements

- **V1. CSF4 emission.** A scenario, outline row and rule scenario each become a CSF4 story created by the consumer's `preview.meta(...)` meta. The exported value is what `meta.story` returns, so `.extend()`, `.input.args` and `.composed` work on it. CSF3 emission is removed.
- **V2. Reuse of component stories.** A journey's meta or story may take its args from a component story's `.input.args`, and a journey file may import a component story module for that. The library adds no rule against it.
- **V3. A second `When` is a type error.** A scenario's step sequence is zero or more `Given`, at most one `When`, then one or more `Then`. `And` and `But` take the keyword before them, so `And` after a `When` is a second `When`.
- **V4. A `Given` accepts only a registered fixture control.** A `Given` step is built from a control value the library brands; it never takes a handler with a step context, and it carries no data beyond its captures.
- **V5. A `Then` must assert.** A `Then` handler returns an assertion witness that only the library's assertion helpers produce. A `Then` that asserts nothing does not compile.
- **V6. Titles.** A scenario title that starts with `Should`, or has the DAMP or single-word shapes v6 already rejects, does not compile.
- **V7. The state channel is unreachable.** A step's context exposes the canvas (accessible queries), `screen`, the person's actions (`userEvent`) and, in a `Then`, the witness-returning `expect`. It exposes no loader output, args, parameters, globals, canvas element or raw play context.
- **V8. Manifest tag.** A feature's stories carry `!manifest` unless the feature opts in explicitly. Leaving the manifest never removes a story from test runs.
- **V9. Peers.** `storybook` `^11.0.2`, `vitest` `^5.0.0` (a range, not a pin), `effect` unchanged.
- **V10. Clean release.** The published tarball and its changelog name no private product, path, host or person.

### Acceptance Examples

- A CSF4 file with `export const Greets = meta.story(f.scenario('the greeting names the person', …))` is indexed as one story whose ID is `<title>--greets`, and its play runs the steps.
- `f.scenario('two actions', given, When\`a\`(…), When\`b\`(…), then)`fails`pnpm typecheck`with a message naming the second`When`.
- `Then\`the page loads\`(() => {})`fails`pnpm typecheck`;`Then\`…\`((ctx) => ctx.expect(ctx.canvas.getByRole('status')).toBeVisible())` compiles.
- A step handler that reads `ctx.loaded` fails `pnpm typecheck`.
- A feature whose meta has no `!manifest` and no explicit opt-in throws `ManifestTagMissing` when its story file loads.

### Scope Boundaries

- App vocabulary rules (a title naming a component or a visual state) belong to the consuming app's own types or lint.
- Lint bans on `vi.mock`, MSW handlers or atom writes in a consumer's stories belong to the consumer.
- No v6 maintenance line; 6.0.1 stays installable.

---

## Planning Contract

### Key Technical Decisions

- **KTD1. The story shape is decided by a committed conformance test on Storybook 11.0.2 (PR1).** Two candidates:
  - **A (preferred):** the consumer writes `export const X = meta.story(f.scenario(…))`. `f.scenario` returns a story input (`{ name, beforeEach, play }`); the indexer sees the literal `meta.story` call. `tags` and other statically read annotations go in an object literal: `meta.story({ ...f.scenario(…), tags: ['smoke'] })` (the v6 SG10 rule carries over).
  - **B:** `f.story(…)` calls `meta.story` inside and returns the real story; the indexer accepts any `<identifier>.story(…)` call syntactically, but its first argument is not an object literal, so the static name and tags differ from the runtime ones.

  The test parses fixture files with `storybook/internal/csf-tools` `loadCsf(...).parse()` and asserts the indexed export names, IDs and tags for each shape, including outline rows (`meta.story(Outline['row'])`). A wins if it indexes every export with the export-name ID; B is taken only if A fails. Story IDs derive from title and export name (`toId(title, storyNameFromExport(key))`), so either shape keeps v6 story IDs for the same exports.
- **KTD2. Steps carry their keyword in the type.** `Step<K extends 'Given' | 'When' | 'Then', TArgs>`; `Given`, `When`, `Then` constructors fix `K`, and `And`/`But`/`Star` produce a `Continuation` step. `scenario`'s rest parameter is checked by a recursive tuple type `ValidSequence<Steps>` that flattens step groups and resolves continuations; an invalid sequence maps the offending element to a branded error type whose name states the rule (`SecondWhen`, `GivenAfterWhen`, `NoThen`). The runtime keeps `validateScenarioSteps` as the check for untyped callers.
- **KTD3. `Given` is a control, realized before render.** `control(name, apply: (caps) => void | Promise<void>)` returns a branded `Control<Caps>`. ``Given`…`(control)`` accepts only that brand. The library runs a scenario's background and `Given` controls in the story's `beforeEach`, so the state exists before the first render; `When` and `Then` run in `play`. A control receives its captures and nothing else, so the stand-in it drives is the consumer's own module, reached by import in the consumer's code, never through the step context.
- **KTD4. The witness is a unique-symbol brand minted per step.** In a `Then`, `ctx.expect(actual)` returns an assertion whose matchers return `Promise<Witness>` (a mapped type over the installed `Assertion`, `.not` and `.resolves` included), and `ctx.eventually(fn)` wraps `waitFor` and passes the witness through. A `Then` handler's return type is `Witness | readonly [Witness, ...Witness[]]` (or a promise of either). At runtime each `Then` gets a fresh nonce; a returned witness carrying another nonce (a cast or a reused value) fails the step, so a cast does not launder an empty `Then`.
- **KTD5. `StepContext` is split by keyword.** `WhenContext` = `{ canvas, screen, userEvent, abortSignal }`; `ThenContext` adds the witness `expect` and `eventually`. No step gets `args`, `globals`, `parameters`, `loaded`, `canvasElement`, `reporting` or `context`. Data a step needs comes from its captures. A step builder cannot see the keyword before it, so until U7's typed step sequence lands (PR4), an `And`, `But` or `*` gets `ThenContext` wherever it sits; U7 narrows a continuation of a `When` to `WhenContext`.
- **KTD6. `From` is deleted.** It runs another story's whole play as steps, an unasserted block in any position. Reuse goes through V2 (`.input.args`) and shared step values.
- **KTD7. Manifest tag check at feature construction.** `feature(meta, options)` reads `meta.input.tags`; it throws `ManifestTagMissing` unless the tags hold `!manifest` or `options.manifest === true` (then the consumer adds the `manifest` tag literally). Tags must be literal in the consumer's `preview.meta({...})` call, because the indexer reads them statically; a type-level check is not reliable because `preview.meta` widens `tags` to `string[]`.
- **KTD8. Peers are literal ranges.** `peerDependencies` stops using `catalog:` for `vitest` and `storybook`, since the catalog holds the exact versions the workspace tests with.

### Sequencing

PR1 → PR2 → PR3 → PR4 → PR5 → PR6, each on its predecessor's branch: all touch `src/Feature.ts`, `src/Steps.ts` or the API report.

---

## Implementation Units

### PR1: Storybook 11 workspace and the CSF4 indexer contract

Waits on: nothing

### U1. Catalog to Storybook 11.0.2

- **Goal:** the workspace builds, lints and tests on `storybook`, `@storybook/react-vite` and `@storybook/addon-vitest` 11.0.2.
- **Files:** `pnpm-workspace.yaml` (catalog), `pnpm-lock.yaml`, `packages/gherkin/storybook-gherkin/.storybook/main.ts`, `.storybook/preview.ts`, `packages/oxlint-presets/oxlint-config-frontend/package.json` if its storybook range excludes 11.
- **Approach:** bump the three catalog entries; run the Storybook 11 automigrations that apply to this package's `.storybook` (no story file changes yet); keep `definePreview`.
- **Verification:** `turbo run lint typecheck test --filter=@systemfsoftware/storybook-gherkin...`; `pnpm --filter @systemfsoftware/storybook-gherkin test:browser` passes the existing v6 stories (CSF3 still runs on 11).
- **Changeset:** `none` for the gherkin package (devDependency only); `patch` for `oxlint-config-frontend` only if its manifest changes.

### U2. The indexer conformance test (KTD1)

- **Goal:** a test that fails if Storybook stops indexing the shape v7 depends on.
- **Files:** `tests/csf4-index.conformance.test.ts`, fixtures under `tests/__fixtures__/csf4-index/`.
- **Approach:** fixture story files for shape A and shape B, each with one scenario, one outline row and one story with literal tags; parse with `loadCsf` and `CsfFile.parse()`; assert export names, IDs, names and tags of the index entries. A fixture with a bare `export const X = f.scenario(…)` under a factory meta records the silent skip (expected: not indexed).
- **Verification:** the test passes on 11.0.2 and records which shape wins; write the result into the PR body. If neither shape indexes, stop (Goal Capsule).

### PR2: CSF4 emission

Waits on: PR1 (start after merge)

### U3. Scenarios and outlines as CSF4 story inputs

- **Goal:** V1, V2, KTD1, KTD6.
- **Files:** `src/Feature.ts`, `src/index.ts`, `test/browser/spec.stories.ts` (rewritten to `preview.meta` / `meta.story`), `etc/storybook-gherkin.api.md`.
- **Approach:** `feature(meta, options)` takes the CSF4 meta (`preview.meta(...)` result). `scenario` and outline rows return the winning shape from U2. Delete `From` and `StorySpec`; export the new input type. Add a browser story that reuses a component story's `.input.args` and one that calls `.extend()` on a scenario story.
- **Test scenarios:** the U2 conformance test now imports the real library instead of a hand-written fixture shape; `test:browser` runs every exported story, including the `.extend()` one; a jsdom test composes a scenario story with `composeStory` and asserts its steps run in order.
- **Verification:** `turbo run lint typecheck test` for the package; `test:browser`; `pnpm api:check` with the updated report.

### U4. Peers (V9, KTD8)

- **Files:** `package.json`.
- **Approach:** `storybook: ^11.0.2`, `vitest: ^5.0.0` (still optional), `effect` unchanged.
- **Verification:** `pnpm attw` passes; `npm pack --dry-run` shows the literal ranges in the packed manifest.

### PR3: The step context and fixture controls

Waits on: PR2 (start after merge)

### U5. Keyword-split contexts (V7, KTD5)

- **Files:** `src/Steps.ts`, `src/Feature.ts` (`buildStepContext`), `etc/storybook-gherkin.api.md`.
- **Approach:** replace `StepContext` with `WhenContext` and `ThenContext`; `buildStepContext` copies only their fields from the play context. `PlayContext` stays internal.
- **Test scenarios:** tstyche refusals in `test-types/steps.tst.ts` (`pnpm test:types`): `ThenContext` and `WhenContext` lack `loaded`, `args`, `parameters`, `canvasElement` and `context`.

### U6. `control` and control-only `Given` (V4, KTD3)

- **Files:** `src/Control.ts` (new), `src/Steps.ts`, `src/Feature.ts` (background and `beforeEach` assembly), `src/Errors.schema.ts`, `test/browser/spec.stories.ts`.
- **Approach:** `control(name, apply)` brands a value; `` Given`…` `` overloads accept only `Control<CapsOf<Holes>>`. The story input's `beforeEach` runs background controls, then the scenario's `Given` controls with their decoded captures; `BackgroundNotGiven` stays.
- **Test scenarios:** tstyche refusals in `test-types/steps.tst.ts`: a `Given` given a handler, and a `Given` given a control whose captures do not match its holes, both fail typecheck. A browser story proves a control runs before the first render (the rendered component reads state the control set, with no `When`).

### PR4: Sequence and witness rules

Waits on: PR3 (start after merge)

### U7. One `When` (V3, KTD2)

- **Files:** `src/Steps.ts`, `src/Feature.ts`, deny file `test/browser/sequence.deny.ts`.
- **Approach:** keyword-typed steps and `ValidSequence`, applied to `scenario`, `scenarioOutline`, `rule(...).scenario` and step groups.
- **Test scenarios:** deny cases for two `When`, `And` after `When`, `Given` after `When`, no `Then`; allow cases for `Given`-only preconditions with `Then`, and `When` then `Then` then `And`.

### U8. The assertion witness (V5, KTD4)

- **Files:** `src/Witness.ts` (new), `src/Steps.ts`, `src/Feature.ts` (`runStep` nonce check), `src/Errors.schema.ts` (`ForeignWitness`), `test/browser/spec.stories.ts`.
- **Approach:** the mapped assertion type over the installed `Assertion`; `eventually`; the per-step nonce. Keep SG7: a matcher's rejection propagates as a defect, unwrapped.
- **Test scenarios:** deny file `then.deny.ts` (empty handler, handler returning `void`, handler returning `undefined as unknown`); a jsdom test where a `Then` returns a witness minted in another step fails with `ForeignWitness`; a browser story whose assertion fails still shows the matcher diff in the step's error (`error.name === 'AssertionError'`).

### U9. Titles (V6)

- **Files:** `src/Feature.ts`, `test/browser/scenario-title.deny.ts`.
- **Approach:** keep v6's `ScenarioTitle` rule; extend the deny file to outline and rule scenarios.

### PR5: Manifest tag, docs and the major changeset

Waits on: PR4 (start after merge)

### U10. `!manifest` by default (V8, KTD7)

- **Files:** `src/Feature.ts`, `src/Errors.schema.ts` (`ManifestTagMissing`), `test/browser/spec.stories.ts` (its meta gains `tags: ['!manifest']`), a jsdom test for the throw and the opt-in.
- **Verification:** U2's conformance test asserts the index entries carry `!manifest` from the meta, and that a `!manifest` story is still collected by the vitest plugin (`test:browser` count unchanged).

### U11. README, AGENTS.md and the changeset (V10)

- **Files:** `README.md` (CSF4 usage, controls, witness, migration from v6), `AGENTS.md` (SG3 and SG10 rewritten for `meta.story`; SG9 peers `^11.0.2`; new rows for KTD3, KTD4, KTD5), `.changeset/<name>.md` via `pnpm change --bump major --summary "…" @systemfsoftware/storybook-gherkin`.
- **Verification:** the changeset gate in `check.yml` passes; the summary and README contain no private names (V10 review against `npm pack --dry-run` output).

### PR6: Release 7.0.0 as latest

Waits on: PR5 (start after merge)

### U12. Merge the release PR and confirm npm

- **Goal:** 7.0.0 published through trusted publishing and tagged `latest`.
- **Approach:** after PR5 merges, `release.yml` opens or updates `chore(release): version packages` on `changeset-release/main`. Confirm its diff bumps only the intended packages (storybook-gherkin to 7.0.0), that `check.yml` on it is green, and merge it through the queue. The workflow tags `@systemfsoftware/storybook-gherkin@v7.0.0`, publishes and cuts the GitHub Release.
- **Verification:** `npm view @systemfsoftware/storybook-gherkin version` prints `7.0.0`; `npm view @systemfsoftware/storybook-gherkin dist-tags --json` shows `latest: 7.0.0`; `npm view @systemfsoftware/storybook-gherkin@7.0.0 peerDependencies --json` shows `^11.0.2` and `^5.0.0`.

---

## Verification Contract

| Requirement        | Proof                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| V1, V2             | U2 conformance test on the real library; `test:browser` runs every story, `.extend()` and `.input.args` reuse included |
| V3, V5, V6, V7, V4 | `@ts-expect-error` deny files under `pnpm typecheck` (a deny that starts compiling fails typecheck)                    |
| V5 runtime         | jsdom `ForeignWitness` test                                                                                            |
| V8                 | jsdom throw/opt-in test; index tags in U2                                                                              |
| V9                 | `pnpm attw`; packed manifest                                                                                           |
| V10                | review of `npm pack --dry-run` and the changeset text                                                                  |
| Release            | the three `npm view` reads in U12                                                                                      |

## Risks

- **Storybook 11.0.2's indexer differs from 10.6.1** in factory detection. U2 runs first and the plan stops if neither shape indexes.
- **The mapped witness type follows the installed `Assertion` type.** A Vitest minor that adds matchers is covered by the mapping; one that changes `Assertion`'s shape breaks typecheck loudly, not silently.
- **Consumers lose `From` and the full context.** This is the point of the major; the README's migration section names each replacement.

## Sources

- `packages/gherkin/storybook-gherkin/src/Feature.ts`, `src/Steps.ts`, `AGENTS.md` (SG3, SG7, SG9, SG10) on `main`.
- Storybook `csf-tools` `CsfFile` factory detection (`isCsfFactoryCall`, `_metaIsFactory`), read in storybook 10.6.1; re-read on 11.0.2 in U2.
- Storybook docs: CSF Next (`preview.meta`, `meta.story`, `.input.args`, `.extend()`), `docs/writing-stories/csf/upgrade.mdx`, `docs/writing-stories/stories-for-multiple-components`.
- `.changeset/README.md` and `release.jsonc` for the release path.
