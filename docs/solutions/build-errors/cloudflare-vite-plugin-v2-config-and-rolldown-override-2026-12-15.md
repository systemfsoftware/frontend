---
title: Cloudflare Vite plugin 2 needs its config callback and a matching rolldown override
date: 2026-12-15
category: build-errors
module: site-vite-build
problem_type: build_error
component: frontend
severity: high
symptoms:
  - "Cloudflare plugin resolution fails with `TypeError: pluginConfig.config is not a function`."
  - "Client build fails in `ViteBuildImportAnalysis` with `InvalidArg, Missing field optimizeModulePreloadRelativePaths`."
root_cause: config_error
resolution_type: dependency_update
tags: [cloudflare-vite-plugin, vite, rolldown, pnpm-overrides, dependency-majors]
---

# Cloudflare Vite plugin 2 needs its config callback and a matching rolldown override

## Problem

Wrong assumption: a dependency-major bump that only changes versions in the catalog and lockfile is self-contained. It is not when the package's public configuration API changed and when another workspace package pins a transitive dependency in `overrides`.

Two contracts moved at once: the Cloudflare plugin replaced its inline `config` worker object with a callback that receives the loaded `CloudflareConfig` and returns the customized one, whose `worker` uses camelCase fields and an `entrypoint`; Vite 8.4 requires `rolldown ~1.4.0` while the workspace override still pinned `rolldown` to 1.2.13. Fixing the callback exposed the second mismatch instead of finishing the bump.

## How to spot it

- The build fails before transforming modules with `TypeError: pluginConfig.config is not a function`: the plugin was handed the old plain `config` object where the new version calls a function.
- After fixing the plugin option shape, the build fails inside `ViteBuildImportAnalysis` with `Missing field optimizeModulePreloadRelativePaths`: Vite and `rolldown` are on incompatible lines because a workspace override won over Vite's declared `~1.4.0` range.
- Lint and typecheck pass for both failures; only a real application build exercises the plugin configuration handshake.

## Solution and what would have caught it

Running the consuming app's build after the catalog bump, and comparing every workspace `overrides` entry against the bumped package's declared dependency range before merging, would have caught both mismatches. A version-only review of the catalog diff cannot see either.

The fix is a config callback that preserves the loaded config and sets the site worker's camelCase fields and entrypoint:

```ts
cloudflare({
  viteEnvironment: { name: 'ssr' },
  config: (loadedConfig) => ({
    ...loadedConfig,
    worker: {
      ...loadedConfig.worker,
      name: siteWorker.name,
      compatibilityDate: siteWorker.compatibilityDate,
      compatibilityFlags: [...siteWorker.compatibilityFlags],
      entrypoint: main,
    },
  }),
})
```

and moving the workspace `overrides` entry for `rolldown` to the version Vite declares.

## Prevention

- Treat a dependency major as an API migration and read the new exported configuration type or migration guide.
- When a catalog bump moves a package with a declared transitive range, check the workspace `overrides` table against that range.
- Build the consuming application after bumps touching Vite, its plugins, or `rolldown`; lint and typecheck do not exercise the plugin handshake.
