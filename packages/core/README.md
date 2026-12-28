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

`filter` 的条件写在 `body` 里：`body` 是若干条件组的 `and` / `or`，每组是若干条件的 `and` / `or`，组不嵌套。条件左边是源字段（`scope` + `from`），右边是常量或另一个源字段；`in` / `notIn` 只比常量（[ADR-0021](../../docs/adr/0021-filter-condition-groups.md)）：

```json
{
  "name": "filter",
  "body": {
    "name": "and",
    "params": [
      {
        "name": "and",
        "params": [
          {
            "name": "eq",
            "params": [{ "scope": "#/properties/addresses/items", "from": "#/properties/label" }, "home"]
          }
        ]
      }
    ]
  }
}
```

旧的 `params` 写法仍可执行，但已弃用。

## 错误码与国际化

执行失败抛出 `TransformError`，带稳定错误码 `code` 与参数 `params`；`reason` 仍是英文原因，`field` / `expected` 不变。宿主可按错误码翻译：

```ts
import { TransformError, translateTransformError } from "@jse-transform/core";

if (error instanceof TransformError) {
  error.code; // "MISSING_SOURCE_VALUE"
  translateTransformError(error, { locale: "zh-CN" }); // "缺少源数据值"
}
```

文案由宿主控制，不引入 i18n 框架：内置 `en`（默认）与 `zh-CN`，`registerLocale` 注册新语言，`createTranslator({ locale, messages })` 返回 `t(key, params)`。编辑模型的拒绝原因与提示在英文 `reason` 外带 `message`（键 + 参数）。见 [i18n spec](../../docs/specs/i18n.md)。
