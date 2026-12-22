import {
  deriveEditorFieldType,
  getArrayItemsSchema,
  getSchemaProperties,
  getSchemaTitle,
  isBooleanSchema,
  isObjectSchema,
  type JSONSchema,
} from "@jse-editor/core";
import { appendItems, appendProperty, formatPath } from "./path.ts";
import type { PathValidation, SchemaPath, SchemaTreeNode } from "./types.ts";

function typeLabel(schema: JSONSchema): string {
  if (isBooleanSchema(schema)) return schema ? "any" : "never";
  return deriveEditorFieldType(schema);
}

export function resolveSchemaAtPath(root: JSONSchema, path: SchemaPath): PathValidation {
  if (path.length === 0) {
    return { ok: true, path, schema: root };
  }

  let current: JSONSchema = root;

  for (let index = 0; index < path.length; index += 1) {
    const segment = path[index];
    if (!segment) {
      return {
        ok: false,
        path,
        code: "unsupported-segment",
        message: `Missing path segment at index ${index}`,
      };
    }

    if (isBooleanSchema(current)) {
      return {
        ok: false,
        path,
        code: "boolean-schema",
        message: `Cannot walk boolean schema at ${formatPath(path.slice(0, index))}`,
      };
    }

    if (segment.kind === "property") {
      if (!isObjectSchema(current) || !current.properties) {
        return {
          ok: false,
          path,
          code: "not-object",
          message: `Expected object properties before "${segment.name}"`,
        };
      }
      const next = current.properties[segment.name];
      if (next === undefined) {
        return {
          ok: false,
          path,
          code: "not-found",
          message: `Property "${segment.name}" does not exist`,
        };
      }
      current = next;
      continue;
    }

    if (segment.kind === "items") {
      const items = getArrayItemsSchema(current);
      if (!items) {
        return {
          ok: false,
          path,
          code: "not-array",
          message: `Expected array items at ${formatPath(path.slice(0, index))}`,
        };
      }
      current = items;
      continue;
    }

    return {
      ok: false,
      path,
      code: "unsupported-segment",
      message: "Unsupported path segment",
    };
  }

  return { ok: true, path, schema: current };
}

export function validatePath(schema: JSONSchema, path: SchemaPath): PathValidation {
  if (path.length === 0) {
    return {
      ok: false,
      path,
      code: "empty-path",
      message: "Mapping paths must point at a field, not the schema root",
    };
  }
  return resolveSchemaAtPath(schema, path);
}

function walkProperties(schema: JSONSchema, parentPath: SchemaPath, nodes: SchemaTreeNode[]): void {
  for (const property of getSchemaProperties(schema)) {
    const path = appendProperty(parentPath, property.name);
    const childSchema = property.schema;
    const node: SchemaTreeNode = {
      path,
      name: property.name,
      title: isBooleanSchema(childSchema) ? undefined : getSchemaTitle(childSchema),
      typeLabel: typeLabel(childSchema),
      schema: childSchema,
      mappable: true,
      children: [],
    };

    if (!isBooleanSchema(childSchema) && isObjectSchema(childSchema) && childSchema.properties) {
      walkProperties(childSchema, path, node.children);
    }

    const items = getArrayItemsSchema(childSchema);
    if (items && !isBooleanSchema(items) && isObjectSchema(items) && items.properties) {
      walkProperties(items, appendItems(path), node.children);
    }

    nodes.push(node);
  }
}

/** Object properties and array-item object fields that the first editor can map. */
export function buildSchemaTree(schema: JSONSchema): SchemaTreeNode[] {
  const nodes: SchemaTreeNode[] = [];
  if (isBooleanSchema(schema) || !isObjectSchema(schema)) return nodes;
  walkProperties(schema, [], nodes);
  return nodes;
}

export function listMappablePaths(schema: JSONSchema): SchemaPath[] {
  const paths: SchemaPath[] = [];
  const visit = (nodes: SchemaTreeNode[]) => {
    for (const node of nodes) {
      if (node.mappable) paths.push(node.path);
      visit(node.children);
    }
  };
  visit(buildSchemaTree(schema));
  return paths;
}
