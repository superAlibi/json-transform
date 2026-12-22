# ADR-0008: Mapping requires compatible source and target types

## Status

Accepted

## Context

映射把一个源节点的值复制到一个目标节点。若两侧 JSON Schema 类型不一致，复制会把字符串写进数字字段，或把对象写进标量字段。本阶段不做类型强制转换。

用户可以通过拖放，或在目标字段上挑选源字段，创建映射。两种手势必须遵守同一条类型规则。

已有的数组祖先规则（ADR-0007）继续有效：类型匹配不能替代 array 祖先检查。

## Decision

1. 一条 mapping 仅在源节点类型与目标节点类型兼容时有效。
2. 兼容规则：`string` 对 `string`，`number` 对 `number`，`integer` 对 `integer` 或 `number`，`boolean` 对 `boolean`，`object` 对 `object`，`array` 对 `array`。
3. 不做类型强制转换。`number` 映射到 `integer`、标量映射到结构类型、以及其它未列出的配对均无效。
4. `@jse-transform/core` 的 `validateMapping` / `validateDocument` 拒绝类型不兼容的 mapping；传入 schema 时 `applyTransform` 不执行该 mapping。
5. Vue 编辑器在拖放或挑选时若类型不匹配，MUST 拒绝这次选择，MUST NOT 写入 mapping，并展示类型不匹配。
6. 嵌套数组下标范围不在本决策内。

## Consequences

- `username`（string）→ `name`（string）有效；`age`（integer）→ `name`（string）无效。
- `age`（integer）→ `rating`（number）有效；`score`（number）→ `years`（integer）无效。
- 类型匹配的数组内部字段仍须满足 ADR-0007 的目标 array 祖先规则。
- 不改 json-schema-editor 仓库。
