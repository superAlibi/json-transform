# ADR-0014: Root `from` list offers object paths without type matching

## Status

Accepted

Supersedes ADR-0008 decision 5 and ADR-0012 decision 4 for target keys outside an array iteration. Keeps ADR-0007 (no array crossing without a target array ancestor) and the scope rules of ADR-0012 decisions 2–3. The executor is unchanged (ADR-0008 decision 4, ADR-0010).

## Context

A target key outside any array iteration reads one absolute source pointer. Reaching a field through object properties needs no iteration, so a deep field such as `address.geo.lat`, or a deep object such as `address.geo`, is a valid read for a top-level target key. The user asked for the `from` picker on such keys to list every field reached this way, and said explicitly that the types do not have to match. Fields inside a source array still need an opened target array ancestor and a scope.

## Decision

1. For a target key outside an iteration, the `from` list MUST hold every source field reached from the source root through object properties only: top-level fields, deep fields, and deep objects. A source array MAY end the path, but the path MUST NOT pass through an array.
2. That list MUST NOT be filtered by type compatibility, and picking or dropping a field from it MUST NOT be rejected for a type mismatch. The editor's fit pass MUST NOT clear such a mapping for a type mismatch.
3. A target array node, or a dynamic node with `group`, opens an iteration, so it still MUST read a source array. Its list keeps the existing compatibility rule.
4. Inside an iteration the list and the checks are unchanged: fields under the chosen scope, type-checked as before.
5. The executor is not changed. When a mapping's types do not match, the preview shows the executor's error with its reason, field, and expected value.

## Consequences

- `compatibleFieldOptions` stays for iterating keys; `rootFieldOptions` serves keys outside an iteration.
- Drag and pick share the planner, so both gestures follow this rule.
- A mismatched root mapping can be saved, and the Transform result column reports why the executor refuses it.
