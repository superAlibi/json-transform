# ADR-0004: Vue only in the first stage

## Status

Accepted

## Context

计划框架包括 React / Vue / Solid。json-schema-editor 当前已发布 Vue 与 React 包；Solid 仍是占位。本阶段只落地 Vue。

## Decision

1. 实现 `@jse-transform/core`、`@jse-transform/vue`、`@jse-transform/vue-nuxt`。
2. `packages/react`、`packages/react-shadcn`、`packages/solid` 只放 README 占位，不写实现、不发布。
3. Vue UI set 命名与 schema 编辑器对齐，继续叫 `vue-nuxt`（不要求宿主是 Nuxt）。

## Consequences

- Changesets `fixed` 组只包含三个 Vue 阶段可发布包。
- 以后加 React / Solid 时再开 ADR，不提前发明皮肤包名之外的实现。
