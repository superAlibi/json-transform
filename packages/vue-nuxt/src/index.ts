import "./styles/editor.css";
import "./styles/nuxtui.css";

export type {
  ApplyTransformOptions,
  DocumentValidation,
  EffectItem,
  EffectParam,
  I18nConfig,
  JSONSchema,
  KeyPath,
  LocaleCode,
  MessageKey,
  MessageOverrides,
  TransformDocument,
  TransformErrorCode,
  TransformNode,
  Translation,
  ValidateSourceHook,
} from "@jse-transform/core";
export {
  applyTransform,
  createEmptyTransformDocument,
  createTranslator,
  DEFAULT_LOCALE,
  defaultTargetSchema,
  registerLocale,
  resolveMessages,
  TransformError,
  translateTransformError,
  validateDocument,
} from "@jse-transform/core";
export type {
  ConfirmTargetSchemaChange,
  MappingInteraction,
  TargetSchemaChange,
  TargetSchemaOption,
  TransformEditor as TransformEditorController,
  TransformI18n,
  VueTransformStore,
} from "@jse-transform/vue";
export {
  createMappingInteraction,
  createTargetSchemaSwitch,
  createTransformEditor,
  createVueTransformStore,
  provideMappingInteraction,
  provideTransformEditor,
  provideTransformI18n,
  provideTransformStore,
  useMappingInteraction,
  useTransformEditor,
  useTransformI18n,
  useTransformStore,
} from "@jse-transform/vue";

export { default as ConfirmSchemaDialog } from "./components/ConfirmSchemaDialog.vue";
export { default as EffectList } from "./components/EffectList.vue";
export { default as MappingList } from "./components/MappingList.vue";
export { default as SourceFieldTree } from "./components/SourceFieldTree.vue";
export { default as TargetKeyTree } from "./components/TargetKeyTree.vue";
export { default as TargetSchemaSelect } from "./components/TargetSchemaSelect.vue";
export { default as TransformEditor } from "./components/TransformEditor.vue";
export { default as TransformPreview } from "./components/TransformPreview.vue";
export { default as JstBadge } from "./components/ui/JstBadge.vue";
export { default as JstButton } from "./components/ui/JstButton.vue";
export { default as JstCard } from "./components/ui/JstCard.vue";
export { default as JstDialog } from "./components/ui/JstDialog.vue";
export { default as JstInput } from "./components/ui/JstInput.vue";
export { default as JstSelect } from "./components/ui/JstSelect.vue";
export { default as JstSelectMenu } from "./components/ui/JstSelectMenu.vue";
export type { JstSelectMenuOption } from "./components/ui/types.ts";
