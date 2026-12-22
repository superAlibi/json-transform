<script setup lang="ts">
import { formatPath, type JSONSchema, validateDocument } from "@jse-transform/core";
import { useTransformStore } from "@jse-transform/vue";
import { computed } from "vue";
import JstButton from "./ui/JstButton.vue";
import JstCard from "./ui/JstCard.vue";

const props = defineProps<{
  sourceSchema: JSONSchema;
  targetSchema: JSONSchema;
}>();

const store = useTransformStore();

const rows = computed(() => {
  const validation = validateDocument(props.sourceSchema, props.targetSchema, store.document.value);
  return store.document.value.mappings.map((mapping, index) => ({
    mapping,
    ok: validation.mappings[index]?.ok ?? false,
    issues: validation.mappings[index]?.issues ?? [],
  }));
});
</script>

<template>
  <JstCard class="jst-mappings" data-jst-mapping-list>
    <div class="jst-mappings-head">
      <h2>Mappings</h2>
      <span class="jst-type">{{ rows.length }} copy {{ rows.length === 1 ? "mapping" : "mappings" }}</span>
    </div>
    <ul class="jst-mapping-list">
      <li v-if="rows.length === 0" class="jst-empty">
        Drag a source field onto a target field, or pick a source on the target.
      </li>
      <li v-for="row in rows" :key="row.mapping.id" class="jst-mapping-item">
        <span>{{ formatPath(row.mapping.source) }}</span>
        <span class="jst-arrow">→</span>
        <span>{{ formatPath(row.mapping.target) }}</span>
        <span class="jst-type">{{ row.mapping.kind }}</span>
        <span v-if="!row.ok" class="jst-invalid">{{ row.issues.join("; ") }}</span>
        <JstButton variant="ghost" @click="store.removeMapping(row.mapping.id)">Remove</JstButton>
      </li>
    </ul>
  </JstCard>
</template>
