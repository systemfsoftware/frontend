---
"@systemfsoftware/effect-atom": patch
---

`Atom.family` keeps returning one atom for a key. Before, when an atom was garbage-collected and its key was used again, the late cleanup of the collected atom could drop the new one, and the next call made a second atom for the same key.
