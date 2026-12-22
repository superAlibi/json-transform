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

- 拖：把源字段拖到目标字段。
- 挑：在目标字段的选择器里选源字段。
- 源字段类型必须与目标字段类型兼容；不匹配时编辑器拒绝这次拖放或挑选，并提示类型不匹配。
- **Edit source schema** / **Edit target schema** 才打开 `@jse-editor/vue-nuxt`。映射主视图不使用 schema 编辑器属性行做拖放。

自组 UI 时只装 `@jse-transform/vue`，使用 `createVueTransformStore` 与 `createMappingInteraction`。

## 执行映射

```ts
import { applyTransform } from "@jse-transform/core";

applyTransform({ username: "Ada" }, transformDocument);
```
