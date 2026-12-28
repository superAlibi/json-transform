---
"@jse-transform/core": minor
"@jse-transform/vue": minor
"@jse-transform/vue-nuxt": minor
---

Keep the scope select of a target key inside an array switchable after a `from` is picked. Switching the scope clears the key's `from` (and an array node's item `keys`), keeps its `effect`, and removes the node when nothing is left. `@jse-transform/core` adds `switchScope`; `@jse-transform/vue` exposes it as `editor.switchScope`.
