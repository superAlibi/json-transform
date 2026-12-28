<script setup lang="ts">
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstButton from "./ui/JstButton.vue";
import JstCard from "./ui/JstCard.vue";

const editor = useTransformEditor();
const { t } = useTransformI18n();

const issues = computed(() => [...editor.issues.value.values()]);
const mode = computed(() => (editor.document.value.keys ? "keys" : "copy"));
</script>

<template>
  <JstCard class="jst-mappings" data-jst-mapping-list :data-jst-document-mode="mode">
    <div class="jst-mappings-head">
      <h3>{{ t(mode === "keys" ? "document.keys" : "document.copy") }}</h3>
      <JstButton v-if="issues.length" variant="ghost" data-jst-clear-stale @click="editor.clearStale()">
        {{
          issues.length === 1
            ? t("document.clearStaleOne")
            : t("document.clearStaleMany", { count: issues.length })
        }}
      </JstButton>
    </div>
    <ul v-if="issues.length" class="jst-issue-list">
      <li v-for="issue in issues" :key="issue.path" class="jst-invalid">
        <code>{{ issue.path }}</code> {{ t(issue.message) }}
      </li>
    </ul>
    <pre data-jst-document>{{ JSON.stringify(editor.document.value, null, 2) }}</pre>
  </JstCard>
</template>
