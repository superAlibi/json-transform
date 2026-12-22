# ADR-0001: Keep mappings in a separate transform document

## Status

Accepted

## Context

产品要编辑「源 JSON Schema 结构 → 目标 JSON Schema 结构」的映射。json-schema-editor 明确不做业务字段映射，且 store 产出的 schema 不得带 `ui:*`。若把 mapping 写进 schema，会污染结构编辑、破坏与 `@jse-editor` 的边界。

## Decision

1. 映射保存在独立的 **transform document**（`@jse-transform/core`）。
2. 源 / 目标 schema 仍是标准 JSON Schema。
3. 禁止把 mapping 写入 schema 的 `ui:*` 或任何路径级 UI schema。
4. Schema 结构编辑继续走 `@jse-editor`；变换 store 与 schema store 分离。

## Consequences

- 宿主分别持有两份 schema 和一份变换文档。
- Schema 字段改名或删除后，变换层按路径校验标出失效 mapping，不静默改文档。
