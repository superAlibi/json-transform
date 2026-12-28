<script setup lang="ts">
import { type JSONSchema as EditorJSONSchema, JsonSchemaEditor } from "@jse-editor/vue-nuxt";
import "@jse-editor/vue-nuxt/styles.css";
import {
  createEmptyTransformDocument,
  defaultTargetSchema,
  type FitResult,
  type JSONSchema,
  type LocaleCode,
  type MessageOverrides,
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
  provideTransformI18n,
  provideTransformStore,
  type TargetSchemaChange,
  type TargetSchemaOption,
  useTransformPreview,
} from "@jse-transform/vue";
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import ConfirmSchemaDialog from "./ConfirmSchemaDialog.vue";
import MappingList from "./MappingList.vue";
import SourceFieldTree from "./SourceFieldTree.vue";
import SourceJsonPanel from "./SourceJsonPanel.vue";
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
    /** Sample source for the preview, edited in the Source JSON column. Bind with `v-model:sample-source`. */
    sampleSource?: unknown;
    /** Optional source JSON validation. When passed it must return a result, which may be a Promise. */
    validateSource?: ValidateSourceHook;
    /** Confirmation before a target schema switch. Defaults to the built-in dialog. */
    confirmTargetSchemaChange?: ConfirmTargetSchemaChange;
    /** UI locale, such as `en` or `zh-CN`. Without `locale` and `messages` an ancestor's locale, or English, is used. */
    locale?: LocaleCode;
    /** Message overrides merged on top of the locale catalog. */
    messages?: MessageOverrides;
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
    locale: undefined,
    messages: undefined,
  },
);

const i18n = provideTransformI18n(() =>
  props.locale !== undefined || props.messages !== undefined
    ? { locale: props.locale, messages: props.messages }
    : undefined,
);
const { t } = i18n;
// @jse-editor names Simplified Chinese `zh`.
const schemaEditorLocale = computed(() =>
  i18n.locale.value === "zh-CN" ? "zh" : i18n.locale.value,
);

const emit = defineEmits<{
  "update:sourceSchema": [schema: JSONSchema];
  "update:targetSchema": [schema: JSONSchema];
  "update:transform": [document: TransformDocument];
  "update:sampleSource": [source: unknown];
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
    i18n: () => i18n.config.value,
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
  i18n: () => i18n.config.value,
  confirm: () => props.confirmTargetSchemaChange ?? dialogConfirm,
  onChange(schema, result, option) {
    targetSchema.value = schema;
    emit("update:targetSchema", schema);
    emit("targetSchemaChange", { schema, optionId: option.id, cleared: result.cleared });
  },
});

const formatSample = (value: unknown) =>
  value === undefined ? "" : JSON.stringify(value, null, 2);
const sampleSource = shallowRef<unknown>(props.sampleSource);
const sampleText = ref(formatSample(props.sampleSource));
const sampleError = ref<string | null>(null);

watch(
  () => props.sampleSource,
  (next) => {
    if (JSON.stringify(next) === JSON.stringify(sampleSource.value)) return;
    sampleSource.value = next;
    sampleText.value = formatSample(next);
    sampleError.value = null;
  },
);

function onSampleInput(text: string) {
  sampleText.value = text;
  let parsed: unknown;
  if (text.trim() !== "") {
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      sampleError.value = error instanceof Error ? error.message : String(error);
      return;
    }
  }
  sampleError.value = null;
  sampleSource.value = parsed;
  emit("update:sampleSource", parsed);
}

