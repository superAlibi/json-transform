# ADR-0019: `from` list inside an iteration offers every field, with type marks

## Status

Accepted

Supersedes ADR-0012 decision 4 and ADR-0014 decision 4 for target keys inside an array iteration, and ADR-0017 decision 5 for those keys. Extends ADR-0014 decisions 1–2, ADR-0015 decision 5 and ADR-0017 decisions 1–4 to them. Keeps ADR-0014 decision 3 (a node that opens an iteration still reads a source array), the scope rules of ADR-0012 and ADR-0018, and the executor (ADR-0015 decisions 1–3).

## Context

Keys outside an iteration list every reachable source field, mark the ones whose type does not fit (ADR-0017), and show an `effect` conversion hint once mapped (ADR-0015). Keys inside an array iteration still listed only the type-compatible fields under the chosen scope, so a field that only needs a conversion could not be picked there at all. The user decided that keys inside an iteration behave like root keys: list every field under the scope, mark mismatches, and hint a conversion after the pick. The executor keeps checking the type after the `effect` conversions.

## Decision

1. For a target key inside an iteration, the `from` list MUST hold every source field readable under the chosen scope (the fields the scope can execute), without a type filter.
2. Each option whose type, after the key's current `effect`, does not fit the target MUST carry the ADR-0017 mark: the source type and "needs conversion", or a mark that no built-in conversion fits. Options that fit MUST NOT be marked, and the mark MUST NOT filter, reorder or disable options.
3. Picking or dropping a field whose type does not fit MUST NOT be rejected for the mismatch, and the fit pass MUST NOT clear such a mapping for it. Reads that the scope cannot execute are still rejected.
4. Once such a key is mapped to a mismatched source, the key row MUST show the ADR-0015 hint with the conversions that would make it fit.
5. A target array node, or a dynamic node with `group`, inside an iteration still opens an iteration, so its list keeps the source array rule and stays type-filtered.
6. The executor is unchanged: it checks the type after the `effect` conversions, and the preview reports a mismatch with its reason, field and expected value.

## Consequences

- `@jse-transform/core` adds `markedFieldOptions` (every field under an optional scope, marked); `rootFieldOptions` is that list without a scope. `compatibleFieldOptions` stays for nodes that open an iteration and for auto-map.
- `planSourceMapping` checks types only for nodes that open an iteration; the fit pass no longer clears a mismatched key inside an iteration.
- `@jse-transform/vue` `fieldOptions` returns the marked list under the scope, and `typeMismatch` also covers keys inside an iteration.
