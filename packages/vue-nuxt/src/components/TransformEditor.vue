<script setup lang="ts">
import { type JSONSchema as EditorJSONSchema, JsonSchemaEditor } from "@jse-editor/vue-nuxt";
import "@jse-editor/vue-nuxt/styles.css";
import {
  createEmptyTransformDocument,
  defaultTargetSchema,
  type FitResult,
  type JSONSchema,
  type TransformDocument,
  type ValidateSourceHook,
} from "@jse-transform/core";
import {
  type ConfirmTargetSchemaChange,
  createMappingInteraction,
  createTargetSchemaSwitch,
  createTransformEditor,
  createVueTransformStore,
  provideMappingInteraction,
  provideTransformEditor,
  provideTransformStore,
  type TargetSchemaChange,
  type TargetSchemaOption,
  useTransformPreview,
} from "@jse-transform/vue";
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import ConfirmSchemaDialog from "./ConfirmSchemaDialog.vue";
import MappingList from "./MappingList.vue";
import SourceFieldTree from "./SourceFieldTree.vue";
import TargetKeyTree from "./TargetKeyTree.vue";
import TargetSchemaSelect from "./TargetSchemaSelect.vue";
import TransformPreview from "./TransformPreview.vue";
import JstBadge from "./ui/JstBadge.vue";
import JstButton from "./ui/JstButton.vue";
import JstCard from "./ui/JstCard.vue";
import "../styles/editor.css";

const props = withDefaults(
  defineProps<{
    sourceSchema?: JSONSchema;
    /** Current target schema. Defaults to a clone of the source schema. Bind with `v-model:target-schema`. */
    targetSchema?: JSONSchema;
    /** Target schemas the dropdown offers. The source clone is added unless `includeSourceClone` is false. */
    targetSchemaOptions?: TargetSchemaOption[];
    includeSourceClone?: boolean;
    transform?: TransformDocument;
    sampleSource?: unknown;
    /** Optional source JSON validation. When passed it must return a result, which may be a Promise. */
    validateSource?: ValidateSourceHook;
    /** Confirmation before a target schema switch. Defaults to the built-in dialog. */
    confirmTargetSchemaChange?: ConfirmTargetSchemaChange;
  }>(),
  {
    sourceSchema: () => ({ type: "object", properties: {} }),
    targetSchema: undefined,
    targetSchemaOptions: () => [],
    includeSourceClone: true,
    transform: undefined,
    sampleSource: undefined,
    validateSource: undefined,
    confirmTargetSchemaChange: undefined,
  },
);

const emit = defineEmits<{
  "update:sourceSchema": [schema: JSONSchema];
  "update:targetSchema": [schema: JSONSchema];
  "update:transform": [document: TransformDocument];
  targetSchemaChange: [
    change: { schema: JSONSchema; optionId: string; cleared: FitResult["cleared"] },
  ];
}>();

const sourceSchema = shallowRef<JSONSchema>(props.sourceSchema);
const targetSchema = shallowRef<JSONSchema>(
  props.targetSchema ?? defaultTargetSchema(props.sourceSchema),
);

watch(
  () => props.sourceSchema,
  (next) => {
    sourceSchema.value = next;
  },
);
watch(
  () => props.targetSchema,
  (next) => {
    if (next) targetSchema.value = next;
  },
);

onMounted(() => {
  if (!props.targetSchema) emit("update:targetSchema", targetSchema.value);
});

const store = provideTransformStore(
  createVueTransformStore(props.transform ?? createEmptyTransformDocument()),
);
const editor = provideTransformEditor(
  createTransformEditor({
    store,
    sourceSchema: () => sourceSchema.value,
    targetSchema: () => targetSchema.value,
  }),
);
provideMappingInteraction(createMappingInteraction(editor));

watch(
  () => props.transform,
  (next) => {
    if (next && JSON.stringify(next) !== JSON.stringify(store.getSnapshot())) {
      store.replaceDocument(next);
    }
  },
);
store.subscribe((document) => emit("update:transform", document));

const dialogChange = ref<TargetSchemaChange | null>(null);
let resolveDialog: ((ok: boolean) => void) | null = null;

const dialogConfirm: ConfirmTargetSchemaChange = (change) =>
  new Promise<boolean>((resolve) => {
    dialogChange.value = change;
    resolveDialog = resolve;
  });

function answerDialog(ok: boolean) {
  dialogChange.value = null;
  resolveDialog?.(ok);
  resolveDialog = null;
}

