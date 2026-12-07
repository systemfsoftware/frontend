---
"@systemfsoftware/storybook-gherkin": major
---

Steps see only what they need, and preconditions are controls.

- **Breaking:** `StepContext` and `PlayContext` are no longer exported. A `When` step receives a `WhenContext` (`canvas`, `screen`, `userEvent`, `abortSignal`); a `Then` step receives a `ThenContext`, which adds `expect`. Neither exposes `loaded`, `args`, `parameters`, `canvasElement` or the raw story context.
- **Breaking:** `Given` takes only a control made with `control(name, apply)`, never a step handler. Background and scenario `Given` controls run in `beforeEach`, before the first render, in background-then-scenario order.
- **Breaking:** an `And`, `But` or `*` that continues a `Given` is refused with `GivenContinuation`; write each precondition as its own `Given`.
- An `And`, `But` or `*` step receives a `ThenContext` wherever it sits, so a continuation after a `Then` can call `expect`. A continuation after a `When` gets `expect` too in this release.
- **Breaking:** a `Given` written after a `When` or `Then` is refused with `GivenAfterAction`, because every `Given` control runs before the first render; move it above the first `When`.
- **Breaking:** a `When` written after a `Then` is refused with `WhenAfterThen`, because an assertion must follow the action it checks; move the `When` above the first `Then`.
- **Breaking:** `ctx.expect` is only the callable witness factory, `ctx.expect(actual, message?)`. The `ExpectStatic` members (`poll`, `soft`, `any`, `extend` and the rest) are no longer exposed, because a static does not mint a witness. For an asynchronous condition whose `Then` must return a witness, use `ctx.eventually(fn)`.
