# Spec: Mapping editor (Vue)

RFC 2119 keywords apply. Complements [ADR-0003](../adr/0003-own-mapping-trees.md), [ADR-0004](../adr/0004-vue-only-first-stage.md), and [ADR-0008](../adr/0008-mapping-requires-compatible-types.md).

## Packages

1. `@jse-transform/vue` MUST expose the transform store and drag/pick state, and MUST NOT ship a UI kit or depend on Nuxt UI.
2. `@jse-transform/vue-nuxt` MUST export `TransformEditor` as the Nuxt UI renderer set and default theme.
2a. `TransformEditor` MUST work in a plain Vue host and MUST NOT require a Nuxt application.
2b. `@jse-transform/core` MUST NOT depend on Nuxt UI.

## Mapping canvas

3. `TransformEditor` MUST render a source schema tree and a target schema tree drawn by this package.
4. The editor MUST show the mapping list.
5. The user MUST be able to create a mapping by dragging a source field onto a target field.
6. The user MUST be able to create a mapping by picking a source field on the target field.
7. When the user drops a source field onto a target field, or picks a source field on a target field, the editor MUST check that the source field type matches the target field type under the transform-document compatibility rule.
8. If those types do not match, the editor MUST refuse the drop or pick, MUST NOT write the mapping, and MUST show that the types do not match.
9. After a mapping exists, the target field MUST show the mapped source path.
10. Mapping trees MUST NOT use `@jse-editor` property rows as drag-and-drop targets.

## Schema structure editing

11. `@jse-editor/vue-nuxt` MUST open only when the user edits source or target schema structure.
12. Closing the structure editor MUST return to the mapping trees.

## Reserved

13. React and Solid packages MUST remain unimplemented placeholders in this stage.
14. `apps/docs` MUST stay private and MUST NOT be published.
