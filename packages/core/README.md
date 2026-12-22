# `@jse-transform/core`

框架无关的 JSON→JSON 变换领域层：变换文档、结构化 schema 路径、路径校验、以及按 mapping 执行的纯函数。不含 Vue / React。

映射数据保存在独立变换文档中，**不会**写入 JSON Schema 的 `ui:*` 字段。

## 安装

```bash
pnpm add @jse-transform/core
```

## 最短用法

```ts
import {
  applyTransform,
  createEmptyTransformDocument,
  createTransformStore,
  propertyPath,
} from "@jse-transform/core";

const store = createTransformStore(createEmptyTransformDocument());
store.addMapping({
  source: propertyPath("username"),
  target: propertyPath("name"),
});

const output = applyTransform({ username: "Ada" }, store.getSnapshot());
// { name: "Ada" }
```

路径使用结构化段：`{ kind: "property", name }` 与 `{ kind: "items" }`。数组元素字段必须带 `items` 段，不能沿用 schema 编辑器 UI 省略 `items` 的 `string[]` 路径。

若 mapping 的源路径穿过数组 `items`，目标路径必须至少有一个 array 祖先，否则 `validateMapping` 判定无效，`applyTransform` 不执行该 mapping。整段源数组映射到整段目标数组仍然有效。数组汇总不在本包当前范围内。

源节点类型与目标节点类型必须兼容：`string` 对 `string`，`number` 对 `number`，`integer` 对 `integer` 或 `number`，`boolean` 对 `boolean`，`object` 对 `object`，`array` 对 `array`。不兼容时 `validateMapping` 判定无效。传入源/目标 schema 时，`applyTransform` 不执行类型不匹配的 mapping。不做类型强制转换。
