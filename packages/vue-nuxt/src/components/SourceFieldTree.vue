<script setup lang="ts">
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import SourceFieldRow from "./SourceFieldRow.vue";

const editor = useTransformEditor();
const { t } = useTransformI18n();
</script>

<template>
  <ul class="jst-tree" data-jst-tree="source">
    <SourceFieldRow v-for="node in editor.sourceTree.value" :key="node.pointer" :node="node" />
    <li v-if="editor.sourceTree.value.length === 0" class="jst-empty">
      {{ t("tree.sourceEmpty") }}
    </li>
  </ul>
</template>
