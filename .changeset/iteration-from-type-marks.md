---
"@jse-transform/core": minor
"@jse-transform/vue": minor
"@jse-transform/vue-nuxt": minor
---

List every source field under the chosen scope in the `from` list of a target key inside an array iteration, without a type filter. Options whose type does not fit carry the "needs conversion" / "no conversion fits" mark, a mismatched pick or drop is accepted, and the key row shows the `effect` conversion hint. `@jse-transform/core` adds `markedFieldOptions`; target array and group nodes still need a source array. The executor still checks the type after the `effect` conversions.
