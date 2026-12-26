<script setup lang="ts">
import { type JSONSchema, validateDocument } from "@jse-transform/core";
import { useTransformStore } from "@jse-transform/vue";
import { computed } from "vue";
import JstCard from "./ui/JstCard.vue";

const props = defineProps<{
  sourceSchema: JSONSchema;
  targetSchema: JSONSchema;
}>();

const store = useTransformStore();

const validation = computed(() =>
  validateDocument(props.sourceSchema, props.targetSchema, store.document.value),
);

const keyCount = computed(() => Object.keys(store.document.value.keys ?? {}).length);
</script>

<template>
  <JstCard class="jst-mappings" data-jst-mapping-list>
    <div class="jst-mappings-head">
      <h2>Transform keys</h2>
      <span class="jst-type">{{ keyCount }} {{ keyCount === 1 ? "key" : "keys" }}</span>
    </div>
    <p v-if="!validation.ok" class="jst-invalid">{{ validation.issues.join("; ") }}</p>
    <pre>{{ JSON.stringify(store.document.value, null, 2) }}</pre>
  </JstCard>
</template>
