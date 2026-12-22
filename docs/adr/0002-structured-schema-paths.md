# ADR-0002: Structured schema paths with explicit array items

## Status

Accepted

## Context

`@jse-editor` 可视化路径是 `string[]` 属性名，数组元素字段**省略** `items` 段。`getAtPath` 不钻入 `items`，`navigateToPath` 会钻入。若变换校验沿用 UI 路径或 `getAtPath`，数组字段会误判。

## Decision

1. 变换文档路径使用结构化段：`{ kind: "property", name }` 与 `{ kind: "items" }`。
2. 第一版只支持 object `properties` 与 array `items` 下的对象字段。
3. `$ref`、combinator、`prefixItems` 留作后续缺口。
4. 路径校验由 `@jse-transform/core` 自己 walk schema，不把 `@jse-editor/core` 的 `getAtPath` 当唯一解析器。

## Consequences

- 数组元素字段路径形如 `addresses` → `items` → `street`。
- 显示格式可用 `addresses[].street`，但存储不用点号拼接当唯一 id。
