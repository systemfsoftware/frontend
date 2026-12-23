# The headless Chromium npm's Playwright asks for. nixpkgs packages Playwright on its own schedule, and Playwright
# refuses any build but its own, so this pins the build by the npm version in pnpm-workspace.yaml.
# To move it: take `revision` and `browserVersion` from packages/playwright-core/browsers.json at the npm version's tag.
{ lib, fetchzip, linkFarm, playwright-driver, stdenv, workspaceYaml }:
let
  playwrightVersion = "1.66.0";
  revision = "1259";
  browserVersion = "160.0.8195.19";
  archives = {
    x86_64-linux = { path = "linux64/chrome-headless-shell-linux64.zip"; hash = "sha256-lRkMpEapC7eRnq+o0PU9jK3HlVUTwuGasOhgQbNCxG4="; };
    aarch64-linux = { path = "linux-arm64/chrome-headless-shell-linux-arm64.zip"; hash = "sha256-1U5j5zVs1KWU98bujt34CqlS6BrXXqP/RYdJMgyDj+U="; };
  };
  archive = archives.${stdenv.hostPlatform.system};
  headlessShell = playwright-driver.components.chromium-headless-shell.overrideAttrs {
    src = fetchzip {
      url = "https://cdn.playwright.dev/builds/cft/${browserVersion}/${archive.path}";
      inherit (archive) hash;
      stripRoot = false;
    };
  };
  npmVersion = lib.concatStrings (lib.concatMap
    (line: lib.optionals (lib.hasPrefix "  playwright: " line) [ (lib.removePrefix "  playwright: " line) ])
    (lib.splitString "\n" (builtins.readFile workspaceYaml)));
in
assert lib.assertMsg (npmVersion == playwrightVersion)
  "nix/playwright-headless-shell.nix supplies the browser for Playwright ${playwrightVersion}, but pnpm-workspace.yaml has ${npmVersion}: update revision, browserVersion and both hashes";
linkFarm "playwright-browsers" { "chromium_headless_shell-${revision}" = headlessShell; }
