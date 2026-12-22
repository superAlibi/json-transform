export { type ApplyTransformSchemas, applyTransform } from "./apply.ts";
export {
  cloneTransformDocument,
  createEmptyTransformDocument,
  createMapping,
  createMappingId,
  findMappingByTarget,
  findMappingsBySource,
  removeMappingById,
  removeMappingByTarget,
  upsertMapping,
} from "./document.ts";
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
  DocumentValidation,
  JSONSchema,
  Mapping,
  MappingKind,
  MappingValidation,
  PathIssueCode,
  PathValidation,
  SchemaPath,
  SchemaPathSegment,
  SchemaTreeNode,
  TransformDocument,
} from "./types.ts";
export { TRANSFORM_DOCUMENT_VERSION } from "./types.ts";
export {
  mappingHasIncompatibleTypes,
  mappingNeedsTargetArrayAncestor,
  SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH,
  SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY,
  validateDocument,
  validateMapping,
} from "./validate.ts";
