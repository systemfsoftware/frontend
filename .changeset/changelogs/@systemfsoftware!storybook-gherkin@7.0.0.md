# @systemfsoftware/storybook-gherkin@7.0.0

Build tooling only: the build task runner moves to turbo 2.11.13 (a devDependency; no runtime or API change).

A feature's stories leave the component manifest: its meta carries the literal '!manifest' tag. A meta without that tag, and without `manifest: true` plus the literal 'manifest' tag, throws ManifestTagMissing at construction.

Build-time Node.js type definitions move to `@types/node` 26 (a devDependency; no runtime or API change).

Steps see only what they need, preconditions are controls, and a journey's shape is a compile error.

- **Breaking:** `StepContext` and `PlayContext` are no longer exported. A `When` step receives a `WhenContext` (`canvas`, `screen`, `userEvent`, `abortSignal`); a `Then` step receives a `ThenContext`, which adds `expect` and `eventually`. Neither exposes `loaded`, `args`, `parameters`, `canvasElement` or the raw story context.
- **Breaking:** `Given` takes only a control made with `control(name, apply)`, never a step handler. Background and scenario `Given` controls run in `beforeEach`, before the first render, in background-then-scenario order.
- **Breaking:** a `Then` and every `And`, `But` or `*` handler must return an assertion witness — the value `ctx.expect(actual).<matcher>(…)` or `ctx.eventually(fn)` resolves to, or a non-empty tuple of witnesses. A handler that returns `void`, `undefined` or an empty value does not compile, and a witness minted for another step fails the step at run time with `ForeignWitness`.
- **Breaking:** the step sequence is refused at compile time, and the refusal is a branded `SequenceViolation` type: a second `When` (an `And`, `But` or `*` after a `When` counts as that second `When`), a `When` after a `Then`, a `Given` after a `When` or `Then`, a continuation with no keyword before it, and a sequence with no `Then` at all. The runtime applies the same rules and throws the matching tagged error; the compile error and the runtime error now agree on every case.
- **Breaking:** a continuation that follows a `Given` is refused at compile time with `GivenContinuation`, and at run time with the same error. A continuation carries a step handler that would run before the first render; write each precondition as its own `Given`.
- **Breaking:** an opaque step array is accepted only where every element it may hold is legal: `readonly Step<'Given'>[]` or `readonly Step<'Then'>[]` before the first action, and an array of `Then` or continuation steps after a `Then`. An array or step whose kind is a union, such as `AnyStep[]` or `Step<'When' | 'Then'>`, is refused as `OpaqueSequence`, because it cannot prove the phase it leaves behind.
- **Breaking:** `Step`'s type parameters are now `<K extends StepKind, TArgs>` — the keyword first, where v6 had `Step<TArgs>`. `Steps(...steps)` returns the `readonly` tuple of the steps it was given, not `Step<TArgs>[]`.
- **Breaking:** `ctx.expect` is only the callable witness factory, `ctx.expect(actual, message?)`. The `ExpectStatic` members (`poll`, `soft`, `any`, `extend` and the rest) are no longer exposed, because a static does not mint a witness. For an asynchronous condition whose `Then` must return a witness, use `ctx.eventually(fn)`, whose callback returns the witness an assertion mints — `ctx.eventually(() => {})` does not compile.
- A continuation receives a `ThenContext`, so an `And`, `But` or `*` after a `Then` can call `expect` and return its witness.
