# Spec: Transform document and executor

RFC 2119 keywords apply. Complements [ADR-0001](../adr/0001-separate-transform-document.md), [ADR-0007](../adr/0007-source-array-field-needs-target-array.md), [ADR-0008](../adr/0008-mapping-requires-compatible-types.md), [ADR-0009](../adr/0009-hierarchical-keys-transform-document.md), [ADR-0010](../adr/0010-executor-schemas-and-missing-values.md), [ADR-0011](../adr/0011-effect-functions-and-unspecified-filter-handoff.md), [ADR-0015](../adr/0015-type-check-after-effect-conversion.md), and [ADR-0021](../adr/0021-filter-condition-groups.md).

## Document

1. `@jse-transform/core` MUST export `TransformDocument` with `kind: "transform"`, `version: 1`, and optional `keys`.
2. Mapping data MUST NOT be written into source or target schema `ui:*` fields.
3. Omitting `keys` MUST mean a direct copy of the corresponding source value. Declaring `keys` MUST mean the result contains only those keys.
4. A reader MUST fail when a document or node carries an unknown key, including a node-level `transform` key.
5. The document describes one source. The executor MUST reject multi-source input.

## Pointers

6. Without `scope`, `from` MUST be a complete source-schema pointer starting at `#`.
7. With `scope`, `from` MUST use JSON Forms pointer syntax. The executor MUST drop a leading `#/` from `from` and concatenate the rest onto `scope`. It MUST NOT treat that `from` as a root pointer.
8. Empty `from` `""` with `scope` MUST read the node named by `scope`. `""` is not `#`.
9. `scope` MUST be one string pointer. An array or list MUST fail.
10. A node outside an array iteration domain MUST NOT carry `scope`. A node inside an array iteration domain MUST carry `scope`.
11. Object fields in a pointer MUST use `properties/<name>`. Array elements MUST use `items`. Pointers MUST NOT contain instance indexes.
12. After concatenation, the pointer MUST resolve on the source schema. A concatenated node MUST sit under the named `scope`.
13. Structured `{ kind: "property" | "items" }` paths MAY still be used to walk schema trees in the editor. They MUST NOT be the stored `from` / `scope` form.

## Arrays, scope, and flatten

14. Array identity MUST come from the current target schema node. The document MUST NOT store JSON Schema `type`.
15. An array node's `from` MUST name the source array to iterate. With `keys`, the executor MUST rebuild each kept item from those keys. Without `keys`, it MUST copy the source array.
16. `scope` pointing at an opened ancestor object MUST read that object statically, with no iteration index. `scope` pointing at `items` MUST read the current element of that iteration scope. An inner `items` scope MUST use the current outer iteration context.
17. When a deeper source field is written to a shallower target array, the executor MUST iterate every upper source array, then the current source array. Output order MUST be outer index first, then inner index.
18. A value read from inside a source array MUST have a target array ancestor. Mapping a whole source array onto a whole target array remains valid.
19. Iteration indexes MUST NOT be written to the result and MUST NOT be mappable values.

## Types and effects

20. Ordinary mapping MUST accept only compatible types: `string` with `string`, `number` with `number`, `integer` with `integer` or `number`, `boolean` with `boolean`, `object` with `object`, and `array` with `array`. `number` onto `integer` MUST fail. There MUST be no implicit coercion.
21. `effect` MUST be a list of `{ name, params }` items run in order, except that a `filter` MAY instead be `{ name: "filter", body }` (rule 25). Allowed names are `filter`, `group`, `upperCase`, `lowerCase`, `numberToString`, `parseNumber`, `eq`, `neq`, `gt`, `gte`, `lt`, and `lte`. Any other name MUST fail. A `body` on another effect, or a `filter` with both `body` and `params`, MUST fail.
22. An effect param MUST be an atomic constant (`string`, `number`, or `boolean`) or a source pointer object using the same `from` / `scope` rules as a node.
23. After a conversion function, the converted value MUST be compared with the target schema node instead of the source type. `filter` and `group` are not conversions, so a node with only those effects keeps the check of item 20 (ADR-0015).
24. `filter` MUST apply only to an array node itself. An atomic key inside an iteration MUST NOT use the `filter` effect. The executor MUST reject such a document with a clear error.
25. A `filter` body MUST be a boolean JSON tree of exactly three levels, each a `{ name, params }` node ([ADR-0021](../adr/0021-filter-condition-groups.md)):
    - The body MUST be `and` or `or` over one or more groups.
    - A group MUST be `and` or `or` over one or more conditions. It MUST NOT hold a group.
    - A condition MUST be one of `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `in` or `notIn`. Its first param MUST be a source operand `{ scope, from }`.
    - For `eq` … `lte`, the condition MUST have exactly one more param: an atomic constant or a source operand.
    - For `in` / `notIn`, it MUST have one or more atomic constants.
    - The body MUST be evaluated for each element inside the filtered array's iteration, so every source operand MUST carry `scope`. The `scope` MAY name any opened scope: the element, an upper iteration, or an opened ancestor object.
    - Evaluation MUST follow document order and short-circuit (`and` stops at the first false, `or` at the first true).
    - An element MUST be kept when the body is true.
    - Equality MUST be strict JSON equality of atomic values. `gt` … `lte` MUST fail with `COMPARISON_REQUIRES_NUMBERS` on a non-number. A missing operand value MUST fail with `MISSING_SOURCE_VALUE`.
    - Several `filter` items MUST all keep an element for it to stay.
25a. The deprecated `params` form of `filter` MUST still run: a source pointer paired with an atomic constant keeps items whose source value is strictly equal to the constant; source pointers alone keep items whose every referenced value is truthy.
26. `group` MUST create dynamic object keys when the target node has no fixed `properties` and `additionalProperties` is a schema. When the target node already has fixed properties, `group` MUST keep items whose group key equals an existing property name and MUST NOT add other keys.
27. If one `effect` list contains an `eq`, `neq`, `gt`, `gte`, `lt`, or `lte` effect item and a later `filter`, the executor MUST fail with an error that the comparison-to-filter handoff rule is unspecified. Comparisons inside a `filter` body (rule 25) are not effect items and are not affected.

## Apply

28. `applyTransform(source, document, options)` MUST be async. `options.sourceSchema` MUST be required. When `options.targetSchema` is omitted, the executor MUST use a clone of the source schema.
29. The executor MUST validate the produced result against the current target schema and MUST NOT insert schema defaults.
30. `options.validateSource` is optional. When omitted, the executor MUST NOT validate the source JSON. When present, the hook MUST return a result object, which MAY be a Promise. A missing result or `ok: false` MUST stop the run. The package MUST NOT export a source JSON validator.
31. A missing mapped source value MUST fail the run. The error MUST name the reason, the missing field, and the expected value, and MUST NOT return a target.
32. A missing optional source array MUST fail the run with the same error shape.
33. A source array that exists and is `[]` MUST fail the run with the same error shape.
34. A target `required` key that has no value MUST fail the run when the reason is not already covered by rules 31–33.
35. Unmapped keys that the target schema does not require MAY be absent.

## Errors

36. Every executor and document-parse failure MUST throw a `TransformError` with a stable `code` from `TRANSFORM_ERROR_CODES`, its `params`, and `reason`, `field` and `expected` ([ADR-0020](../adr/0020-i18n-external-control.md)). `reason` MUST be the English catalog entry `error.<code>` filled with `params`. The code list and its English reasons are in [`i18n.md`](./i18n.md#executor-error-codes).
37. A code MUST keep its meaning. Renaming or removing a code is a breaking change; adding one is not.
