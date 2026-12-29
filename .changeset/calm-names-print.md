---
"@systemfsoftware/effect-atom": patch
---

`Atom.Registry.Registry` is now an interface instead of a type alias. Before, TypeScript could run out of memory when it wrote declarations or reused incremental build info for code whose inferred types include a registry, such as a component with a `registry` prop. If declaration output now reports `TS4023` for such an export, give that export an explicit type.
