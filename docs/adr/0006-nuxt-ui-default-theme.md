# ADR-0006: Nuxt UI renderer set and default theme

## Status

Accepted

## Context

Vue 默认界面需要对齐 json-schema-editor 的包角色：框架绑定无 UI kit，默认可编辑 / 可映射外观放在独立的 `vue-nuxt` 包。有人可能把 `vue-nuxt` 理解成“用 Nuxt 做应用壳”。那会强迫宿主变成 Nuxt 应用，并与 `@jse-editor/vue-nuxt` 的集成方式不一致。

`@jse-editor/vue-nuxt` 用 Nuxt UI 对齐的 tokens 与控件外观实现默认主题，宿主可以是普通 Vue。

## Decision

1. `@jse-transform/vue-nuxt` 是 **Nuxt UI renderer set 与默认主题**，并导出包装后的 `TransformEditor`。
2. 主题通过 tokens、`nuxtui.css` 与本包 primitives（button / select / badge / card）实现，视觉对齐 Nuxt UI。
3. 发布包 MUST 能在普通 Vue 宿主中使用；MUST NOT 要求宿主是 Nuxt 应用，也 MUST NOT 做成独立 Nuxt 应用壳。
4. `@jse-transform/core` 与 `@jse-transform/vue` MUST 保持无 Nuxt UI 依赖。
5. 映射树仍由本包自己绘制；schema 结构编辑仍只在用户请求时打开 `@jse-editor/vue-nuxt`。

## Consequences

- 文档与 README 写明：安装 Vue 包即可，不必创建 Nuxt 项目。
- 宿主自组 UI 时只装 `@jse-transform/vue`。
- 样式子路径：`styles.css`、`tokens.css`、`nuxtui.css`。
