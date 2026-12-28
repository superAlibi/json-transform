<script setup lang="ts">
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import TargetKeyRow from "./TargetKeyRow.vue";

const editor = useTransformEditor();
const { t } = useTransformI18n();
</script>

<template>
  <ul class="jst-tree" data-jst-tree="target">
    <TargetKeyRow v-for="node in editor.targetTree.value" :key="node.id" :node="node" />
    <li v-if="editor.targetTree.value.length === 0" class="jst-empty">
      {{ t("tree.targetEmpty") }}
    </li>
  </ul>
</template>
