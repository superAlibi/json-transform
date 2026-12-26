# ADR-0009: Hierarchical keys transform document

## Status

Accepted

Supersedes the document shape in ADR-0001's mapping list, and the document path storage in ADR-0002. ADR-0001 still keeps the transform document separate from schema `ui:*`.

## Context

The first transform document stored a flat `mappings[]` of copy operations. Nested arrays, flattening a deeper source array onto a shallower target array, ancestor-object reads, and built-in `effect` functions do not fit that list. The reviewed AST describes the target by a `keys` object whose hierarchy follows the target schema. One source schema and one source document map to one target. Multi-source combination stays outside this framework.

The previous document stored structured `property` / `items` segments. The AST uses JSON Forms pointers for `from` and `scope`. Schema-tree walks inside the editor may still use structured segments. Those segments are no longer the transform document's stored paths.

## Decision

1. `TransformDocument` is `{ kind: "transform", version: 1, keys? }`. There is no `mappings[]`.
2. Omitting `keys` means a direct copy. Declaring `keys` means the result contains only those keys, transformed strictly by that object.
3. Without `scope`, `from` is a complete source-schema pointer from `#`. With `scope`, `from` is a JSON Forms pointer concatenated onto `scope` by dropping the leading `#/`. Empty `from` `""` reads the `scope` node itself.
4. `scope` is one source-schema pointer. It may name an array `items` node or an opened ancestor object. A pointer list fails.
5. Nodes MUST NOT carry unknown keys. A node MUST NOT carry a `transform` key.
6. The executor reads one source schema, one source document, and one target. It MUST NOT accept multiple sources.
7. Vue drag editing of this document is a later change. This decision covers the document and the executor.

## Consequences

- Callers replace the old mapping list with a keys document.
- Array identity comes from the current target schema. The document does not store JSON Schema `type`.
- A value read from inside a source array still requires a target array ancestor.
