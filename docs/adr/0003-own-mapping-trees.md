# ADR-0003: Draw mapping trees outside the schema editor

## Status

Accepted

## Context

`@jse-editor` 没有拖放、drop target 或选中属性事件。把 DnD 做进正在编辑 schema 的属性行，会和改名、删除、展开抢手势。`readOnly` 仍是 schema 编辑器外观，不是映射画布。

## Decision

1. `@jse-transform/vue-nuxt` 自己绘制可拖拽源树和可放置目标树。
2. 目标字段同时提供挑选源字段的控件。
3. 仅当用户编辑源或目标 **schema 结构** 时，才打开 `@jse-editor/vue-nuxt` 的 `JsonSchemaEditor`。
4. 不在 schema 编辑器属性行上做映射拖放。
5. 打开结构编辑时，每一侧的 `JsonSchemaEditor` 自己 provide store / renderers；变换壳不在两棵树之上预先 provide 编辑器 registry。

## Consequences

- 映射主视图是只读结构树 + 映射手势。
- 结构编辑是单独会话；结束后映射树按新 schema 重绘，失效 mapping 由校验标出。
