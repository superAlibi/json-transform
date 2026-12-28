# Spec: Mapping editor (Vue)

RFC 2119 keywords apply. Complements [ADR-0003](../adr/0003-own-mapping-trees.md), [ADR-0004](../adr/0004-vue-only-first-stage.md), [ADR-0006](../adr/0006-nuxt-ui-default-theme.md), [ADR-0008](../adr/0008-mapping-requires-compatible-types.md), [ADR-0009](../adr/0009-hierarchical-keys-transform-document.md), [ADR-0011](../adr/0011-effect-functions-and-unspecified-filter-handoff.md), [ADR-0012](../adr/0012-vue-mapping-editor.md), [ADR-0014](../adr/0014-root-from-list-without-type-match.md), [ADR-0015](../adr/0015-type-check-after-effect-conversion.md), [ADR-0016](../adr/0016-stacked-mapping-editor-layout.md) (which supersedes [ADR-0013](../adr/0013-three-column-mapping-editor.md)), [ADR-0017](../adr/0017-mark-type-mismatch-in-root-from-list.md), [ADR-0018](../adr/0018-switch-scope-clears-from.md), [ADR-0019](../adr/0019-iteration-from-list-without-type-match.md), [ADR-0020](../adr/0020-i18n-external-control.md), and [ADR-0021](../adr/0021-filter-condition-groups.md).

## Packages

1. `@jse-transform/core` MUST export the framework-free editing model (target key tree, scope list, field options, document edits, fit pass). It MUST NOT depend on Vue or Nuxt UI.
2. `@jse-transform/vue` MUST expose the transform store, the editor controller, drag/pick interaction, the target schema switch, and the preview runner. It MUST NOT ship a UI kit or depend on Nuxt UI.
3. `@jse-transform/vue-nuxt` MUST export `TransformEditor` as the Nuxt UI renderer set and default theme. It MUST work in a plain Vue host and MUST NOT require a Nuxt application.

## Mapping canvas

4. `TransformEditor` MUST render a source schema tree and a target key tree drawn by this package. The target key tree MUST follow the current target schema hierarchy.
5. Mapping trees MUST NOT use `@jse-editor` property rows as drag-and-drop targets.
6. The user MUST be able to map a target key by dragging a source field onto it or by picking a source field from the key's picker. The user MUST NOT type pointers.
7. A target key inside an array iteration domain MUST offer the opened scope list of ADR-0012 decision 2. The stored `scope` MUST be one pointer and MUST NOT contain an index.
8. A drop or a `from` pick MUST write a scope that can execute the read; an opened ancestor object that can execute it MAY be that scope. The key's scope select MUST keep every opened scope selectable, also after a `from` is picked. Choosing another scope MUST remove the key's `from` (and, on an array or group node, its item `keys`), keep its `effect`, and remove the node when nothing is left. It MUST NOT disable the scope select or raise a rejection ([ADR-0018](../adr/0018-switch-scope-clears-from.md)).
9. Outside an iteration, the `from` list MUST offer every source field reached from the root through object properties (deep fields and deep objects included, never through an array) (ADR-0014). Inside an array iteration, it MUST offer every source field that the chosen scope can read ([ADR-0019](../adr/0019-iteration-from-list-without-type-match.md)). Neither list MUST be filtered by type, and a type mismatch MUST NOT reject the mapping or be cleared by the fit pass. A target array node, or a dynamic node with `group`, MUST still read a source array, and its list stays type-filtered. A rejected drop MUST show the reason. When a key is mapped to a source whose type, after the key's `effect` conversions, does not fit the target, the editor MUST show the mismatch on that key and point the user to an `effect` conversion, offering the built-in conversions that would make it fit; it MUST NOT accept the mismatch silently (ADR-0015). Before a pick, each option in a `from` list whose type, after the key's `effect` conversions, does not fit the target MUST show the source type and a needs-conversion mark (or a mark that no built-in conversion fits); options that fit MUST NOT be marked, and the mark MUST NOT filter or disable options ([ADR-0017](../adr/0017-mark-type-mismatch-in-root-from-list.md)).
10. A source field inside a source array MUST NOT be mapped onto a target key without an opened target array ancestor.
11. A target array node MUST pick its source array with `from`. Without `keys` it copies the source array; with `keys` it rebuilds items from those keys only. Item keys MUST stay unavailable until the array node has a source array.
12. A document without `keys` MUST be shown as a direct copy. Declaring keys MUST be explicit, either by mapping a key or by a declare action.

