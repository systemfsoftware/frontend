---
"@systemfsoftware/effect-atom": patch
---

Function atoms made with `concurrent: true` finish the work they start. Before, a run that took any time was interrupted on the next tick, even when it was the only one and its atom was mounted, and a run that answered right away left a `Failure` in place of its value. Writing `Atom.Interrupt` or `Atom.Reset` stops every run that is still going, at once.
