{
  description = "starter toolchain — the formatter, runtimes, and dependency sandbox the check chain shells out to";

  nixConfig = {
    extra-substituters = "https://nix.systemfsoftware.com";
    extra-trusted-public-keys = "nix-cache-1:wXA8I4DayNW9q6enUyQA/P/nT38pGSTLt374t3gsn7M=";
  };

  inputs = {
    # Follows systemfsoftware's nixpkgs, which carries no `follows` of its own.
    nixpkgs.follows = "systemfsoftware/nixpkgs";
    comment-checker = {
      url = "github:systemfsoftware/comment-checker";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    # mkPnpmConsumerStore and mkPnpmWorkspacePackages: the pnpm store and the package tarballs.
    pnpm-release-management = {
      url = "github:systemfsoftware/pnpm-release-management/3bd806e15cc3a07519102614c4e90a144c3c400e";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.comment-checker.follows = "comment-checker";
      inputs.importPnpmLock.follows = "importPnpmLock";
    };
    systemfsoftware.url = "github:systemfsoftware/systemfsoftware/bbe4b76d0dc90d5503e405079657bf7f89e9b3f9";
    # The pnpm store is hashless: each tarball's lockfile integrity is its fetch hash, so a lockfile change needs no hash edit.
    importPnpmLock = {
      url = "github:Scrumplex/importPnpmLock.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { self, nixpkgs, comment-checker, pnpm-release-management, systemfsoftware, importPnpmLock }:
    let
      lib = nixpkgs.lib;
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forEachSystem = fn: lib.genAttrs systems (system: fn nixpkgs.legacyPackages.${system});

      # The lockfile, the workspace doc and every manifest: all the consumer store reads.
      consumerSrc = lib.fileset.toSource {
        root = ./.;
        fileset = lib.fileset.unions [
          ./pnpm-lock.yaml
          ./pnpm-workspace.yaml
          (lib.fileset.fileFilter (file: file.name == "package.json") ./.)
        ];
      };

      workspaceOf = pkgs:
        removeAttrs (pnpm-release-management.lib.mkPnpmWorkspacePackages {
          inherit pkgs;
          src = self;
          pname = "starter";
          pnpm = pkgs.pnpm_12;
        }) [ "pnpm-store" "mitmCache" ];
    in
    {
      packages = forEachSystem (pkgs:
        let
          system = pkgs.stdenv.hostPlatform.system;
          unwrapped = comment-checker.packages.${system}.comment-checker-unwrapped;
          sandboxed = comment-checker.packages.${system}.comment-checker;
          sandbox = pkgs.callPackage "${pnpm-release-management}/nix/sandbox/default.nix" {
            delegationGate = pnpm-release-management.inputs.tool-sandbox.lib.delegationGate pkgs { name = "sandbox"; };
          };
          workspace = workspaceOf pkgs;
          own = {
            inherit sandbox;
            pnpm-store = pnpm-release-management.lib.mkPnpmConsumerStore {
              inherit pkgs;
              src = consumerSrc;
            };
            sandbox-proofs = (pkgs.callPackage "${pnpm-release-management}/nix/sandbox/proofs.nix" {
              inherit pkgs sandbox;
              seccompDenyNs = pnpm-release-management.inputs.tool-sandbox.lib.seccompDenyNs pkgs;
              inherit (importPnpmLock.legacyPackages.${system}) iplConfigHook;
            }).sandbox-proofs;
            comment-checker = sandboxed;
            comment-checker-unwrapped = unwrapped;
          };
          clashes = builtins.attrNames (builtins.intersectAttrs own workspace);
        in
        assert clashes == [ ] || throw "flake.nix: workspace packages ${lib.concatStringsSep ", " clashes} collide with flake packages";
        workspace // own);

      devShells = forEachSystem (pkgs:
        let
          own = self.packages.${pkgs.stdenv.hostPlatform.system};
          dprint = pkgs.callPackage ./nix/dprint.nix {
            dprintBinary = systemfsoftware.packages.${pkgs.stdenv.hostPlatform.system}.dprint;
            dprintConfig = ./dprint.json;
          };
          playwrightBrowsers = pkgs.callPackage ./nix/playwright-headless-shell.nix {
            workspaceYaml = ./pnpm-workspace.yaml;
          };
          # Without a font configuration the sandboxed browser lays text out
          # at zero height, so a visibility assertion on text fails.
          fontsConf = pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; };
          # The launcher reads only store paths on PATH, the command and the
          # pnpm store, so a bare --pass-env cannot carry the browsers or the
          # font configuration in. A PATH entry whose closure reaches them
          # makes those store paths readable.
          playwrightBrowsersAnchor = pkgs.writeShellApplication {
            name = "playwright-browsers-anchor";
            runtimeInputs = [ playwrightBrowsers ];
            text = ": ${fontsConf}";
          };
        in {
        default = pkgs.mkShell {
          packages = [
            dprint
            own.comment-checker
            own.sandbox
            pkgs.actionlint
            pkgs.nodejs_26
            pkgs.pnpm_12
            pkgs.deno
          ] ++ pkgs.lib.optionals pkgs.stdenv.hostPlatform.isLinux [ playwrightBrowsersAnchor ];
          shellHook = ''
            git config core.hooksPath .husky
          '';
          env = pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
            PLAYWRIGHT_BROWSERS_PATH = "${playwrightBrowsers}";
            FONTCONFIG_FILE = "${fontsConf}";
          };
        };
        # The release workflow brings its own copy of these; this shell runs them by hand.
        release = pkgs.mkShell {
          packages = [ pnpm-release-management.packages.${pkgs.stdenv.hostPlatform.system}.release-tools ];
        };
      });
    };
}
