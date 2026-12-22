import { countItemsSegments } from "./path.ts";
import type { JSONSchema, Mapping, SchemaPath, TransformDocument } from "./types.ts";
import { mappingHasIncompatibleTypes, mappingNeedsTargetArrayAncestor } from "./validate.ts";

type JsonObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneJson<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function propertyNames(path: SchemaPath): string[] {
  return path.filter((segment) => segment.kind === "property").map((segment) => segment.name);
}

function splitAtFirstItems(path: SchemaPath): { before: string[]; after: SchemaPath } | null {
  const index = path.findIndex((segment) => segment.kind === "items");
  if (index < 0) return null;
  return {
    before: propertyNames(path.slice(0, index)),
    after: path.slice(index + 1),
  };
}

function readObjectPath(value: unknown, names: string[]): unknown {
  let current = value;
  for (const name of names) {
    if (!isPlainObject(current)) return undefined;
    current = current[name];
  }
  return current;
}

function ensureObjectPath(root: JsonObject, names: string[]): JsonObject {
  let current = root;
  for (const name of names) {
    const next = current[name];
    if (!isPlainObject(next)) {
      current[name] = {};
    }
    current = current[name] as JsonObject;
  }
  return current;
}

function writeObjectPath(root: JsonObject, names: string[], value: unknown): void {
  if (names.length === 0) return;
  const parentNames = names.slice(0, -1);
  const leaf = names[names.length - 1];
  if (!leaf) return;
  const parent = ensureObjectPath(root, parentNames);
  parent[leaf] = cloneJson(value);
}

function applyCopy(source: unknown, target: JsonObject, mapping: Mapping): void {
  const sourceItems = countItemsSegments(mapping.source);
  const targetItems = countItemsSegments(mapping.target);

  if (sourceItems === 0 && targetItems === 0) {
    const value = readObjectPath(source, propertyNames(mapping.source));
    if (value === undefined) return;
    writeObjectPath(target, propertyNames(mapping.target), value);
    return;
  }

  if (sourceItems === 1 && targetItems === 1) {
    const sourceSplit = splitAtFirstItems(mapping.source);
    const targetSplit = splitAtFirstItems(mapping.target);
    if (!sourceSplit || !targetSplit) return;
    const sourceArray = readObjectPath(source, sourceSplit.before);
    if (!Array.isArray(sourceArray)) return;

    const existing = readObjectPath(target, targetSplit.before);
    const nextArray = sourceArray.map((item, index) => {
      const previous = Array.isArray(existing) ? existing[index] : undefined;
      if (targetSplit.after.length === 0) {
        return cloneJson(item);
      }
      const row: JsonObject = isPlainObject(previous) ? { ...previous } : {};
      const sourceValue = readObjectPath(item, propertyNames(sourceSplit.after));
      if (sourceValue !== undefined) {
        writeObjectPath(row, propertyNames(targetSplit.after), sourceValue);
      }
      return row;
    });
    writeObjectPath(target, targetSplit.before, nextArray);
  }
}

export interface ApplyTransformSchemas {
  sourceSchema: JSONSchema;
  targetSchema: JSONSchema;
}

/**
 * Apply copy mappings as a pure function. Unmapped target fields are omitted.
 * Nested arrays beyond one `items` segment are left unchanged in this version.
 * When schemas are provided, mappings whose source and target types do not
 * match are skipped. There is no type coercion.
 */
export function applyTransform(
  source: unknown,
  document: TransformDocument,
  schemas?: ApplyTransformSchemas,
): JsonObject {
  const target: JsonObject = {};
  for (const mapping of document.mappings) {
    if (mapping.kind !== "copy") continue;
    if (mappingNeedsTargetArrayAncestor(mapping)) continue;
    if (
      schemas &&
      mappingHasIncompatibleTypes(schemas.sourceSchema, schemas.targetSchema, mapping)
    ) {
      continue;
    }
    applyCopy(source, target, mapping);
  }
  return target;
}
