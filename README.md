# JSON Transform

Visual editor for mapping one JSON Schema structure onto another.

Create a mapping by dragging a source field onto a target field, or by picking a source field on the target field. Source and target **schema structure** editing reuses published [`@jse-editor`](https://github.com/superAlibi/json-schema-editor) packages. Mapping data stays in a separate transform document and is never written into schema `ui:*` fields.

## Packages

| Package | Description |
| --- | --- |
| [`@jse-transform/core`](./packages/core) | Transform document, structured schema paths, path validation, `applyTransform`. No framework. |
| [`@jse-transform/vue`](./packages/vue) | Vue binding, transform store, drag/pick state. No UI kit. |
| [`@jse-transform/vue-nuxt`](./packages/vue-nuxt) | Nuxt UI renderer set, default theme, and `TransformEditor`. Works in plain Vue. Own mapping trees; opens `@jse-editor/vue-nuxt` only to edit schema structure. |
| `packages/react` | Reserved. |
| `packages/react-shadcn` | Reserved. |
| `packages/solid` | Reserved. |
| [`apps/docs`](./apps/docs) | Private playground. Not published. |

## First version

- Object properties and array item object fields
- Mapping kind: `copy`
- One inbound mapping per target field
- Fan-out from one source to many targets
- Both schema trees and the mapping list on screen
- Source and target field types must be compatible; mismatches are rejected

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
