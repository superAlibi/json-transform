# JSON Transform

Visual editor for mapping one JSON Schema structure onto another.

The transform document is a hierarchical `keys` AST. `@jse-transform/core` executes that document. Source and target **schema structure** editing reuses published [`@jse-editor`](https://github.com/superAlibi/json-schema-editor) packages. Mapping data stays in a separate transform document and is never written into schema `ui:*` fields. Vue drag writing of the keys document comes later.

## Packages

| Package | Description |
| --- | --- |
| [`@jse-transform/core`](./packages/core) | Hierarchical keys transform document, JSON Forms pointers, and `applyTransform`. No framework. |
| [`@jse-transform/vue`](./packages/vue) | Vue binding, transform store, drag/pick state. No UI kit. |
| [`@jse-transform/vue-nuxt`](./packages/vue-nuxt) | Nuxt UI renderer set, default theme, and `TransformEditor`. Works in plain Vue. Own mapping trees; opens `@jse-editor/vue-nuxt` only to edit schema structure. |
| `packages/react` | Reserved. |
| `packages/react-shadcn` | Reserved. |
| `packages/solid` | Reserved. |
| [`apps/docs`](./apps/docs) | Private playground. Not published. |

## Current stage

- Hierarchical `keys` transform document
- Nested arrays, flatten, ancestor-object reads, and built-in `effect` functions
- Target schema always exists; missing values fail the run
- Vue editor draws schema trees; keys drag editing is a later change
- Host-controlled i18n: built-in English (default) and Simplified Chinese via `locale` / `messages`; executor errors carry stable error codes

## Run the editor

```bash
pnpm install
pnpm docs       # http://0.0.0.0:4330
```

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

See [`docs/usage.md`](./docs/usage.md) and [`AGENTS.md`](./AGENTS.md).

## License

MIT — see [`LICENSE`](./LICENSE).
