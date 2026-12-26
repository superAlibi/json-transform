# ADR-0011: Built-in effect functions; comparison-to-filter handoff stays unspecified

## Status

Accepted

## Context

The AST puts filter, group, atomic conversions, and comparisons in an `effect` list. Params are `scope` + `from`, or atomic constants. The draft does not say how a comparison result is handed to a later `filter`. Inventing a handoff name or implicit boolean pipe would freeze a rule the draft left open.

## Decision

1. The executor MUST implement these functions only: `filter`, `group`, `upperCase`, `lowerCase`, `numberToString`, `parseNumber`, `eq`, `neq`, `gt`, `gte`, `lt`, `lte`.
2. Effect items run in list order. Params MAY be source pointers or atomic constants.
3. `group` writes dynamic keys when the target schema has no fixed properties and allows additional properties. When the target schema already has fixed keys, `group` keeps only items whose group key equals an existing key name and does not invent keys.
4. `filter` applies only to an array node itself. An atomic key inside an iteration MUST NOT use the `filter` effect. The executor MUST reject such a document with a clear error.
5. `filter` keeps array items. When params are a source pointer and an atomic constant, an item is kept when the source value is strictly equal to the constant. When params are only source pointers, an item is kept when every referenced value is truthy.
6. If an `effect` list contains a comparison function and a later `filter`, the executor MUST fail with a clear error that the comparison-to-filter handoff rule is unspecified. It MUST NOT invent that handoff.

## Consequences

- Documents that only convert, group, compare, or filter with the specified param shapes can run.
- A `filter` on an atomic key inside an iteration is invalid.
- Documents that need a comparison result as a later filter input fail until a later decision names the handoff.
