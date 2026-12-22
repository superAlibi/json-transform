# ADR-0005: Bundless ESM-only package output

## Status

Accepted

## Context

与 json-schema-editor 一致：现代工具链需要按文件 ESM 产物，不需要 CJS/UMD 双格式。

## Decision

1. 可发布包 `"type": "module"`，`exports` 只暴露 `import` / `types`（及 CSS 子路径）。
2. 纯 TS 包（`core`、`vue`）用 `tsc` emit。
3. 含 Vue SFC 的 `@jse-transform/vue-nuxt` 用 `unbuild` / `mkdist` 按文件 emit，再把相对 `.ts` 扩展名改写为 `.js`。
4. 不产出 CJS / UMD。

## Consequences

- 消费方需 ESM 解析。
- `@jse-transform/docs` 保持 private，不走这套发布产物。
