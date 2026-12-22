import type { JSONSchema } from "@jse-editor/core";
import { validatePath } from "./schemaWalk.ts";
import type { DocumentValidation, Mapping, MappingValidation, TransformDocument } from "./types.ts";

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
