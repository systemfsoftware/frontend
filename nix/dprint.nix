{
  lib,
  writeShellScriptBin,
  fetchurl,
  dprintBinary,
  dprintConfig,
}:

let
  pluginHashes = {
    "https://plugins.dprint.dev/typescript-0.96.1.wasm" = "sha256-nFIkTeLCWjOt3H3az/REMjSi3EtdPzQTEmLR4N81AHw=";
    "https://plugins.dprint.dev/json-0.19.3.wasm" = "sha256-6JtfO11zcS8bHKAXvOnN9n3jCn0NukeAeAng0mKwH7k=";
    "https://plugins.dprint.dev/markdown-0.17.8.wasm" = "sha256-PIEN9UnYC8doJpdzS7M6QEHQNQtj7WwXAgvewPsTjqs=";
    "https://plugins.dprint.dev/toml-0.6.2.wasm" = "sha256-oEUfrvYkRgTsi/4Ea/wpOv9iUn0JMgz69TNw8RjAO80=";
    "https://plugins.dprint.dev/g-plane/pretty_yaml-v0.5.0.wasm" = "sha256-6ua021G7ZW7Ciwy/OHXTA1Joj9PGEx3SZGtvaA//gzo=";
  };

  declared = (builtins.fromJSON (builtins.readFile dprintConfig)).plugins;

  missingPins = builtins.filter (url: !(builtins.hasAttr url pluginHashes)) declared;
  stalePins = builtins.filter (url: !(builtins.elem url declared)) (builtins.attrNames pluginHashes);

  plugins = map (url: fetchurl { inherit url; hash = pluginHashes.${url}; }) declared;
in
assert missingPins == [ ]
|| throw "dprint: ${lib.concatStringsSep ", " missingPins} in ${toString dprintConfig} has no pinned hash in nix/dprint.nix";
assert stalePins == [ ]
|| throw "dprint: nix/dprint.nix pins ${lib.concatStringsSep ", " stalePins}, which ${toString dprintConfig} no longer declares";
writeShellScriptBin "dprint" ''
  if [ "$#" -eq 0 ]; then exec ${dprintBinary}/bin/dprint; fi
  exec ${dprintBinary}/bin/dprint "$1" --plugins ${lib.escapeShellArgs plugins} --config-discovery=true "''${@:2}"
''
