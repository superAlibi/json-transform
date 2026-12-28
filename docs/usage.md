# Usage (Vue)

当前阶段只提供 Vue。应用最短路径：安装 `@jse-transform/vue` + `@jse-transform/vue-nuxt`。`@jse-transform/vue-nuxt` 是 Nuxt UI 默认主题，可在普通 Vue 应用中使用，不必创建 Nuxt 项目。

## 安装

```bash
pnpm add @jse-transform/vue @jse-transform/vue-nuxt vue
```

结构编辑依赖的 `@jse-editor/vue-nuxt` 由 `@jse-transform/vue-nuxt` 带入。

## TransformEditor

```vue
<script setup lang="ts">
import { ref } from "vue";
import {
  TransformEditor,
  type JSONSchema,
  type TargetSchemaOption,
  type TransformDocument,
  type ValidateSourceHook,
} from "@jse-transform/vue-nuxt";
import "@jse-transform/vue-nuxt/styles.css";
import "@jse-editor/vue-nuxt/styles.css";

const sourceSchema = ref<JSONSchema>({
  type: "object",
  properties: { username: { type: "string" } },
});
const targetOptions: TargetSchemaOption[] = [
  { id: "profile", label: "Profile", schema: { type: "object", properties: { name: { type: "string" } } } },
];
const targetSchema = ref<JSONSchema>(targetOptions[0].schema);
const transform = ref<TransformDocument | undefined>(undefined);
const sampleSource = ref<unknown>({ username: "Ada" });
const validateSource: ValidateSourceHook = async (source) => ({ ok: source !== null });
</script>

<template>
  <TransformEditor
    v-model:source-schema="sourceSchema"
    v-model:target-schema="targetSchema"
    v-model:transform="transform"
    :target-schema-options="targetOptions"
    v-model:sample-source="sampleSource"
    :validate-source="validateSource"
  />
</template>
```

| Prop / 事件 | 作用 |
| --- | --- |
| `v-model:target-schema` | 当前目标 schema。省略时默认克隆源 schema，并在挂载时 emit |
| `target-schema-options` | 宿主提供的目标 schema 列表，下拉切换；默认追加一项源 schema 克隆（`include-source-clone=false` 关闭） |
| `confirm-target-schema-change` | 切换前确认 hook，收到将被清掉的映射；省略时使用内置确认框 |
| `@target-schema-change` | 切换完成后通知 `{ schema, optionId, cleared }` |
| `v-model:transform` | 层级 `keys` 变换文档 |
| `v-model:sample-source` | 预览用源 JSON；在编辑器下方 **Source JSON** 栏编辑，合法 JSON 才 emit |
| `validate-source` | 可选源 JSON 校验 hook；传入时必须返回结果，可以是 Promise |
| `locale` | 界面语言，内置 `en`（默认）与 `zh-CN`；也接受 `registerLocale` 注册的语言 |
| `messages` | 覆盖部分文案的 `MessageOverrides`，叠在 `locale` 的文案之上 |

- 上面一行：左边源 schema（源字段树），右边映射编辑器（目标 key 树）。下面一行三栏：源 JSON、转换文档、转换结果。窄屏按同样顺序上下叠放。
- 左侧源字段树可拖到右侧目标键上，也可在目标键上挑选 `from`。数组内部先选 `scope`，只列出类型兼容的字段。
- 目标键顺着目标 schema 分层；`effect` 可增加并拖动排序。`filter` 只出现在数组节点上，按条件组编辑：每行是「源字段 + 比较符 + 常量 / 枚举值 / 另一个源字段」，组内与组间都可选 `and` / `or`。
- 切换目标 schema 后不再适配的映射会被清掉。
- 预览显示执行器错误的原因（按当前语言翻译）、稳定错误码、字段与期望值。
- **Edit source schema** / **Edit target schema** 才打开 `@jse-editor/vue-nuxt`。

规则见 [mapping-editor spec](./specs/mapping-editor.md) 与 [ADR-0012](./adr/0012-vue-mapping-editor.md)。

自组 UI 时只装 `@jse-transform/vue`，使用 `createVueTransformStore`、`createTransformEditor`、`createMappingInteraction`、`createTargetSchemaSwitch` 与 `useTransformPreview`。

## 国际化

文案由宿主控制，不依赖 i18n 框架（[ADR-0020](./adr/0020-i18n-external-control.md)，规则见 [i18n spec](./specs/i18n.md)）。内置 `en`（默认）与 `zh-CN`，`zh` 等同 `zh-CN`。

```vue
<TransformEditor locale="zh-CN" :messages="{ 'editor.title': '字段映射' }" />
```

- 只改几条文案：传 `messages`，键见 `en` 目录（`@jse-transform/core` 导出）。
- 新增语言：挂载前调用 `registerLocale("ja", { ... })`，缺的键回落到英文；再传 `locale="ja"`。
- 不传 `locale` / `messages` 时，`TransformEditor` 沿用祖先 `provideTransformI18n` 的语言，否则用英文。
- `TransformEditor` 把语言传给结构编辑器 `@jse-editor/vue-nuxt`（`zh-CN` 传为 `zh`）。
- 自组 UI：`provideTransformI18n(() => ({ locale }))` 提供语言，组件里 `const { t } = useTransformI18n()`；`createTransformEditor` / `createTargetSchemaSwitch` 接受 `i18n: () => ({ locale })`。
- 编辑模型的拒绝原因、类型不符提示、清除原因在英文 `reason` 之外带 `message`（键 + 参数），用 `t(message)` 显示。
- JSON Schema 类型名、effect 函数名、schema 标题与用户数据不翻译。

## 执行变换

```ts
import { applyTransform } from "@jse-transform/core";

const output = await applyTransform(
  { username: "Ada" },
  {
    kind: "transform",
    version: 1,
    keys: { name: { from: "#/properties/username" } },
  },
  {
    sourceSchema: { type: "object", properties: { username: { type: "string" } } },
    targetSchema: { type: "object", properties: { name: { type: "string" } } },
  },
);
```

执行失败时抛出 `TransformError`：`code` 是稳定错误码（列表见 [i18n spec](./specs/i18n.md#executor-error-codes)），`params` 是拼进原因的参数，`reason` 是英文原因，`field` / `expected` 不变。宿主按错误码翻译：

```ts
import { TransformError, translateTransformError } from "@jse-transform/core";

try {
  await applyTransform(source, document, options);
} catch (error) {
  if (error instanceof TransformError) {
    console.log(error.code); // "MISSING_SOURCE_VALUE"
    console.log(translateTransformError(error, { locale: "zh-CN" })); // "缺少源数据值"
  }
}
```
