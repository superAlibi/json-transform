---
"@jse-transform/core": minor
"@jse-transform/vue": minor
"@jse-transform/vue-nuxt": minor
---

Mark type mismatches in the `from` list of a target key outside an array iteration before a pick. `rootFieldOptions` attaches `typeMismatch` to each option whose type, after the key's `effect`, does not fit the target; the Nuxt UI picker shows the source type with a "needs conversion" (or "no conversion fits") badge. The list is still not filtered by type.
