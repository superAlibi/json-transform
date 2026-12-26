import type { JSONSchema } from "@jse-editor/core";

export type { JSONSchema };

/** Transform document format version. */
export const TRANSFORM_DOCUMENT_VERSION = 1 as const;

export const TRANSFORM_DOCUMENT_KIND = "transform" as const;

/**
 * Structured schema path used by schema-tree walks. Unlike the schema editor
 * UI `string[]` path, array item fields include an explicit `items` segment.
 * Transform documents store JSON Forms pointers, not this path form.
 */
export type SchemaPathSegment = { kind: "property"; name: string } | { kind: "items" };

export type SchemaPath = SchemaPathSegment[];

export type AtomicValue = string | number | boolean;

export interface SourcePointer {
  scope?: string;
  from: string;
}

export type EffectParam = SourcePointer | AtomicValue;

export const EFFECT_NAMES = [
  "filter",
  "group",
  "upperCase",
  "lowerCase",
  "numberToString",
  "parseNumber",
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
] as const;

export type EffectName = (typeof EFFECT_NAMES)[number];

export interface EffectItem {
  name: EffectName;
  params: EffectParam[];
}

export interface TransformNode {
  from?: string;
  scope?: string;
  keys?: Record<string, TransformNode>;
  effect?: EffectItem[];
}

export interface TransformDocument {
  kind: typeof TRANSFORM_DOCUMENT_KIND;
  version: typeof TRANSFORM_DOCUMENT_VERSION;
  keys?: Record<string, TransformNode>;
}

export type PathIssueCode =
  | "empty-path"
  | "unsupported-segment"
  | "not-found"
  | "not-object"
  | "not-array"
  | "boolean-schema";

export interface PathValidation {
  ok: boolean;
  path: SchemaPath;
  schema?: JSONSchema;
  code?: PathIssueCode;
  message?: string;
}

export interface DocumentValidation {
  ok: boolean;
  issues: string[];
}

export interface SchemaTreeNode {
  path: SchemaPath;
  name: string;
  title?: string;
  typeLabel: string;
  schema: JSONSchema;
  mappable: boolean;
  children: SchemaTreeNode[];
}

export interface SourceValidationResult {
  ok: boolean;
  issues?: string[];
}

export type ValidateSourceHook = (
  source: unknown,
  schema: JSONSchema,
) => SourceValidationResult | Promise<SourceValidationResult>;

export interface ApplyTransformOptions {
  sourceSchema: JSONSchema;
  targetSchema?: JSONSchema;
  validateSource?: ValidateSourceHook;
}
