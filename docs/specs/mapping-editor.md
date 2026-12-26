# Spec: Mapping editor (Vue)

RFC 2119 keywords apply. Complements [ADR-0003](../adr/0003-own-mapping-trees.md), [ADR-0004](../adr/0004-vue-only-first-stage.md), [ADR-0008](../adr/0008-mapping-requires-compatible-types.md), and [ADR-0009](../adr/0009-hierarchical-keys-transform-document.md).

## Packages

1. `@jse-transform/vue` MUST expose the transform store and MUST NOT ship a UI kit or depend on Nuxt UI.
2. `@jse-transform/vue-nuxt` MUST export `TransformEditor` as the Nuxt UI renderer set and default theme.
2a. `TransformEditor` MUST work in a plain Vue host and MUST NOT require a Nuxt application.
2b. `@jse-transform/core` MUST NOT depend on Nuxt UI.

## Mapping canvas

3. `TransformEditor` MUST render a source schema tree and a target schema tree drawn by this package.
4. Mapping trees MUST NOT use `@jse-editor` property rows as drag-and-drop targets.
5. This stage MUST NOT implement Vue drag or pick writing of the hierarchical `keys` document. That editor work stays a later change, after the executor.
6. The Vue store MUST hold the current `TransformDocument` keys shape.

## Schema structure editing

7. `@jse-editor/vue-nuxt` MUST open only when the user edits source or target schema structure.
8. Closing the structure editor MUST return to the mapping trees.

## Reserved

9. React and Solid packages MUST remain unimplemented placeholders in this stage.
10. `apps/docs` MUST stay private and MUST NOT be published.
