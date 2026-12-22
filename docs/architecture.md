# 架构指南

本仓库是独立的 JSON→JSON **变换编辑器**。源与目标各有一份 JSON Schema。用户把源字段映射到目标字段。Schema 结构编辑复用已发布的 `@jse-editor/*`，本仓不复制那个仓库的源码。

## 1. 工作区与包拓扑

```text
jse-transform-monorepo/
├── packages/
│   ├── core/            # @jse-transform/core
│   ├── vue/             # @jse-transform/vue
│   ├── vue-nuxt/        # @jse-transform/vue-nuxt — Nuxt UI renderer set + default theme
│   ├── react/           # 占位
│   ├── react-shadcn/    # 占位
│   └── solid/           # 占位
├── apps/
│   └── docs/            # private playground
└── docs/
```

依赖方向：

```text
@jse-editor/core (published)
        ▲
@jse-transform/core
        ▲
@jse-transform/vue
        ▲
@jse-transform/vue-nuxt  →  @jse-editor/vue-nuxt (published, schema structure editing only)
```

## 2. 运行时数据

- 源 schema、目标 schema：标准 JSON Schema，由宿主或编辑器持有。
- 变换文档：`@jse-transform/core` 自己的 store。Mappings 不进入 schema store，也不写入 `ui:*`。
- 读取源数组内部字段的 mapping，目标路径必须有 array 祖先；否则 core 判定无效且不执行。整段数组对整段数组仍然有效。见 [ADR-0007](./adr/0007-source-array-field-needs-target-array.md)。
- mapping 的源节点类型与目标节点类型必须兼容；不兼容则 core 判定无效。Vue 编辑器拒绝这次拖放或挑选，并提示类型不匹配。不做类型强制转换。见 [ADR-0008](./adr/0008-mapping-requires-compatible-types.md)。

## 3. 界面

`@jse-transform/vue-nuxt` 提供 Nuxt UI 风格默认主题与 `TransformEditor`，角色对齐 `@jse-editor/vue-nuxt`。宿主可以是普通 Vue，不必是 Nuxt 应用。`TransformEditor` 绘制自己的源树（可拖）和目标树（可 drop / 可挑选）。只有用户要改 schema 结构时，对应一侧才换成 `JsonSchemaEditor`。

## 4. 产物

可发布包为 bundless ESM-only。`apps/docs` 保持 private。
