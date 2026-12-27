<script setup lang="ts">
import type { TransformPreviewState } from "@jse-transform/vue";
import { computed } from "vue";
import JstBadge from "./ui/JstBadge.vue";
import JstCard from "./ui/JstCard.vue";

const props = defineProps<{
  state: TransformPreviewState;
}>();

const validationLabel = computed(() => {
  switch (props.state.validation) {
    case "passed":
      return "source validated by host hook";
    case "failed":
      return "source failed host validation";
    case "invalid-result":
      return "validation hook returned no result";
    default:
      return "no validation hook: source not validated";
  }
});
</script>

<template>
  <JstCard class="jst-preview" data-jst-preview :data-jst-preview-status="state.status">
    <div class="jst-preview-head">
      <h2>Result preview</h2>
      <JstBadge
        data-jst-validation
        :data-variant="state.validation === 'failed' || state.validation === 'invalid-result' ? 'danger' : 'neutral'"
      >
        {{ validationLabel }}
      </JstBadge>
    </div>
    <p v-if="state.status === 'idle'" class="jst-empty jst-preview-body">
      Pass <code>sample-source</code> to preview the transform.
    </p>
    <p v-else-if="state.status === 'running'" class="jst-empty jst-preview-body">Running…</p>
    <pre v-else-if="state.status === 'ok'" data-jst-preview-output>{{ JSON.stringify(state.output, null, 2) }}</pre>
    <dl v-else-if="state.error" class="jst-error" data-jst-preview-error role="alert">
      <dt>Reason</dt>
      <dd data-jst-error-reason>{{ state.error.reason }}</dd>
      <template v-if="state.error.field">
        <dt>Field</dt>
        <dd data-jst-error-field><code>{{ state.error.field }}</code></dd>
      </template>
      <template v-if="state.error.expected">
        <dt>Expected</dt>
        <dd data-jst-error-expected>{{ state.error.expected }}</dd>
      </template>
    </dl>
  </JstCard>
</template>