const preview = useTransformPreview({
  source: () => (sampleError.value ? undefined : sampleSource.value),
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
        <p class="jst-kicker">{{ t("editor.kicker") }}</p>
        <h1>{{ t("editor.title") }}</h1>
        <p>{{ t("editor.description") }}</p>
      </div>
      <div class="jst-header-actions">
        <JstBadge data-jst-document-mode-badge :data-variant="documentMode === 'copy' ? 'neutral' : undefined">
          {{ documentMode === "copy" ? t("editor.mode.copy") : t("editor.mode.keys", { count: mappedCount }) }}
        </JstBadge>
        <JstButton data-jst-auto-map @click="editor.autoMap()">{{ t("editor.autoMap") }}</JstButton>
        <JstButton v-if="documentMode === 'copy'" data-jst-declare-keys @click="editor.declareKeys()">
          {{ t("editor.declareKeys") }}
        </JstButton>
        <JstButton v-else data-jst-reset-copy @click="editor.resetToCopy()">
          {{ t("editor.resetCopy") }}
        </JstButton>
      </div>
    </header>

    <p v-if="editor.lastRejection.value" class="jst-mapping-error" data-jst-mapping-error role="alert">
      <span>{{ editor.lastRejection.value }}</span>
      <JstButton variant="ghost" @click="editor.dismissRejection()">{{ t("editor.dismiss") }}</JstButton>
    </p>

    <div class="jst-boards" data-jst-row="mapping">
      <JstCard class="jst-panel" data-jst-panel="source">
        <div class="jst-panel-head">
          <h2>{{ t("editor.sourceFields") }}</h2>
          <JstButton data-jst-edit="source" @click="editing = editing === 'source' ? null : 'source'">
            {{ editing === "source" ? t("editor.doneEditing") : t("editor.editSourceSchema") }}
          </JstButton>
        </div>
        <div class="jst-panel-body">
          <div v-if="editing === 'source'" class="jst-schema-editor" data-jst-schema-editor="source">
            <JsonSchemaEditor
              :schema="sourceSchema"
              :show-json-editor="false"
              :locale="schemaEditorLocale"
              @update:schema="onSourceSchema"
            />
          </div>
          <SourceFieldTree v-else />
        </div>
      </JstCard>

      <JstCard class="jst-panel" data-jst-panel="target">
        <div class="jst-panel-head">
          <h2>{{ t("editor.targetKeys") }}</h2>
          <div class="jst-panel-actions">
            <TargetSchemaSelect :switcher="switcher" />
            <JstButton data-jst-edit="target" @click="editing = editing === 'target' ? null : 'target'">
              {{ editing === "target" ? t("editor.doneEditing") : t("editor.editTargetSchema") }}
            </JstButton>
          </div>
        </div>
        <div class="jst-panel-body">
          <div v-if="editing === 'target'" class="jst-schema-editor" data-jst-schema-editor="target">
            <JsonSchemaEditor
              :schema="targetSchema"
              :show-json-editor="false"
              :locale="schemaEditorLocale"
              @update:schema="onTargetSchema"
            />
          </div>
          <TargetKeyTree v-else />
        </div>
      </JstCard>
    </div>

    <div class="jst-outputs" data-jst-row="data">
      <section class="jst-column" data-jst-column="source">
        <header class="jst-column-head">
          <span class="jst-column-index">1</span>
          <div>
            <h2>{{ t("editor.column.source") }}</h2>
            <p>{{ t("editor.column.sourceHint") }}</p>
          </div>
        </header>
        <SourceJsonPanel :text="sampleText" :error="sampleError" @input="onSampleInput" />
      </section>

      <section class="jst-column" data-jst-column="document">
        <header class="jst-column-head">
          <span class="jst-column-index">2</span>
          <div>
            <h2>{{ t("editor.column.document") }}</h2>
            <p>{{ t("editor.column.documentHint") }}</p>
          </div>
        </header>
        <MappingList />
      </section>

      <section class="jst-column" data-jst-column="result">
        <header class="jst-column-head">
          <span class="jst-column-index">3</span>
          <div>
            <h2>{{ t("editor.column.result") }}</h2>
            <p>{{ t("editor.column.resultHint") }}</p>
          </div>
        </header>
        <TransformPreview :state="preview" :source-error="sampleError" />
      </section>
    </div>

    <ConfirmSchemaDialog :change="dialogChange" @answer="answerDialog" />
  </div>
</template>
