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
- 变换文档：`@jse-transform/core` 自己的 store。文档是层级 `keys` AST，不进入 schema store，也不写入 `ui:*`。见 [ADR-0009](./adr/0009-hierarchical-keys-transform-document.md)。
- 读取源数组内部字段时，目标必须有 array 祖先。整段数组对整段数组仍然有效。见 [ADR-0007](./adr/0007-source-array-field-needs-target-array.md)。
- 源节点类型与目标节点类型必须兼容。不做隐式强制转换。需要转换时只使用文档里的 `effect` 函数。见 [ADR-0008](./adr/0008-mapping-requires-compatible-types.md) 与 [ADR-0011](./adr/0011-effect-functions-and-unspecified-filter-handoff.md)。
- 执行器始终使用源 schema 与目标 schema。缺字段、缺少数组或空数组直接失败。源 JSON 校验是可选 hook。见 [ADR-0010](./adr/0010-executor-schemas-and-missing-values.md)。

## 3. 界面

`@jse-transform/vue-nuxt` 提供 Nuxt UI 风格默认主题与 `TransformEditor`，角色对齐 `@jse-editor/vue-nuxt`。宿主可以是普通 Vue，不必是 Nuxt 应用。`TransformEditor` 绘制自己的源树（可拖）和目标键树（可 drop / 可挑选）。只有用户要改 schema 结构时，对应一侧才换成 `JsonSchemaEditor`。

编辑规则分三层，见 [ADR-0012](./adr/0012-vue-mapping-editor.md)：

- `@jse-transform/core` 的 `editor` 模块：目标键树、可选 `scope` 列表、兼容字段、写入文档、切换后的适配清理。
- `@jse-transform/vue`：把上面的规则包成响应式 composable（编辑器、拖放 / 挑选交互、目标 schema 切换、预览）。
- `@jse-transform/vue-nuxt`：只负责绘制与主题。

文案由宿主控制，见 [ADR-0020](./adr/0020-i18n-external-control.md)：`@jse-transform/core` 的 `i18n` 模块是纯函数（文案目录、`registerLocale`、`createTranslator`），编辑规则返回英文 `reason` 和可翻译的 `message`，执行器错误带稳定错误码；`@jse-transform/vue` 用 `provideTransformI18n` / `useTransformI18n` 把语言传给组件；`@jse-transform/vue-nuxt` 的 `TransformEditor` 接受 `locale` / `messages`。

## 4. 产物

可发布包为 bundless ESM-only。`apps/docs` 保持 private。
