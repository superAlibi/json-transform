export { applyTransform, defaultTargetSchema } from "./apply.ts";
export {
  cloneTransformDocument,
  createEmptyTransformDocument,
  parseTransformDocument,
} from "./document.ts";
export { TransformError } from "./error.ts";
export {
  appendItems,
  appendProperty,
  clonePath,
  countItemsSegments,
  formatPath,
  itemsSegment,
  pathKey,
  pathsEqual,
  propertyPath,
  propertySegment,
} from "./path.ts";
export {
  concatScopeAndFrom,
  formatJsonFormsPointer,
  parseJsonFormsPointer,
} from "./pointer.ts";
export {
  buildSchemaTree,
  listMappablePaths,
  resolveSchemaAtPath,
  validatePath,
} from "./schemaWalk.ts";
export { createTransformStore, type TransformStore, type TransformStoreListener } from "./store.ts";
export {
  type MappingNodeType,
  mappingTypesCompatible,
  schemaNodeType,
} from "./typeCompat.ts";
export type {
  ApplyTransformOptions,
  AtomicValue,
  DocumentValidation,
  EffectItem,
  EffectName,
  EffectParam,
  JSONSchema,
  PathIssueCode,
  PathValidation,
  SchemaPath,
  SchemaPathSegment,
  SchemaTreeNode,
  SourcePointer,
  SourceValidationResult,
  TransformDocument,
  TransformNode,
  ValidateSourceHook,
} from "./types.ts";
export {
  EFFECT_NAMES,
  TRANSFORM_DOCUMENT_KIND,
  TRANSFORM_DOCUMENT_VERSION,
} from "./types.ts";
export {
  FILTER_ONLY_ON_ARRAY_NODE,
  SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH,
  SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY,
  validateDocument,
} from "./validate.ts";
