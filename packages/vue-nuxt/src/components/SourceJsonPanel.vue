<script setup lang="ts">
import { computed } from "vue";
import JstBadge from "./ui/JstBadge.vue";
import JstCard from "./ui/JstCard.vue";

const props = defineProps<{
  text: string;
  error: string | null;
}>();

const emit = defineEmits<{
  input: [text: string];
}>();

const status = computed(() => {
  if (props.error) return "Invalid JSON";
  return props.text.trim() === "" ? "Empty" : "Valid JSON";
});

function onInput(event: Event) {
  emit("input", (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <JstCard class="jst-source-json" data-jst-source-json-panel>
    <div class="jst-source-json-head">
      <h3>Sample source</h3>
      <JstBadge data-jst-source-json-status :data-variant="error ? 'danger' : 'neutral'">
        {{ status }}
      </JstBadge>
    </div>
    <textarea
      class="jst-source-json-input"
      data-jst-source-json
      aria-label="Source JSON"
      spellcheck="false"
      placeholder="Paste a sample source JSON to preview the transform."
      :value="text"
      @input="onInput"
    />
    <p v-if="error" class="jst-invalid jst-source-json-error" data-jst-source-json-error role="alert">
      {{ error }}
    </p>
  </JstCard>
</template>
