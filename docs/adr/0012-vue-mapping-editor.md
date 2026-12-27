# ADR-0012: Vue mapping editor for the keys document

## Status

Accepted

Supersedes ADR-0009 decision 7 and the "no drag or pick writing" rule of the mapping editor spec. Keeps ADR-0003 (own mapping trees) and ADR-0006 (Nuxt UI theme, plain Vue host).

## Context

The executor for the hierarchical `keys` document landed first (ADR-0009 – ADR-0011). The reviewed AST then asks for the Vue drag UI: the user edits a `keys` document that follows the target schema, picks `from`, and inside an array also picks one `scope` from a list the editor computes. The user never types a pointer. The target schema always exists, defaults to a clone of the source schema, and is switched from a host-provided list behind a confirmation hook.

Editing rules (which scopes are open, which scope can execute a read, which source fields fit a target type, which mappings survive a schema switch) do not depend on Vue. Putting them in Vue components would duplicate them for React and Solid later.

## Decision

1. `@jse-transform/core` owns the framework-free editing model: the target key tree, the opened scope list for a target key, executable scopes for a source pointer, type-checked source field options, the allowed `effect` functions per target node, document edits, and the fit/prune pass used after a target schema switch. It MUST stay free of Vue and Nuxt UI.
2. The opened scope list for a target key holds every opened array `items` pointer from its target array ancestors, plus source arrays nested under the deepest opened `items` (flatten), plus the opened ancestor objects of that chain. The list is computed while editing and MUST NOT be written to the document.
3. A scope is offered for a selected source pointer only when the pointer sits under that scope with no further `items` segment. A higher array level that cannot execute the read is not selectable. An opened ancestor object is selectable when the read sits under it.
4. A source field is offered for a target key only when its JSON Schema type is compatible with the target node after the node's `effect` conversions (ADR-0008). Ordinary mapping does not coerce.
5. `filter` is offered only on target array nodes. `group` is offered only on dynamic target objects (`additionalProperties` schema, no fixed properties). Scalar conversions and comparisons are offered only on scalar target keys. Because comparisons and `filter` never share one node in the editor, the comparison-to-filter handoff (ADR-0011) stays unavailable in the UI.
6. Switching the target schema runs a fit pass against the new schema. Mappings that no longer fit are cleared. A confirmation hook runs before the switch and receives the mappings that would be cleared. The switch is reported as a target schema change event; Vue binds it with `v-model:targetSchema`.
7. `@jse-transform/vue` exposes Vue bindings only: the store, the editor controller, drag/pick interaction, the target schema switch with an optional confirm hook, and a preview runner that forwards the optional source validation hook to the executor. It MUST NOT depend on a UI kit.
8. `@jse-transform/vue-nuxt` renders the source tree, the target key tree, the pickers, the `effect` list with drag reorder, the target schema dropdown, and a default confirmation dialog in the Nuxt UI theme. It MUST run in a plain Vue host.
9. The `group` key values (enum or `oneOf` + `const` choices, or a typed value for a plain string) are shown by the editor. The document has no field for them, so they are not stored.

## Consequences

- `createMappingInteraction` now writes the document instead of refusing drops.
- The previous `SchemaMappingTree` / `SchemaTreeNode` components are replaced by the source tree and the target key tree.
- Executor errors (reason, field, expected) are shown as the preview result, including missing mapped values.
- Group on a target object with fixed keys is not offered, because the draft leaves the per-key rule open (AST §12 defect 4).
