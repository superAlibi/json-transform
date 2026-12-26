# AGENTS.md

短入口：读这里拿地图，再按需打开 ADR / Spec。不要把长规范复制进本文件。

## 文档地图

| 路径 | 回答什么 |
| --- | --- |
| [`docs/README.md`](./docs/README.md) | 文档怎么组织 |
| [`docs/usage.md`](./docs/usage.md) | Vue 安装与接入 |
| [`docs/architecture.md`](./docs/architecture.md) | 包拓扑与分层 |
| [`docs/adr/`](./docs/adr/) | **为什么**这样定 |
| [`docs/specs/`](./docs/specs/) | **系统现在怎样表现** |
| [`docs/publishing.md`](./docs/publishing.md) | npm 与 Changesets |
| [`apps/docs`](./apps/docs) | 私有 Vue 演示（**不发布**） |

组织原则：**ADR = 决策记忆，Spec = 当前真相，AGENTS.md = 路由**。

## 包与命令

```text
@jse-transform/core → @jse-transform/vue → @jse-transform/vue-nuxt
packages/react · packages/react-shadcn · packages/solid   # README 占位
apps/docs                                               # private
```

```bash
pnpm test
pnpm typecheck
pnpm --filter @jse-transform/core build && pnpm --filter @jse-transform/vue build && pnpm --filter @jse-transform/vue-nuxt build
pnpm docs                 # http://0.0.0.0:4330
pnpm changeset
pnpm version-packages
pnpm release              # 仅 packages/** build + publish
```

当前阶段只做 Vue。源 / 目标 schema 结构编辑依赖已发布的 `@jse-editor/*`，不要复制 json-schema-editor 源码，也不要改那个仓库。

## 硬约束

- 映射写在独立变换文档里，不得写入 schema 的 `ui:*`。
- 变换文档的 `from` / `scope` 用 JSON Forms 指针。schema 树内部仍可用结构化段（`property` / `items`），不要把编辑器 UI 的 `string[]` 当唯一路径。
- `@jse-transform/core` 无框架依赖；`@jse-transform/vue` 无 UI kit。二者都不依赖 Nuxt UI。
- `@jse-transform/vue-nuxt` 是 Nuxt UI renderer set 与默认主题（对齐 `@jse-editor/vue-nuxt`），宿主可以是普通 Vue，不是独立 Nuxt 应用壳。
- 映射拖放发生在本仓自己的源树 / 目标树上。不要把 DnD 放到 schema 编辑器属性行。
- `@jse-transform/vue-nuxt` 只在编辑 schema **结构** 时打开 `@jse-editor/vue-nuxt`。
- 可发布包产物为 bundless ESM-only。`apps/docs` 保持 private。
- 新增架构决策：先 ADR，再 Spec，再改代码。
