<script setup lang="ts">
import {
  formatPath,
  type JSONSchema,
  listMappablePaths,
  pathKey,
  pathsEqual,
  type SchemaPath,
  type SchemaTreeNode as SchemaTreeNodeModel,
} from "@jse-transform/core";
import { useMappingInteraction, useTransformStore } from "@jse-transform/vue";
import { computed } from "vue";
import SchemaTreeNode from "./SchemaTreeNode.vue";
import JstBadge from "./ui/JstBadge.vue";
import JstSelect from "./ui/JstSelect.vue";

const props = defineProps<{
  node: SchemaTreeNodeModel;
  side: "source" | "target";
  sourceSchema: JSONSchema;
}>();

const store = useTransformStore();
const interaction = useMappingInteraction();

const mapping = computed(() => {
  void store.document.value;
  return props.side === "target" ? store.getMappingForTarget(props.node.path) : undefined;
});

const sourceOptions = computed(() => listMappablePaths(props.sourceSchema));

const isHover = computed(
  () =>
    props.side === "target" &&
    interaction.state.hoverTarget !== null &&
    pathsEqual(interaction.state.hoverTarget, props.node.path),
);

const isPicking = computed(
  () =>
    props.side === "target" &&
    interaction.state.pickingTarget !== null &&
    pathsEqual(interaction.state.pickingTarget, props.node.path),
);

function onDragStart(event: DragEvent) {
  if (props.side !== "source" || !props.node.mappable) return;
  interaction.startDrag(props.node.path);
  event.dataTransfer?.setData("application/x-jse-transform-path", JSON.stringify(props.node.path));
  event.dataTransfer?.setData("text/plain", formatPath(props.node.path));
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}

function onDragEnd() {
  if (props.side === "source") interaction.endDrag();
}

function onDragOver(event: DragEvent) {
  if (props.side !== "target" || !props.node.mappable) return;
  event.preventDefault();
  interaction.hover(props.node.path);
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}

function onDragLeave() {
  if (props.side === "target") interaction.hover(null);
}

function readDraggedPath(event: DragEvent): SchemaPath | null {
  const raw = event.dataTransfer?.getData("application/x-jse-transform-path");
  if (!raw) return interaction.state.draggingSource;
  try {
    return JSON.parse(raw) as SchemaPath;
  } catch {
    return interaction.state.draggingSource;
  }
}

function onDrop(event: DragEvent) {
  if (props.side !== "target" || !props.node.mappable) return;
  event.preventDefault();
  interaction.dropOnTarget(props.node.path, readDraggedPath(event));
}

function onPickChange(value: string) {
  if (!value) return;
  const source = JSON.parse(value) as SchemaPath;
  interaction.startPick(props.node.path);
  interaction.pickSource(source);
}
</script>

<template>
  <li>
    <div
      class="jst-row"
      :class="{
        'is-source': side === 'source',
        'is-target': side === 'target',
        'is-hover': isHover,
        'is-picking': isPicking,
        'is-mapped': Boolean(mapping),
      }"
      :draggable="side === 'source' && node.mappable"
      :data-jst-side="side"
      :data-jst-field="pathKey(node.path)"
      :data-jst-path="formatPath(node.path)"
      :data-jst-mapped-from="mapping ? formatPath(mapping.source) : undefined"
      @dragstart="onDragStart"
      @dragend="onDragEnd"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <span class="jst-name">{{ node.name }}</span>
      <span v-if="node.title" class="jst-title">{{ node.title }}</span>
      <span class="jst-type">{{ node.typeLabel }}</span>
      <JstBadge v-if="mapping" class="jst-mapped-from">← {{ formatPath(mapping.source) }}</JstBadge>
      <JstSelect
        v-if="side === 'target' && node.mappable"
        :key="`${pathKey(node.path)}-${interaction.state.rejectionCount}`"
        :data-jst-pick="formatPath(node.path)"
        :model-value="mapping ? pathKey(mapping.source) : ''"
        @change="onPickChange"
      >
        <option value="">Pick source field</option>
        <option v-for="path in sourceOptions" :key="pathKey(path)" :value="pathKey(path)">
          {{ formatPath(path) }}
        </option>
      </JstSelect>
    </div>
    <ul v-if="node.children.length" class="jst-tree">
      <SchemaTreeNode
        v-for="child in node.children"
        :key="pathKey(child.path)"
        :node="child"
        :side="side"
        :source-schema="sourceSchema"
      />
    </ul>
  </li>
</template>
