# @jse-transform/vue-nuxt

## 0.2.0

### Minor Changes

- 74bd0d2: `filter` takes a `body` of condition groups (ADR-0021): `and` / `or` over groups, `and` / `or` over conditions in a group, and conditions `eq` / `neq` / `gt` / `gte` / `lt` / `lte` / `in` / `notIn` whose left side is a source field and whose right side is a constant, an enum value or another source field. Groups do not nest.
  
  - core: `EffectItem` is now `EffectCall | FilterEffect`; narrow with `isFilterEffect` before reading `params`. New body edit helpers, 12 new error codes, and `filter.*` messages. The old `params` filter still runs and is deprecated.
  - vue: `addEffect(keyPath, "filter")` writes the body form; new `setFilterBody` and `convertLegacyFilter`.
  - vue-nuxt: the effect list edits a filter as groups of condition rows, and offers to convert an old `params` filter.
- e3cc9ba: Add host-controlled i18n with built-in English (default) and Simplified Chinese, without an i18n framework or new runtime dependency.
  
  - `@jse-transform/core` exports `en`, `zhCN`, `registerLocale`, `resolveMessages`, `createTranslator`, and `formatMessage`. Editor rejection reasons, type-mismatch hints, and clear reasons keep their English `reason` and add a `message` (key and params). `pointerLabel`, `relativeLabel`, and `scopeLabel` take an optional translator.
  - `TransformError` gains a stable `code` and `params`; `reason`, `field`, and `expected` stay. `reason` is built from the English message for the code. `translateTransformError(error, { locale })` returns the translated reason.
  - `@jse-transform/vue` adds `provideTransformI18n` and `useTransformI18n`. `createTransformEditor` and `createTargetSchemaSwitch` accept `i18n`. `editor.lastRejection` is now a computed ref that follows the locale, with the raw `lastRejectionMessage` alongside it. Preview errors expose `code` and `params`.
  - `@jse-transform/vue-nuxt` `TransformEditor` accepts `locale` and `messages`, translates all of its labels and hints, shows the error code in the preview, and passes the locale to the schema structure editor.
- 008285f: Initial Vue mapping editor: transform document, structured schema paths, apply copy mappings, and Nuxt UI–themed TransformEditor.
- a8df572: List every source field under the chosen scope in the `from` list of a target key inside an array iteration, without a type filter. Options whose type does not fit carry the "needs conversion" / "no conversion fits" mark, a mismatched pick or drop is accepted, and the key row shows the `effect` conversion hint. `@jse-transform/core` adds `markedFieldOptions`; target array and group nodes still need a source array. The executor still checks the type after the `effect` conversions.
- af86a99: Require compatible source and target types when creating a mapping. Reject mismatched drops and picks, and skip incompatible mappings during apply when schemas are provided.
- 152fd46: Offer every source field reached from the root through object properties (deep fields and deep objects, never through an array) in the `from` list of a target key outside an array iteration, without a type filter. Add `rootFieldOptions`. Array iterations keep their scope and type rules.
- 64a8685: Mark type mismatches in the `from` list of a target key outside an array iteration before a pick. `rootFieldOptions` attaches `typeMismatch` to each option whose type, after the key's `effect`, does not fit the target; the Nuxt UI picker shows the source type with a "needs conversion" (or "no conversion fits") badge. The list is still not filtered by type.
- 2cc6e9e: Hint an `effect` conversion when a key outside an array iteration is mapped to a source of another type. Add `typeMismatchHint` in core and `typeMismatch` on the Vue editor; the Nuxt UI key row offers the conversions that would fit.
- 1af067a: Reject mappings that read a source array item field unless the target path has an array ancestor. Whole-array to whole-array mappings stay valid.
- d25add0: Lay out `TransformEditor` in two rows: the source schema and the mapping editor (target key tree) side by side on top, and three columns below for the source JSON, the transform document, and the transform result. The sample source is edited in the Source JSON column and emitted as `update:sampleSource`. Narrow screens stack the panels and columns in the same order.
- 1d72518: Keep the scope select of a target key inside an array switchable after a `from` is picked. Switching the scope clears the key's `from` (and an array node's item `keys`), keeps its `effect`, and removes the node when nothing is left. `@jse-transform/core` adds `switchScope`; `@jse-transform/vue` exposes it as `editor.switchScope`.
- 772b786: Replace the mappings list with a hierarchical keys transform document and execute nested arrays, flatten, effects, and missing-value errors.
- 44f3317: Edit the hierarchical keys document in Vue: pick or drag source fields onto target keys, choose scopes inside arrays, order effects, switch the target schema with confirmation, and preview executor errors.

### Patch Changes

- Updated dependencies [74bd0d2]
- Updated dependencies [e3cc9ba]
- Updated dependencies [008285f]
- Updated dependencies [a8df572]
- Updated dependencies [af86a99]
- Updated dependencies [152fd46]
- Updated dependencies [64a8685]
- Updated dependencies [2cc6e9e]
- Updated dependencies [1af067a]
- Updated dependencies [1d72518]
- Updated dependencies [772b786]
- Updated dependencies [44f3317]
  - @jse-transform/core@0.2.0
  - @jse-transform/vue@0.2.0
