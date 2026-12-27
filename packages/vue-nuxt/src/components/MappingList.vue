<script setup lang="ts">
import { useTransformEditor } from "@jse-transform/vue";
import { computed } from "vue";
import JstButton from "./ui/JstButton.vue";
import JstCard from "./ui/JstCard.vue";

const editor = useTransformEditor();

const issues = computed(() => [...editor.issues.value.values()]);
const mode = computed(() => (editor.document.value.keys ? "keys" : "copy"));
</script>

<template>
  <JstCard class="jst-mappings" data-jst-mapping-list :data-jst-document-mode="mode">
    <div class="jst-mappings-head">
      <h3>{{ mode === "keys" ? "Keys document" : "Direct copy document" }}</h3>
      <JstButton v-if="issues.length" variant="ghost" data-jst-clear-stale @click="editor.clearStale()">
        Clear {{ issues.length }} stale {{ issues.length === 1 ? "mapping" : "mappings" }}
      </JstButton>
    </div>
    <ul v-if="issues.length" class="jst-issue-list">
      <li v-for="issue in issues" :key="issue.path" class="jst-invalid">
        <code>{{ issue.path }}</code> {{ issue.reason }}
      </li>
    </ul>
    <pre data-jst-document>{{ JSON.stringify(editor.document.value, null, 2) }}</pre>
  </JstCard>
</template>
