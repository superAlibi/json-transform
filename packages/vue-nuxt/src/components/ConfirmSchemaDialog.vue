<script setup lang="ts">
import type { TargetSchemaChange } from "@jse-transform/vue";
import JstButton from "./ui/JstButton.vue";
import JstDialog from "./ui/JstDialog.vue";

defineProps<{
  change: TargetSchemaChange | null;
}>();

const emit = defineEmits<{
  answer: [ok: boolean];
}>();
</script>

<template>
  <JstDialog
    :open="Boolean(change)"
    :title="`Switch target schema to “${change?.option.label}”?`"
    @close="emit('answer', false)"
  >
    <div data-jst-confirm-switch>
      <p v-if="change && change.cleared.length === 0">All current mappings fit the new schema.</p>
      <template v-else-if="change">
        <p>
          {{ change.cleared.length }}
          {{ change.cleared.length === 1 ? "mapping does" : "mappings do" }} not fit the new
          structure and will be cleared:
        </p>
        <ul class="jst-cleared-list">
          <li v-for="issue in change.cleared" :key="issue.path" data-jst-cleared>
            <code>{{ issue.path }}</code>
            <span class="jst-type">{{ issue.reason }}</span>
          </li>
        </ul>
      </template>
    </div>
    <template #footer>
      <JstButton data-jst-confirm-cancel @click="emit('answer', false)">Cancel</JstButton>
      <JstButton variant="primary" data-jst-confirm-ok @click="emit('answer', true)">
        Switch schema
      </JstButton>
    </template>
  </JstDialog>
</template>
