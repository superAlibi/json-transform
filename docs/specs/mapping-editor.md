# Spec: Mapping editor (Vue)

RFC 2119 keywords apply. Complements [ADR-0003](../adr/0003-own-mapping-trees.md) and [ADR-0004](../adr/0004-vue-only-first-stage.md).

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
7. After a mapping exists, the target field MUST show the mapped source path.
8. Mapping trees MUST NOT use `@jse-editor` property rows as drag-and-drop targets.

## Schema structure editing

9. `@jse-editor/vue-nuxt` MUST open only when the user edits source or target schema structure.
10. Closing the structure editor MUST return to the mapping trees.

## Reserved

11. React and Solid packages MUST remain unimplemented placeholders in this stage.
12. `apps/docs` MUST stay private and MUST NOT be published.