## Effects

13. `effect` MUST be an ordered list. The user MUST be able to add items and reorder them by drag.
14. Params MUST be either `scope` + `from` picked from the editor lists, or an atomic constant.
15. `filter` MUST be offered only on target array nodes. It MUST NOT be offered on an atomic key inside an iteration.
15a. A new `filter` MUST be written in the body form ([ADR-0021](../adr/0021-filter-condition-groups.md)) and edited as groups of condition rows:
    - A condition row MUST read as one unit: a source field (scope + `from` from the key's interior scope list, atomic fields only), a comparison operator, and a right side.
    - The operators offered MUST fit the source field's type.
    - The right side MUST be a typed constant, a choice from the source field's `enum` / `oneOf` + `const` / `anyOf` + `const` / `const` / boolean values (several for `in` / `notIn`), or, for `eq` … `lte`, another source field of a comparable type.
    - A constant that is no longer among the field's choices MUST be marked, not cleared.
    - The user MUST be able to add and remove conditions and groups, choose `and` / `or` in each group, and choose `and` / `or` between groups.
    - Groups MUST NOT nest.
    - Removing the last condition of a group MUST remove the group. Removing the last group MUST remove the `filter`.
15b. An old `params` filter MUST NOT be rewritten on load. The editor MUST show it with a note, and MUST offer to convert it when it is a source paired with a constant.
16. `group` key values MUST be offered as choices when the key field is an enum or `oneOf` with `const`, and typed by hand for a plain string. These values are not stored in the document.
17. The editor MUST NOT offer a way to hand a comparison effect's result to a later `filter`; comparisons for a filter go in its body (rule 15a).

## Target schema

18. A target schema MUST always exist. When the host passes none, the editor MUST use a clone of the source schema.
19. The editor MUST offer a dropdown of target schemas provided by the host, plus the source clone.
20. Before a switch, the editor MUST call the confirmation hook with the mappings that would be cleared. The default hook MUST be a simple in-page confirmation dialog. A rejected confirmation MUST keep the current schema and document.
21. After a confirmed switch, mappings that do not fit the new structure MUST be cleared, and the change MUST be emitted as `update:targetSchema`.

## Preview and validation

22. The preview MUST run the core executor on the sample source with the current source and target schemas.
23. `validateSource` MUST be an optional prop. When it is omitted, the preview MUST still run. When it is passed, its result MAY be a Promise, and a failed result MUST stop the preview with the hook's issues.
24. Executor errors MUST be shown with the reason, the error code, the field, and the expected value. The reason MUST be translated from the code in the editor's locale; the code MUST be shown unchanged ([ADR-0020](../adr/0020-i18n-external-control.md)).
25. The editor MUST accept one source schema and one sample source only.

## Schema structure editing

26. `@jse-editor/vue-nuxt` MUST open only when the user edits source or target schema structure.
27. Closing the structure editor MUST return to the mapping trees.

## Layout

28. `TransformEditor` MUST render two rows (ADR-0016). The top row MUST hold the source schema panel on the left and the mapping editor panel (target key tree) on the right. The bottom row MUST hold three labeled columns: **Source JSON** (the sample source), **Transform document** (the current `keys` document), and **Transform result** (the preview or the executor error).
29. On a narrow screen the top panels MAY stack, source first, and the bottom columns MAY stack in that order.
30. The Source JSON column MUST let the user edit the sample source. Valid JSON MUST be emitted as `update:sampleSource`. Invalid JSON MUST NOT be emitted, and the Transform result column MUST report it instead of a preview.
31. Host controls other than the sample source MUST stay outside `TransformEditor`.

## Reserved

32. React and Solid packages MUST remain unimplemented placeholders in this stage.
33. `apps/docs` MUST stay private and MUST NOT be published.

## Language

34. `TransformEditor` MUST accept optional `locale` and `messages` props and MUST render every label, placeholder, hint, rejection reason and preview error reason from the resolved catalog ([`i18n.md`](./i18n.md)). Without either prop it MUST use an ancestor's `provideTransformI18n`, or English.
35. `TransformEditor` MUST pass its locale to the schema structure editor, as `zh` for `zh-CN`.
