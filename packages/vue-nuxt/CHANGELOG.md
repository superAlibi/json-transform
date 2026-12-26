# @jse-transform/vue-nuxt

## 0.2.0

### Minor Changes

- 008285f: Initial Vue mapping editor: transform document, structured schema paths, apply copy mappings, and Nuxt UI–themed TransformEditor.
- af86a99: Require compatible source and target types when creating a mapping. Reject mismatched drops and picks, and skip incompatible mappings during apply when schemas are provided.
- 1af067a: Reject mappings that read a source array item field unless the target path has an array ancestor. Whole-array to whole-array mappings stay valid.
- 772b786: Replace the mappings list with a hierarchical keys transform document and execute nested arrays, flatten, effects, and missing-value errors.

### Patch Changes

- Updated dependencies [008285f]
- Updated dependencies [af86a99]
- Updated dependencies [1af067a]
- Updated dependencies [772b786]
  - @jse-transform/core@0.2.0
  - @jse-transform/vue@0.2.0
