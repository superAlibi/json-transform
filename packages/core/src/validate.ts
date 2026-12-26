import type { JSONSchema } from "@jse-editor/core";
import { parseTransformDocument } from "./document.ts";
import { TransformError } from "./error.ts";
import { concatScopeAndFrom, parseJsonFormsPointer } from "./pointer.ts";
import { resolveSchemaAtPath } from "./schemaWalk.ts";
import type { DocumentValidation, TransformDocument, TransformNode } from "./types.ts";

export const SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY =
  "source array item field requires a target array ancestor";

export const SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH = "source and target types do not match";

export const FILTER_ONLY_ON_ARRAY_NODE =
  "filter applies only to an array node itself; an atomic key inside an iteration cannot use the filter effect";

function pointerResolves(schema: JSONSchema, pointer: string): boolean {
  try {
    const path = parseJsonFormsPointer(pointer, pointer);
    return resolveSchemaAtPath(schema, path).ok;
  } catch {
    return false;
  }
}

function walkNode(
  node: TransformNode,
  sourceSchema: JSONSchema,
  iterating: boolean,
  issues: string[],
  field: string,
): void {
  try {
    parseTransformDocument({ kind: "transform", version: 1, keys: { _: node } });
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error));
    return;
  }

  if (iterating && node.scope === undefined) {
    issues.push(`${field}: node inside an array iteration must carry scope`);
  }
  if (!iterating && node.scope !== undefined) {
    issues.push(`${field}: node outside an array iteration must not carry scope`);
  }
  if (node.scope !== undefined && typeof node.scope !== "string") {
    issues.push(`${field}: scope must be one pointer string`);
  }

  try {
    if (node.scope !== undefined && node.from !== undefined) {
      const joined = concatScopeAndFrom(node.scope, node.from, field);
      if (!pointerResolves(sourceSchema, joined)) {
        issues.push(
          `${field}: concatenated pointer ${joined} does not resolve on the source schema`,
        );
      }
    } else if (node.from && node.from !== "") {
      if (!pointerResolves(sourceSchema, node.from)) {
        issues.push(`${field}: from ${node.from} does not resolve on the source schema`);
      }
    }
  } catch (error) {
    issues.push(error instanceof TransformError ? error.message : String(error));
  }

  if (node.effect?.some((item) => item.name === "filter") && !node.keys && iterating) {
    issues.push(`${field}: ${FILTER_ONLY_ON_ARRAY_NODE}`);
  }

  const childIterating = iterating || Boolean(node.keys && node.from);
  if (node.keys) {
    for (const [name, child] of Object.entries(node.keys)) {
      walkNode(child, sourceSchema, childIterating, issues, `${field}.${name}`);
    }
  }
}

export function validateDocument(
  sourceSchema: JSONSchema,
  _targetSchema: JSONSchema,
  document: TransformDocument | unknown,
): DocumentValidation {
  const issues: string[] = [];
  let parsed: TransformDocument;
  try {
    parsed = parseTransformDocument(document);
  } catch (error) {
    return { ok: false, issues: [error instanceof Error ? error.message : String(error)] };
  }
  if (parsed.keys) {
    for (const [name, node] of Object.entries(parsed.keys)) {
      walkNode(node, sourceSchema, false, issues, `keys.${name}`);
    }
  }
  return { ok: issues.length === 0, issues };
}
