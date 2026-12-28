<script setup lang="ts">
import { type TransformPreviewState, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstBadge from "./ui/JstBadge.vue";
import JstCard from "./ui/JstCard.vue";

const props = defineProps<{
  state: TransformPreviewState;
  /** Parse error of the Source JSON text. When set, no preview runs. */
  sourceError?: string | null;
}>();

const { t } = useTransformI18n();

const validationLabel = computed(() => {
  switch (props.state.validation) {
    case "passed":
      return t("preview.validation.passed");
    case "failed":
      return t("preview.validation.failed");
    case "invalid-result":
      return t("preview.validation.invalidResult");
    default:
      return t("preview.validation.none");
  }
});

const errorReason = computed(() => {
  const error = props.state.error;
  if (!error) return "";
  return error.code ? t(`error.${error.code}`, error.params) : error.reason;
});
</script>

<template>
  <JstCard class="jst-preview" data-jst-preview :data-jst-preview-status="state.status">
    <div class="jst-preview-head">
      <h3>{{ t("preview.title") }}</h3>
      <JstBadge
        data-jst-validation
        :data-variant="state.validation === 'failed' || state.validation === 'invalid-result' ? 'danger' : 'neutral'"
      >
        {{ validationLabel }}
      </JstBadge>
    </div>
    <p v-if="sourceError" class="jst-invalid jst-preview-body" data-jst-preview-source-error role="alert">
      {{ t("preview.sourceInvalid") }}
    </p>
    <p v-else-if="state.status === 'idle'" class="jst-empty jst-preview-body">
      {{ t("preview.idle") }}
    </p>
    <p v-else-if="state.status === 'running'" class="jst-empty jst-preview-body">{{ t("preview.running") }}</p>
    <pre v-else-if="state.status === 'ok'" data-jst-preview-output>{{ JSON.stringify(state.output, null, 2) }}</pre>
    <dl v-else-if="state.error" class="jst-error" data-jst-preview-error role="alert">
      <dt>{{ t("preview.reason") }}</dt>
      <dd data-jst-error-reason>{{ errorReason }}</dd>
      <template v-if="state.error.code">
        <dt>{{ t("preview.code") }}</dt>
        <dd data-jst-error-code><code>{{ state.error.code }}</code></dd>
      </template>
      <template v-if="state.error.field">
        <dt>{{ t("preview.field") }}</dt>
        <dd data-jst-error-field><code>{{ state.error.field }}</code></dd>
      </template>
      <template v-if="state.error.expected">
        <dt>{{ t("preview.expected") }}</dt>
        <dd data-jst-error-expected>{{ state.error.expected }}</dd>
      </template>
    </dl>
  </JstCard>
</template>
