# `@jse-transform/vue`

Vue 3 绑定：变换 store、拖放 / 挑选状态。**无 UI kit**。默认界面在 [`@jse-transform/vue-nuxt`](../vue-nuxt)。

Peer：`vue >= 3.4`。

## 安装

```bash
pnpm add @jse-transform/core @jse-transform/vue vue
```

自组界面时使用本包；要默认编辑器请再安装 `@jse-transform/vue-nuxt`。

## 国际化

`provideTransformI18n(() => ({ locale, messages }))` 为子组件提供语言，`useTransformI18n()` 取得响应式 `t`；没有祖先提供时用英文。`createTransformEditor` 与 `createTargetSchemaSwitch` 接受 `i18n: () => ({ locale, messages })`，`editor.lastRejection` 随语言切换。`useTransformPreview` 的错误带 `code` / `params`。见 [i18n spec](../../docs/specs/i18n.md)。
