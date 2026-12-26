import "./styles/editor.css";
import "./styles/nuxtui.css";

export type {
  ApplyTransformOptions,
  DocumentValidation,
  JSONSchema,
  SchemaPath,
  SchemaTreeNode,
  TransformDocument,
  TransformNode,
} from "@jse-transform/core";
export {
  applyTransform,
  buildSchemaTree,
  createEmptyTransformDocument,
  formatPath,
  validateDocument,
} from "@jse-transform/core";
export type { MappingInteraction, VueTransformStore } from "@jse-transform/vue";
export {
  createMappingInteraction,
  createVueTransformStore,
  provideMappingInteraction,
  provideTransformStore,
  useMappingInteraction,
  useTransformStore,
} from "@jse-transform/vue";

export { default as MappingList } from "./components/MappingList.vue";
export { default as SchemaMappingTree } from "./components/SchemaMappingTree.vue";
export { default as TransformEditor } from "./components/TransformEditor.vue";
export { default as JstBadge } from "./components/ui/JstBadge.vue";
export { default as JstButton } from "./components/ui/JstButton.vue";
export { default as JstCard } from "./components/ui/JstCard.vue";
export { default as JstSelect } from "./components/ui/JstSelect.vue";
