# Spec: Transform document

RFC 2119 keywords apply. Complements [ADR-0001](../adr/0001-separate-transform-document.md), [ADR-0002](../adr/0002-structured-schema-paths.md), [ADR-0007](../adr/0007-source-array-field-needs-target-array.md), and [ADR-0008](../adr/0008-mapping-requires-compatible-types.md).

## Document

1. `@jse-transform/core` MUST export `TransformDocument` with `version: 1` and `mappings[]`.
2. Each mapping MUST have `id`, `source`, `target`, and `kind`.
3. First version MUST support `kind: "copy"` only.
4. Mapping data MUST NOT be written into source or target schema `ui:*` fields.

## Paths

5. Paths MUST be arrays of `{ kind: "property", name }` and `{ kind: "items" }`.
6. `validatePath` MUST accept object properties and array-item object fields that exist on the schema.
7. `validatePath` MUST reject a path that names an array item field without an `items` segment.
8. `validatePath` MUST reject the empty root path for a mapping endpoint.

## Mapping rules

9. A target field MUST have at most one inbound mapping. Adding a mapping for an occupied target MUST replace the previous inbound mapping.
10. One source field MAY map to many targets (fan-out).
11. After a schema edit, `validateDocument` MUST mark mappings whose source or target path no longer resolves; the store MUST NOT silently rewrite those paths.
12. When a mapping source path passes through an array `items` node, the target path MUST have at least one array ancestor. Otherwise `validateMapping` MUST mark the mapping invalid.
13. Mapping a whole source array onto a whole target array MUST remain valid. That target array itself is sufficient; the target path MUST NOT be required to have an extra array ancestor beyond that array.
14. Array aggregation is out of scope. Mapping an array-item field onto a target field with no array ancestor MUST NOT be treated as aggregation and MUST be invalid.
15. A mapping MUST be valid only when the source node type and the target node type are compatible: `string` with `string`, `number` with `number`, `integer` with `integer` or `number`, `boolean` with `boolean`, `object` with `object`, and `array` with `array`.
16. Type coercion MUST NOT be applied. A pair that is not listed in rule 15, including `number` onto `integer`, MUST make `validateMapping` mark the mapping invalid.
17. Nested array index scope is out of scope.

## Apply

18. `applyTransform(source, document)` MUST be a pure function.
19. Copying a scalar property MUST write that value onto the target property path.
20. Copying an array-item field onto another array-item field MUST map each source array element.
21. `applyTransform` MUST NOT apply a mapping whose source path passes through an array `items` node and whose target path has no array ancestor.
22. When source and target schemas are provided, `applyTransform` MUST NOT apply a mapping whose source and target types are incompatible.
