# 发布与版本（Changesets）

npm scope：`@jse-transform`。可发布包当前 **fixed** 同版本（见 `.changeset/config.json`）。

## 可发布包

| 包 | 备注 |
| --- | --- |
| `@jse-transform/core` | 领域层 |
| `@jse-transform/vue` | Vue 绑定（无内置 UI） |
| `@jse-transform/vue-nuxt` | Nuxt UI renderer set、默认主题 + `TransformEditor` |

## 绝不发布到 npm

| 包 / 项目 | 原因 |
| --- | --- |
| `@jse-transform/docs` | 演示站；`"private": true`；Changesets `ignore` |
| `jse-transform-monorepo` | 私有 workspace 根 |
| `packages/react` / `react-shadcn` / `solid` | 仅 README 占位，无 `package.json` |

`pnpm release` 只构建 `packages/**` 再 `changeset publish`。

用户可见变更在合并前增加 changeset：`pnpm changeset`。
