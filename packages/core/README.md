# `@jse-transform/core`

框架无关的 JSON→JSON 变换领域层：层级 `keys` 变换文档、JSON Forms 指针、以及执行器。不含 Vue / React。

映射数据保存在独立变换文档中，**不会**写入 JSON Schema 的 `ui:*` 字段。

## 安装

```bash
pnpm add @jse-transform/core
```

## 最短用法

```ts
import { applyTransform } from "@jse-transform/core";

const output = await applyTransform(
  { username: "Ada", email: "ada@example.com" },
  {
    kind: "transform",
    version: 1,
    keys: { name: { from: "#/properties/username" } },
  },
  {
    sourceSchema: {
      type: "object",
      properties: { username: { type: "string" }, email: { type: "string" } },
    },
    targetSchema: {
      type: "object",
      properties: { name: { type: "string" } },
    },
  },
);
// { name: "Ada" }
```

不声明 `keys` 表示直接 copy。声明了 `keys` 时，结果只包含这些 key。

没有 `scope` 时，`from` 是从源 schema 根写起的完整指针。有 `scope` 时，去掉 `from` 开头的 `#/` 再接到 `scope` 后。

`applyTransform` 必须拿到源 schema。省略目标 schema 时，默认使用源 schema 的克隆。缺少数值、缺少可选数组或空数组会失败，错误写明原因、字段和期望值。源 JSON 校验 hook 可选；传入后必须返回结果，结果可以是异步的。

`filter` 只作用于数组节点本身。迭代内部的原子 key 不能使用 `filter`。
