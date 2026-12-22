<script setup lang="ts">
import { buildSchemaTree, type JSONSchema, pathKey } from "@jse-transform/core";
import { computed } from "vue";
import SchemaTreeNode from "./SchemaTreeNode.vue";

const props = defineProps<{
  schema: JSONSchema;
  side: "source" | "target";
  sourceSchema: JSONSchema;
}>();

const nodes = computed(() => buildSchemaTree(props.schema));
</script>

<template>
  <ul class="jst-tree" :data-jst-tree="side">
    <SchemaTreeNode
      v-for="node in nodes"
      :key="pathKey(node.path)"
      :node="node"
      :side="side"
      :source-schema="sourceSchema"
    />
    <li v-if="nodes.length === 0" class="jst-empty">No object properties to map.</li>
  </ul>
</template>
