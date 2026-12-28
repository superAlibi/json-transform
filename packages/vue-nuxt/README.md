# `@jse-transform/vue-nuxt`

面向 Vue 的 **Nuxt UI 风格** renderer set 与默认主题，以及包装后的 `TransformEditor`。角色与 [`@jse-editor/vue-nuxt`](https://www.npmjs.com/package/@jse-editor/vue-nuxt) 相同：提供默认可映射界面，**不是**独立 Nuxt 应用壳。

不要求宿主是 Nuxt 应用；peer 为 `vue >= 3.4`。`@jse-transform/core` 与 `@jse-transform/vue` 不依赖 Nuxt UI。

自己绘制源树和目标树。仅在用户编辑源或目标 **schema 结构** 时打开 `@jse-editor/vue-nuxt`。本阶段不通过拖放写入层级 `keys` 文档。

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

编辑器分上下两行，窄屏按同样顺序上下叠放：

- **上面一行**：左边源 schema（源字段树），右边映射编辑器（按目标 schema 绘制的目标 key 树）。拖放、挑选、scope 与 `effect` 都在这一行完成。
- **下面一行三栏**：
  1. **Source JSON（源 JSON）**：样例源，可直接编辑；合法 JSON 通过 `update:sampleSource` 发出（`v-model:sample-source`）。
  2. **Transform document（转换文档）**：当前层级 `keys` 文档。
  3. **Transform result（转换结果）**：执行预览，或带原因、错误码、字段、期望值的执行错误。

映射保存在独立变换文档中。样例源以外的宿主控件放在编辑器之外。

## 语言

界面默认英文。传 `locale="zh-CN"` 切到简体中文，传 `messages` 覆盖个别文案；`registerLocale` 注册的语言也可用。语言同时传给结构编辑器 `@jse-editor/vue-nuxt`。

```vue
<TransformEditor locale="zh-CN" :messages="{ 'editor.title': '字段映射' }" />
```
