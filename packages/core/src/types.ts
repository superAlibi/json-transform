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

/** An effect called with a flat param list. */
export interface EffectCall {
  name: EffectName;
  params: EffectParam[];
}

export const COMPARISON_OPERATORS = ["eq", "neq", "gt", "gte", "lt", "lte", "in", "notIn"] as const;

export type ComparisonOperator = (typeof COMPARISON_OPERATORS)[number];

export const LOGIC_OPERATORS = ["and", "or"] as const;

export type LogicOperator = (typeof LOGIC_OPERATORS)[number];

/**
 * `{ name, params: [left, right, ...] }`. `left` is a source operand; `right` is
 * a constant or, for `eq` … `lte`, another source operand; `in` / `notIn` take
 * one or more constants.
 */
export interface FilterCondition {
  name: ComparisonOperator;
  params: EffectParam[];
}

/** One level only: a group holds conditions, never another group. */
export interface FilterGroup {
  name: LogicOperator;
  params: FilterCondition[];
}

export interface FilterBody {
  name: LogicOperator;
  params: FilterGroup[];
}

/** A `filter` whose condition is a boolean body evaluated for each element. */
export interface FilterEffect {
  name: "filter";
  body: FilterBody;
}

export type EffectItem = EffectCall | FilterEffect;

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
