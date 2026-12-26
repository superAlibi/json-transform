<script setup lang="ts">
import { type JSONSchema as EditorJSONSchema, JsonSchemaEditor } from "@jse-editor/vue-nuxt";
import "@jse-editor/vue-nuxt/styles.css";
import {
  applyTransform,
  createEmptyTransformDocument,
  type JSONSchema,
  type TransformDocument,
} from "@jse-transform/core";
import {
  createMappingInteraction,
  createVueTransformStore,
  provideMappingInteraction,
  provideTransformStore,
} from "@jse-transform/vue";
import { ref, watch } from "vue";
import MappingList from "./MappingList.vue";
import SchemaMappingTree from "./SchemaMappingTree.vue";
import JstButton from "./ui/JstButton.vue";
import JstCard from "./ui/JstCard.vue";
import "../styles/editor.css";

const props = withDefaults(
  defineProps<{
    sourceSchema?: JSONSchema;
    targetSchema?: JSONSchema;
    transform?: TransformDocument;
    sampleSource?: unknown;
  }>(),
  {
    sourceSchema: () => ({ type: "object", properties: {} }),
    targetSchema: () => ({ type: "object", properties: {} }),
    transform: undefined,
    sampleSource: undefined,
  },
);

const emit = defineEmits<{
  "update:sourceSchema": [schema: JSONSchema];
  "update:targetSchema": [schema: JSONSchema];
  "update:transform": [document: TransformDocument];
}>();

const store = createVueTransformStore(props.transform ?? createEmptyTransformDocument());
provideTransformStore(store);
const interaction = provideMappingInteraction(
  createMappingInteraction(store, {
    getSchemas: () => ({
      sourceSchema: props.sourceSchema,
      targetSchema: props.targetSchema,
    }),
  }),
);

watch(
  () => props.transform,
  (next) => {
    if (!next) return;
    if (JSON.stringify(next) !== JSON.stringify(store.getSnapshot())) {
      store.replaceDocument(next);
    }
  },
);

store.subscribe((document) => {
  emit("update:transform", document);
});

const editing = ref<"source" | "target" | null>(null);

const preview = ref<string | null>(null);

watch(
  () => [props.sampleSource, store.document.value, props.sourceSchema, props.targetSchema] as const,
  async () => {
    if (props.sampleSource === undefined) {
      preview.value = null;
      return;
    }
    try {
      const result = await applyTransform(props.sampleSource, store.document.value, {
        sourceSchema: props.sourceSchema,
        targetSchema: props.targetSchema,
      });
      preview.value = JSON.stringify(result, null, 2);
    } catch (error) {
      preview.value = error instanceof Error ? error.message : String(error);
    }
  },
  { immediate: true, deep: true },
);

function onSourceSchema(schema: EditorJSONSchema) {
  emit("update:sourceSchema", schema as JSONSchema);
}

function onTargetSchema(schema: EditorJSONSchema) {
  emit("update:targetSchema", schema as JSONSchema);
}
</script>

<template>
  <div class="jst-editor jst-root jst-nuxtui" data-jst-editor data-jst-theme="nuxt-ui">
    <header class="jst-header">
      <div>
        <p class="jst-kicker">JSON Transform</p>
        <h1>Map source fields onto a target schema</h1>
        <p>
          Drag a source field onto a target field, or pick a source on the target row. Schema editing
          opens separately.
        </p>
      </div>
    </header>

    <p
      v-if="interaction.state.lastRejection"
      class="jst-mapping-error"
      data-jst-mapping-error
      role="alert"
    >
      {{ interaction.state.lastRejection }}
    </p>

    <div class="jst-boards">
      <JstCard class="jst-panel" data-jst-panel="source">
        <div class="jst-panel-head">
          <h2>Source schema</h2>
          <JstButton data-jst-edit="source" @click="editing = editing === 'source' ? null : 'source'">
            {{ editing === "source" ? "Done editing" : "Edit source schema" }}
          </JstButton>
        </div>
        <div class="jst-panel-body">
          <div v-if="editing === 'source'" class="jst-schema-editor" data-jst-schema-editor="source">
            <JsonSchemaEditor
              :schema="sourceSchema"
              :show-json-editor="false"
              @update:schema="onSourceSchema"
            />
          </div>
          <SchemaMappingTree
            v-else
            :schema="sourceSchema"
            side="source"
            :source-schema="sourceSchema"
          />
        </div>
      </JstCard>

      <JstCard class="jst-panel" data-jst-panel="target">
        <div class="jst-panel-head">
          <h2>Target schema</h2>
          <JstButton data-jst-edit="target" @click="editing = editing === 'target' ? null : 'target'">
            {{ editing === "target" ? "Done editing" : "Edit target schema" }}
          </JstButton>
        </div>
        <div class="jst-panel-body">
          <div v-if="editing === 'target'" class="jst-schema-editor" data-jst-schema-editor="target">
            <JsonSchemaEditor
              :schema="targetSchema"
              :show-json-editor="false"
              @update:schema="onTargetSchema"
            />
          </div>
          <SchemaMappingTree
            v-else
            :schema="targetSchema"
            side="target"
            :source-schema="sourceSchema"
          />
        </div>
      </JstCard>
    </div>

    <MappingList :source-schema="sourceSchema" :target-schema="targetSchema" />

    <JstCard v-if="preview" class="jst-preview" data-jst-preview>
      <div class="jst-preview-head">
        <h2>Apply preview</h2>
      </div>
      <pre>{{ preview }}</pre>
    </JstCard>
  </div>
</template>
