import type { JSONSchema } from "@jse-editor/core";

export type { JSONSchema };

/** Transform document format version. */
export const TRANSFORM_DOCUMENT_VERSION = 1 as const;

/**
 * Structured schema path. Unlike the schema editor UI `string[]` path,
 * array item fields include an explicit `items` segment.
 */
export type SchemaPathSegment = { kind: "property"; name: string } | { kind: "items" };

export type SchemaPath = SchemaPathSegment[];

/** First-version mapping kind: copy the source value onto the target. */
export type MappingKind = "copy";

export interface Mapping {
  id: string;
  source: SchemaPath;
  target: SchemaPath;
  kind: MappingKind;
}

export interface TransformDocument {
  version: typeof TRANSFORM_DOCUMENT_VERSION;
  mappings: Mapping[];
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

export interface MappingValidation {
  ok: boolean;
  mapping: Mapping;
  source: PathValidation;
  target: PathValidation;
  issues: string[];
}

export interface DocumentValidation {
  ok: boolean;
  mappings: MappingValidation[];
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
