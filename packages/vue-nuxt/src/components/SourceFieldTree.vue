<script setup lang="ts">
import { useTransformEditor } from "@jse-transform/vue";
import SourceFieldRow from "./SourceFieldRow.vue";

const editor = useTransformEditor();
</script>

<template>
  <ul class="jst-tree" data-jst-tree="source">
    <SourceFieldRow v-for="node in editor.sourceTree.value" :key="node.pointer" :node="node" />
    <li v-if="editor.sourceTree.value.length === 0" class="jst-empty">
      The source schema has no object properties.
    </li>
  </ul>
</template>
