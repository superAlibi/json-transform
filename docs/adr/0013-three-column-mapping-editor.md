# ADR-0013: Three-column mapping editor layout

## Status

Accepted

Refines the layout of ADR-0012 decision 8. Mapping semantics, the document shape, and the executor are unchanged.

## Context

`TransformEditor` showed the source tree and the target key tree in one row, with the transform document and the result preview in a second row below. The user asked for three columns: the original structure, the transform document, and the transform result. With the old layout the document and the result scrolled out of view while the user mapped keys, so the effect of a mapping was not visible next to the mapping itself.

## Decision

1. On a wide screen `TransformEditor` MUST render one row of three labeled columns, in this order:
   1. **Original structure**: the source field tree and the target key tree that follows the target schema. Mapping (drag, pick, scope, `effect`) and schema structure editing stay in this column.
   2. **Transform document**: the current hierarchical `keys` document, with stale mapping issues.
   3. **Transform result**: the executor preview, or the executor error with its reason, field, and expected value.
2. On a narrow screen the three columns MAY stack in the same order.
3. The host's own controls (sample source, options) stay outside `TransformEditor`; a host MAY place them below the three columns.

## Consequences

- The previous two-row layout (`jst-boards` / `jst-outputs`) is replaced by `jst-columns`. Each column carries `data-jst-column="structure" | "document" | "result"`.
- The first column is the widest, because target key rows carry scope, `from`, and `effect` controls. The source and target trees sit side by side inside it when it is wide enough, and stack otherwise.
