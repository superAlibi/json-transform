---
"@jse-transform/core": minor
"@jse-transform/vue": minor
"@jse-transform/vue-nuxt": minor
---

`filter` takes a `body` of condition groups (ADR-0021): `and` / `or` over groups, `and` / `or` over conditions in a group, and conditions `eq` / `neq` / `gt` / `gte` / `lt` / `lte` / `in` / `notIn` whose left side is a source field and whose right side is a constant, an enum value or another source field. Groups do not nest.

- core: `EffectItem` is now `EffectCall | FilterEffect`; narrow with `isFilterEffect` before reading `params`. New body edit helpers, 12 new error codes, and `filter.*` messages. The old `params` filter still runs and is deprecated.
- vue: `addEffect(keyPath, "filter")` writes the body form; new `setFilterBody` and `convertLegacyFilter`.
- vue-nuxt: the effect list edits a filter as groups of condition rows, and offers to convert an old `params` filter.
