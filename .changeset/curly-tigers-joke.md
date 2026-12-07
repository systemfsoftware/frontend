---
"@systemfsoftware/storybook-gherkin": major
---

A feature's stories leave the component manifest: its meta carries the literal '!manifest' tag. A meta without that tag, and without `manifest: true` plus the literal 'manifest' tag, throws ManifestTagMissing at construction.
