# ADR-0016: Mapping row above a three-column data row

## Status

Accepted

Supersedes ADR-0013. Refines the layout of ADR-0012 decision 8. Mapping semantics, the root `from` list of ADR-0014, the `effect` conversion hint of ADR-0015, the document shape, and the executor are unchanged.

## Context

ADR-0013 put the source tree and the target key tree into one "Original structure" column, next to the transform document and the transform result. The user corrected the requirement: the mapping area must keep the two-panel row it had before ADR-0013 (source schema on the left, target key tree on the right), because squeezing both trees into one column of three left too little room for scope, `from`, and `effect` controls. The columns the user wants are for the data: the source JSON, the transform document, and the transform result, so the input, the mapping it is read through, and the output sit side by side.

Under ADR-0013 the sample source was a host control outside `TransformEditor`, so the source JSON could not be one of the editor's columns.

## Decision

1. `TransformEditor` MUST render two rows, top to bottom:
   1. **Mapping row**: the source schema panel (source field tree, or the source structure editor) on the left, and the mapping editor panel (target key tree, target schema dropdown, or the target structure editor) on the right. This row keeps the panels, headings, and proportions it had before ADR-0013.
   2. **Data row**: three labeled columns, in this order:
      1. **Source JSON**: the sample source as editable JSON text.
      2. **Transform document**: the current hierarchical `keys` document, with stale mapping issues.
      3. **Transform result**: the executor preview, or the executor error with its reason, field, and expected value.
2. The sample source MUST be edited in the Source JSON column. Valid JSON MUST be emitted as `update:sampleSource`; the `sampleSource` prop seeds and updates the text. Text that does not parse MUST NOT be emitted, and the Transform result column MUST say that the source JSON is invalid instead of showing a preview.
3. On a narrow screen both rows MAY stack: the mapping panels one above the other, then the three data columns in the same order.
4. Host controls other than the sample source (validation hook toggles, event logs) stay outside `TransformEditor`; a host MAY place them below the editor.

## Consequences

- `jst-columns` / `jst-structure` and `data-jst-column="structure"` are removed. The mapping row is `jst-boards` again (`data-jst-row="mapping"`); the data row is `jst-outputs` (`data-jst-row="data"`) with `data-jst-column="source" | "document" | "result"`.
- `TransformEditor` gains the `update:sampleSource` event, so a host binds the sample with `v-model:sample-source`. A host that passes `sample-source` without listening still gets the preview of the edited text.
- The document and the result are no longer next to the target key tree; they sit right below it, next to the source JSON they are computed from.
