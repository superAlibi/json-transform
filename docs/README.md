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
| [`adr/`](./adr/) | 架构决策（含 [0006 Nuxt UI 默认主题](./adr/0006-nuxt-ui-default-theme.md)、[0007 源数组字段需要目标 array 祖先](./adr/0007-source-array-field-needs-target-array.md)、[0008 映射要求类型兼容](./adr/0008-mapping-requires-compatible-types.md)） |
| [`specs/`](./specs/) | 能力规格 |
| [`publishing.md`](./publishing.md) | npm / Changesets |

人读演示：[`apps/docs`](../apps/docs)（private，不发布）。

## 写新决策时

1. 在 `docs/adr/` 新增 `NNNN-slug.md`。
2. 若改变对外行为，同步 `docs/specs/*.md`。
3. 需要时在 `AGENTS.md` / `architecture.md` 加一行指针。