const switcher = createTargetSchemaSwitch({
  store,
  sourceSchema: () => sourceSchema.value,
  targetSchema: () => targetSchema.value,
  options: () => props.targetSchemaOptions,
  includeSourceClone: () => props.includeSourceClone,
  confirm: () => props.confirmTargetSchemaChange ?? dialogConfirm,
  onChange(schema, result, option) {
    targetSchema.value = schema;
    emit("update:targetSchema", schema);
    emit("targetSchemaChange", { schema, optionId: option.id, cleared: result.cleared });
  },
});

const preview = useTransformPreview({
  source: () => props.sampleSource,
  document: () => store.document.value,
  sourceSchema: () => sourceSchema.value,
  targetSchema: () => targetSchema.value,
  validateSource: () => props.validateSource,
});

const editing = ref<"source" | "target" | null>(null);
const documentMode = computed(() => (store.document.value.keys ? "keys" : "copy"));
const mappedCount = computed(() => Object.keys(store.document.value.keys ?? {}).length);

function onSourceSchema(schema: EditorJSONSchema) {
  sourceSchema.value = schema as JSONSchema;
  emit("update:sourceSchema", schema as JSONSchema);
}

function onTargetSchema(schema: EditorJSONSchema) {
  targetSchema.value = schema as JSONSchema;
  emit("update:targetSchema", schema as JSONSchema);
}
</script>

<template>
  <div class="jst-editor jst-root jst-nuxtui" data-jst-editor data-jst-theme="nuxt-ui">
    <header class="jst-header">
      <div>
        <p class="jst-kicker">JSON Transform</p>
        <h1>Map source fields onto target keys</h1>
        <p>
          Drag a source field onto a target key, or pick it on the key. Outside an array any field
          reached through objects is offered; inside an array, choose the scope first and only
          compatible fields are offered.
        </p>
      </div>
      <div class="jst-header-actions">
        <JstBadge data-jst-document-mode-badge :data-variant="documentMode === 'copy' ? 'neutral' : undefined">
          {{ documentMode === "copy" ? "No keys: direct copy" : `Keys: ${mappedCount} top-level` }}
        </JstBadge>
        <JstButton data-jst-auto-map @click="editor.autoMap()">Auto-map same names</JstButton>
        <JstButton v-if="documentMode === 'copy'" data-jst-declare-keys @click="editor.declareKeys()">
          Declare keys
        </JstButton>
        <JstButton v-else data-jst-reset-copy @click="editor.resetToCopy()">
          Reset to direct copy
        </JstButton>
      </div>
    </header>

    <p v-if="editor.lastRejection.value" class="jst-mapping-error" data-jst-mapping-error role="alert">
      <span>{{ editor.lastRejection.value }}</span>
      <JstButton variant="ghost" @click="editor.dismissRejection()">Dismiss</JstButton>
    </p>

    <div class="jst-columns">
      <section class="jst-column" data-jst-column="structure">
        <header class="jst-column-head">
          <span class="jst-column-index">1</span>
          <div>
            <h2>Original structure</h2>
            <p>Source fields and the target keys you map them onto.</p>
          </div>
        </header>
        <div class="jst-structure">
          <JstCard class="jst-panel" data-jst-panel="source">
            <div class="jst-panel-head">
              <h3>Source fields</h3>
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
              <SourceFieldTree v-else />
            </div>
          </JstCard>

          <JstCard class="jst-panel" data-jst-panel="target">
            <div class="jst-panel-head">
              <h3>Target keys</h3>
              <div class="jst-panel-actions">
                <TargetSchemaSelect :switcher="switcher" />
                <JstButton data-jst-edit="target" @click="editing = editing === 'target' ? null : 'target'">
                  {{ editing === "target" ? "Done editing" : "Edit target schema" }}
                </JstButton>
              </div>
            </div>
            <div class="jst-panel-body">
              <div v-if="editing === 'target'" class="jst-schema-editor" data-jst-schema-editor="target">
                <JsonSchemaEditor
                  :schema="targetSchema"
                  :show-json-editor="false"
                  @update:schema="onTargetSchema"
                />
              </div>
              <TargetKeyTree v-else />
            </div>
          </JstCard>
        </div>
      </section>

      <section class="jst-column" data-jst-column="document">
        <header class="jst-column-head">
          <span class="jst-column-index">2</span>
          <div>
            <h2>Transform document</h2>
            <p>The <code>keys</code> document for the current target schema.</p>
          </div>
        </header>
        <MappingList />
      </section>

      <section class="jst-column" data-jst-column="result">
        <header class="jst-column-head">
          <span class="jst-column-index">3</span>
          <div>
            <h2>Transform result</h2>
            <p>The executor output for the sample source, or its error.</p>
          </div>
        </header>
        <TransformPreview :state="preview" />
      </section>
    </div>

    <ConfirmSchemaDialog :change="dialogChange" @answer="answerDialog" />
  </div>
</template>
