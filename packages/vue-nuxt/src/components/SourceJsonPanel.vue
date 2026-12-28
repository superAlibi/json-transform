<script setup lang="ts">
import { useTransformI18n } from "@jse-transform/vue";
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

const { t } = useTransformI18n();

const status = computed(() => {
  if (props.error) return t("sourceJson.invalid");
  return props.text.trim() === "" ? t("sourceJson.empty") : t("sourceJson.valid");
});

function onInput(event: Event) {
  emit("input", (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <JstCard class="jst-source-json" data-jst-source-json-panel>
    <div class="jst-source-json-head">
      <h3>{{ t("sourceJson.title") }}</h3>
      <JstBadge data-jst-source-json-status :data-variant="error ? 'danger' : 'neutral'">
        {{ status }}
      </JstBadge>
    </div>
    <textarea
      class="jst-source-json-input"
      data-jst-source-json
      :aria-label="t('sourceJson.label')"
      spellcheck="false"
      :placeholder="t('sourceJson.placeholder')"
      :value="text"
      @input="onInput"
    />
    <p v-if="error" class="jst-invalid jst-source-json-error" data-jst-source-json-error role="alert">
      {{ error }}
    </p>
  </JstCard>
</template>
