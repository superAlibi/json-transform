# Docs

对人机协作，本仓库采用与 json-schema-editor 相同的薄组合：

1. **ADR** — 冻结为什么这样定；接受后不改写，只被新 ADR supersede。
2. **Spec** — 描述系统现在必须满足什么。
3. **AGENTS.md** — 薄路由。

## 目录

| 路径 | 内容 |
| --- | --- |
| [`usage.md`](./usage.md) | Vue 安装与接入 |
| [`architecture.md`](./architecture.md) | 包拓扑 |
| [`adr/`](./adr/) | 架构决策（含 [0006 Nuxt UI 默认主题](./adr/0006-nuxt-ui-default-theme.md)、[0007 源数组字段需要目标 array 祖先](./adr/0007-source-array-field-needs-target-array.md)、[0008 映射要求类型兼容](./adr/0008-mapping-requires-compatible-types.md)、[0009 层级 keys 变换文档](./adr/0009-hierarchical-keys-transform-document.md)、[0010 执行器 schema 与缺失值](./adr/0010-executor-schemas-and-missing-values.md)、[0011 effect 与未规定的 filter 交接](./adr/0011-effect-functions-and-unspecified-filter-handoff.md)、[0012 Vue 映射编辑器](./adr/0012-vue-mapping-editor.md)、[0013 三栏映射编辑器](./adr/0013-three-column-mapping-editor.md)（已被 0016 取代）、[0014 根 from 列表不按类型过滤](./adr/0014-root-from-list-without-type-match.md)、[0015 effect 转换后再检查类型](./adr/0015-type-check-after-effect-conversion.md)、[0016 映射行在上、三栏数据行在下](./adr/0016-stacked-mapping-editor-layout.md)、[0017 根 from 列表预先标记类型不同](./adr/0017-mark-type-mismatch-in-root-from-list.md)、[0018 切换 scope 清空 from](./adr/0018-switch-scope-clears-from.md)、[0019 数组迭代内 from 列表不按类型过滤](./adr/0019-iteration-from-list-without-type-match.md)、[0020 国际化由宿主控制、执行器错误带稳定错误码](./adr/0020-i18n-external-control.md)、[0021 filter 使用条件树与逻辑组](./adr/0021-filter-condition-groups.md)（Proposed）） |
| [`specs/`](./specs/) | 能力规格（含 [i18n 与错误码](./specs/i18n.md)） |
| [`publishing.md`](./publishing.md) | npm / Changesets |

人读演示：[`apps/docs`](../apps/docs)（private，不发布）。

## 写新决策时

1. 在 `docs/adr/` 新增 `NNNN-slug.md`。
2. 若改变对外行为，同步 `docs/specs/*.md`。
3. 需要时在 `AGENTS.md` / `architecture.md` 加一行指针。
