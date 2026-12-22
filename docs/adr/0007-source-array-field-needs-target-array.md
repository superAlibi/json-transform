# ADR-0007: Source array fields require a target array ancestor

## Status

Accepted

## Context

映射可以把源数组元素里的字段读出来，例如 `addresses[].street`。这类值在源数据里是按数组逐项出现的。若目标路径上没有任何 array 祖先，执行时无法把多项源值写进一个标量目标字段。数组汇总（把多项收成一个值）是后续能力，本阶段不做。

整段源数组映射到整段目标数组是另一条规则：源路径停在数组节点本身，并不读取数组内部字段。目标数组节点自身已经能承接该数组，不必再套一层 array 祖先。

## Decision

1. 当映射的源路径穿过 array `items` 节点时，目标路径 MUST 至少有一个 array 祖先；否则 mapping 无效，MUST NOT 应用。
2. 整段源数组映射到整段目标数组仍然有效；目标数组自身即可，不要求目标路径再多一个 array 祖先。
3. 数组汇总不在本决策范围内，也不得靠把数组内部字段映射到无 array 祖先的目标来实现。
4. 该校验由 `@jse-transform/core` 的 `validateMapping` / `validateDocument` 执行；`applyTransform` 跳过无效 mapping。

## Consequences

- `addresses[].street` → `shipping[].line1` 有效；`addresses[].street` → `name` 无效。
- `addresses` → `shipping` 仍然有效。
- 编辑器映射列表通过现有 `validateDocument` 展示该无效原因；本阶段不改 schema 编辑器仓库。
