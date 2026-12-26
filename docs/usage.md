# Usage (Vue)

当前阶段只提供 Vue。应用最短路径：安装 `@jse-transform/vue` + `@jse-transform/vue-nuxt`。`@jse-transform/vue-nuxt` 是 Nuxt UI 默认主题，可在普通 Vue 应用中使用，不必创建 Nuxt 项目。

本阶段先落地执行器。Vue 拖放写入层级 `keys` 文档是后续工作。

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
  type TransformDocument,
} from "@jse-transform/vue-nuxt";
import "@jse-transform/vue-nuxt/styles.css";
import "@jse-editor/vue-nuxt/styles.css";

const sourceSchema = ref<JSONSchema>({
  type: "object",
  properties: { username: { type: "string" } },
});
const targetSchema = ref<JSONSchema>({
  type: "object",
  properties: { name: { type: "string" } },
});
const transform = ref<TransformDocument | undefined>(undefined);
</script>

<template>
  <TransformEditor
    :source-schema="sourceSchema"
    :target-schema="targetSchema"
    :transform="transform"
    @update:source-schema="sourceSchema = $event"
    @update:target-schema="targetSchema = $event"
    @update:transform="transform = $event"
  />
</template>
```

- 编辑器绘制源树和目标树。
- **Edit source schema** / **Edit target schema** 才打开 `@jse-editor/vue-nuxt`。
- 本阶段不通过拖放或挑选写入 `keys` 文档。

自组 UI 时只装 `@jse-transform/vue`，使用 `createVueTransformStore`。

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
