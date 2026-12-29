# Type-level impossible states

Make an invalid state impossible to construct before you write or propose a test. Use a union of the valid combinations,
a brand for each role or a service for each unshared resource, and decode external data instead of casting it. Prove each
refused state with one tstyche assertion in the package's `test-types/`.
