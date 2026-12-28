<script setup lang="ts">
import { type TargetSchemaChange, useTransformI18n } from "@jse-transform/vue";
import JstButton from "./ui/JstButton.vue";
import JstDialog from "./ui/JstDialog.vue";

defineProps<{
  change: TargetSchemaChange | null;
}>();

const emit = defineEmits<{
  answer: [ok: boolean];
}>();

const { t } = useTransformI18n();
</script>

<template>
  <JstDialog
    :open="Boolean(change)"
    :title="t('dialog.title', { label: change?.option.label ?? '' })"
    @close="emit('answer', false)"
  >
    <div data-jst-confirm-switch>
      <p v-if="change && change.cleared.length === 0">{{ t("dialog.allFit") }}</p>
      <template v-else-if="change">
        <p>
          {{
            change.cleared.length === 1
              ? t("dialog.clearedOne")
              : t("dialog.clearedMany", { count: change.cleared.length })
          }}
        </p>
        <ul class="jst-cleared-list">
          <li v-for="issue in change.cleared" :key="issue.path" data-jst-cleared>
            <code>{{ issue.path }}</code>
            <span class="jst-type">{{ t(issue.message) }}</span>
          </li>
        </ul>
      </template>
    </div>
    <template #footer>
      <JstButton data-jst-confirm-cancel @click="emit('answer', false)">{{ t("dialog.cancel") }}</JstButton>
      <JstButton variant="primary" data-jst-confirm-ok @click="emit('answer', true)">
        {{ t("dialog.confirm") }}
      </JstButton>
    </template>
  </JstDialog>
</template>
