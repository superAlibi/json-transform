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
