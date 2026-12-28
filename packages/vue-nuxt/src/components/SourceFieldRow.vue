<script setup lang="ts">
import type { SourceFieldNode } from "@jse-transform/core";
import { DRAG_MIME, useMappingInteraction, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import SourceFieldRow from "./SourceFieldRow.vue";

const props = defineProps<{
  node: SourceFieldNode;
}>();

const interaction = useMappingInteraction();
const { t } = useTransformI18n();

const picking = computed(() => interaction.state.pickingTarget !== null);
const pickable = computed(
  () =>
    picking.value && interaction.canDrop(interaction.state.pickingTarget ?? [], props.node.pointer),
);
const dragging = computed(() => interaction.state.draggingSource === props.node.pointer);

function onDragStart(event: DragEvent) {
  interaction.startDrag(props.node.pointer);
  event.dataTransfer?.setData(DRAG_MIME, props.node.pointer);
  event.dataTransfer?.setData("text/plain", props.node.label);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}

function onClick() {
  if (picking.value) interaction.pickSource(props.node.pointer);
}
</script>

<template>
  <li>
    <div
      class="jst-row is-source"
      :class="{ 'is-dragging': dragging, 'is-pickable': pickable, 'is-unpickable': picking && !pickable }"
      draggable="true"
      data-jst-side="source"
      :data-jst-source="node.label"
      :data-jst-pointer="node.pointer"
      @dragstart="onDragStart"
      @dragend="interaction.endDrag()"
      @click="onClick"
    >
      <span class="jst-drag-handle" aria-hidden="true">⋮⋮</span>
      <span class="jst-name">{{ node.name }}</span>
      <span v-if="node.title" class="jst-title">{{ node.title }}</span>
      <span class="jst-type" :data-jst-type="node.type">{{ node.typeLabel }}</span>
      <span v-if="node.insideArray" class="jst-in-array" :title="t('source.insideArray')">[ ]</span>
    </div>
    <ul v-if="node.children.length" class="jst-tree">
      <SourceFieldRow v-for="child in node.children" :key="child.pointer" :node="child" />
    </ul>
  </li>
</template>
