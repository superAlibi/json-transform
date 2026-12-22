import { isBooleanSchema, type JSONSchema } from "@jse-editor/core";

/** JSON Schema types that a mapping endpoint may carry in this version. */
export type MappingNodeType = "string" | "number" | "integer" | "boolean" | "object" | "array";

const MAPPING_NODE_TYPES = new Set<string>([
  "string",
  "number",
  "integer",
  "boolean",
  "object",
  "array",
]);

/**
 * Read the mapping type of a schema node. Boolean schemas, missing types,
 * unions, `null`, and editor-only types such as enum/combinator/`$ref` have
 * no mapping type.
 */
export function schemaNodeType(schema: JSONSchema): MappingNodeType | undefined {
  if (isBooleanSchema(schema)) return undefined;
  const raw = schema.type;
  if (typeof raw !== "string" || !MAPPING_NODE_TYPES.has(raw)) return undefined;
  return raw as MappingNodeType;
}

/**
 * Compatible copy types: identical types match, and integer may map onto
 * number. No other widening or coercion is allowed.
 */
export function mappingTypesCompatible(
  sourceType: MappingNodeType | undefined,
  targetType: MappingNodeType | undefined,
): boolean {
  if (!sourceType || !targetType) return false;
  if (sourceType === targetType) return true;
  return sourceType === "integer" && targetType === "number";
}
