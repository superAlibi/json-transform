# ADR-0015: Type check after `effect` conversion, with an editor hint

## Status

Accepted

Refines ADR-0014 decision 5. Keeps ADR-0014 decisions 1–4: the root `from` list is still not filtered by type, and a pick from it is still not rejected.

## Context

ADR-0014 let a target key outside an iteration read a source field of any type. The executor then reported the mismatch only in the preview, so the editor accepted the mapping without telling the user how to make it run. The user decided where the type check belongs: the executor checks the type after the node's `effect` conversions.

## Decision

1. Without a scalar conversion in `effect`, the executor MUST compare the source type with the target schema type, and a mismatch MUST fail with the reason, the field, and the expected value. `filter` and `group` are not conversions.
2. With a scalar conversion (`upperCase`, `lowerCase`, `numberToString`, `parseNumber`, or a comparison), the executor MUST compare the converted value with the target schema type instead of the source type.
3. The executor already behaves this way (`checkCompatible` skips the static check after a conversion, and `checkRuntimeType` checks the converted value), so this decision records it and adds tests; it does not change the executor.
4. The root `from` list stays unfiltered by type (ADR-0014).
5. When a key outside an iteration is mapped to a source whose type, after its current `effect`, does not fit the target, the editor MUST show the mismatch on that key and point the user to an `effect` conversion. It MUST offer the built-in conversions that would make the value fit, and say so when none would. It MUST NOT accept the mismatch silently.

## Consequences

- `@jse-transform/core` exports `typeMismatchHint` (reason plus fitting conversions); `@jse-transform/vue` exposes it per key as `typeMismatch`.
- The Nuxt UI key row shows the hint with one button per fitting conversion; adding one clears the hint once the converted type fits.
