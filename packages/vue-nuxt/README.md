# `@jse-transform/vue-nuxt`

面向 Vue 的 **Nuxt UI 风格** renderer set 与默认主题，以及包装后的 `TransformEditor`。角色与 [`@jse-editor/vue-nuxt`](https://www.npmjs.com/package/@jse-editor/vue-nuxt) 相同：提供默认可映射界面，**不是**独立 Nuxt 应用壳。

不要求宿主是 Nuxt 应用；peer 为 `vue >= 3.4`。`@jse-transform/core` 与 `@jse-transform/vue` 不依赖 Nuxt UI。

自己绘制可拖拽源树和可放置目标树。仅在用户编辑源或目标 **schema 结构** 时打开 `@jse-editor/vue-nuxt`。

## 安装

```bash
pnpm add @jse-transform/vue @jse-transform/vue-nuxt vue
```

入口会 side-effect 引入样式；也可显式：

```ts
import "@jse-transform/vue-nuxt/styles.css";
// 另有：./tokens.css · ./nuxtui.css
```

## 最短用法

```vue
<script setup lang="ts">
import { ref } from "vue";
import { TransformEditor, type JSONSchema } from "@jse-transform/vue-nuxt";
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
</script>

<template>
  <TransformEditor
    :source-schema="sourceSchema"
    :target-schema="targetSchema"
    @update:source-schema="sourceSchema = $event"
    @update:target-schema="targetSchema = $event"
  />
</template>
```

把源字段拖到目标字段，或在目标字段上挑选源字段。两侧类型不匹配时，编辑器拒绝这次选择并提示类型不匹配。映射保存在独立变换文档中。
