# ADR-0017: Mark type mismatches in the root `from` list

## Status

Accepted

Refines ADR-0015 decision 5. Keeps ADR-0014 decisions 1–4 and ADR-0015 decisions 1–4: the root `from` list is still not filtered by type, and a pick from it is still not rejected.

## Context

ADR-0015 shows "Types differ" and the fitting `effect` conversions on a key row only after the user has mapped a root key to a source of another type. The user wants to see the mismatch before picking: the `from` list of a root key should tell which fields would need a conversion, while still listing every field.

## Decision

1. For a target key outside an iteration, each option in the `from` list MUST say whether the field, after the key's current `effect`, fits the target type. The check MUST be the same one that drives the key row hint (ADR-0015 decision 5), so an option is marked exactly when picking it would show that hint.
2. A mismatched option MUST show the source type and a mark that it needs a conversion. When no built-in conversion would make it fit, the mark MUST say so instead.
3. An option whose type fits MUST NOT carry a mark.
4. The list MUST NOT be filtered, reordered, or disabled by the mark.
5. Lists inside an iteration, and the source array list of a target array or group node, are already type-filtered, so they carry no mark.

## Consequences

- `rootFieldOptions` attaches `typeMismatch` (a `TypeMismatchHint`) to each mismatched option; `@jse-transform/vue` passes it through `fieldOptions`.
- The Nuxt UI select menu gains an optional per-option badge, used by the key row's `from` picker.
