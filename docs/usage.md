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

- 上面一行：左边源 schema（源字段树），右边映射编辑器（目标 key 树）。下面一行三栏：源 JSON、转换文档、转换结果。窄屏按同样顺序上下叠放。
- 左侧源字段树可拖到右侧目标键上，也可在目标键上挑选 `from`。数组内部先选 `scope`，只列出类型兼容的字段。
- 目标键顺着目标 schema 分层；`effect` 可增加并拖动排序。`filter` 只出现在数组节点上。
- 切换目标 schema 后不再适配的映射会被清掉。
- 预览显示执行器错误的原因、字段与期望值。
- **Edit source schema** / **Edit target schema** 才打开 `@jse-editor/vue-nuxt`。

规则见 [mapping-editor spec](./specs/mapping-editor.md) 与 [ADR-0012](./adr/0012-vue-mapping-editor.md)。

自组 UI 时只装 `@jse-transform/vue`，使用 `createVueTransformStore`、`createTransformEditor`、`createMappingInteraction`、`createTargetSchemaSwitch` 与 `useTransformPreview`。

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
