import type { JSONSchema } from "@jse-editor/core";
import { countItemsSegments } from "./path.ts";
import { validatePath } from "./schemaWalk.ts";
import { mappingTypesCompatible, schemaNodeType } from "./typeCompat.ts";
import type { DocumentValidation, Mapping, MappingValidation, TransformDocument } from "./types.ts";

/** True when the path reads through an array `items` node. */
function pathReadsInsideArray(path: Mapping["source"]): boolean {
  return countItemsSegments(path) > 0;
}

/**
 * True when the path sits under an array. The array node itself is not an
 * ancestor of that array; its item fields are.
 */
function pathHasArrayAncestor(path: Mapping["target"]): boolean {
  return countItemsSegments(path) > 0;
}

export const SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY =
  "source array item field requires a target array ancestor";

export const SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH = "source and target types do not match";

export function mappingNeedsTargetArrayAncestor(mapping: Mapping): boolean {
  return pathReadsInsideArray(mapping.source) && !pathHasArrayAncestor(mapping.target);
}

/** True when both paths resolve and the endpoint types are incompatible. */
export function mappingHasIncompatibleTypes(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  mapping: Mapping,
): boolean {
  const source = validatePath(sourceSchema, mapping.source);
  const target = validatePath(targetSchema, mapping.target);
  if (!source.ok || !target.ok || !source.schema || !target.schema) return false;
  return !mappingTypesCompatible(schemaNodeType(source.schema), schemaNodeType(target.schema));
}

export function validateMapping(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  mapping: Mapping,
): MappingValidation {
  const source = validatePath(sourceSchema, mapping.source);
  const target = validatePath(targetSchema, mapping.target);
  const issues: string[] = [];
  if (!source.ok) issues.push(`source: ${source.message ?? source.code ?? "invalid"}`);
  if (!target.ok) issues.push(`target: ${target.message ?? target.code ?? "invalid"}`);
  if (mapping.kind !== "copy") issues.push(`unsupported mapping kind: ${mapping.kind}`);
  if (mappingNeedsTargetArrayAncestor(mapping)) {
    issues.push(SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY);
  }
  if (source.ok && target.ok && mappingHasIncompatibleTypes(sourceSchema, targetSchema, mapping)) {
    issues.push(SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH);
  }
  return {
    ok: issues.length === 0,
    mapping,
    source,
    target,
    issues,
  };
}

export function validateDocument(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
): DocumentValidation {
  const mappings = document.mappings.map((mapping) =>
    validateMapping(sourceSchema, targetSchema, mapping),
  );
  const targets = new Set<string>();
  let duplicateTarget = false;
  for (const mapping of document.mappings) {
    const key = JSON.stringify(mapping.target);
    if (targets.has(key)) duplicateTarget = true;
    targets.add(key);
  }
  return {
    ok: mappings.every((item) => item.ok) && !duplicateTarget,
    mappings,
  };
}
