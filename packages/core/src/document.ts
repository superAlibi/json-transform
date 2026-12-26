import { fail } from "./error.ts";
import {
  EFFECT_NAMES,
  type EffectItem,
  type EffectName,
  type EffectParam,
  TRANSFORM_DOCUMENT_KIND,
  TRANSFORM_DOCUMENT_VERSION,
  type TransformDocument,
  type TransformNode,
} from "./types.ts";

const ROOT_KEYS = new Set(["kind", "version", "keys"]);
const NODE_KEYS = new Set(["from", "scope", "keys", "effect"]);
const EFFECT_KEYS = new Set(["name", "params"]);
const POINTER_KEYS = new Set(["from", "scope"]);
const EFFECT_NAME_SET = new Set<string>(EFFECT_NAMES);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAtomic(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function parsePointerParam(value: unknown, field: string): EffectParam {
  if (isAtomic(value)) return value;
  if (!isPlainObject(value)) {
    fail("Invalid effect param", field, "a source pointer or an atomic constant");
  }
  for (const key of Object.keys(value)) {
    if (!POINTER_KEYS.has(key)) {
      fail("Unknown effect param key", `${field}.${key}`, "from and optional scope");
    }
  }
  if (typeof value.from !== "string") {
    fail("Effect source param is missing from", field, "a from pointer string");
  }
  if (value.scope !== undefined && typeof value.scope !== "string") {
    fail("scope must be one pointer string", field, "a single source schema pointer");
  }
  return value.scope === undefined
    ? { from: value.from }
    : { from: value.from, scope: value.scope };
}

function parseEffectItem(value: unknown, field: string): EffectItem {
  if (!isPlainObject(value)) {
    fail("Invalid effect item", field, "an object with name and params");
  }
  for (const key of Object.keys(value)) {
    if (!EFFECT_KEYS.has(key)) {
      fail("Unknown effect item key", `${field}.${key}`, "name and params");
    }
  }
  if (typeof value.name !== "string" || !EFFECT_NAME_SET.has(value.name)) {
    fail("Unsupported effect function", field, EFFECT_NAMES.join(", "));
  }
  if (!Array.isArray(value.params)) {
    fail("Effect params must be an array", field, "a params array");
  }
  return {
    name: value.name as EffectName,
    params: value.params.map((param, index) =>
      parsePointerParam(param, `${field}.params[${index}]`),
    ),
  };
}

function parseNode(value: unknown, field: string): TransformNode {
  if (!isPlainObject(value)) {
    fail("Invalid transform node", field, "an object node");
  }
  for (const key of Object.keys(value)) {
    if (!NODE_KEYS.has(key)) {
      fail("Unknown transform node key", `${field}.${key}`, "from, scope, keys, or effect");
    }
  }
  if (value.scope !== undefined && typeof value.scope !== "string") {
    fail("scope must be one pointer string", field, "a single source schema pointer");
  }
  if (value.from !== undefined && typeof value.from !== "string") {
    fail("from must be a pointer string", field, "a JSON Forms pointer or empty string");
  }
  const node: TransformNode = {};
  if (typeof value.from === "string") node.from = value.from;
  if (typeof value.scope === "string") node.scope = value.scope;
  if (value.keys !== undefined) {
    if (!isPlainObject(value.keys)) {
      fail("keys must be an object", field, "a keys object");
    }
    node.keys = {};
    for (const [name, child] of Object.entries(value.keys)) {
      node.keys[name] = parseNode(child, `${field}.keys.${name}`);
    }
  }
  if (value.effect !== undefined) {
    if (!Array.isArray(value.effect)) {
      fail("effect must be an array", field, "an effect function list");
    }
    node.effect = value.effect.map((item, index) =>
      parseEffectItem(item, `${field}.effect[${index}]`),
    );
  }
  return node;
}

export function parseTransformDocument(input: unknown): TransformDocument {
  if (!isPlainObject(input)) {
    fail("Invalid transform document", "document", 'an object with kind "transform"');
  }
  for (const key of Object.keys(input)) {
    if (!ROOT_KEYS.has(key)) {
      fail("Unknown transform document key", key, "kind, version, and optional keys");
    }
  }
  if (input.kind !== TRANSFORM_DOCUMENT_KIND) {
    fail("Invalid transform document kind", "kind", '"transform"');
  }
  if (input.version !== TRANSFORM_DOCUMENT_VERSION) {
    fail("Unsupported transform document version", "version", "1");
  }
  const document: TransformDocument = {
    kind: TRANSFORM_DOCUMENT_KIND,
    version: TRANSFORM_DOCUMENT_VERSION,
  };
  if (input.keys !== undefined) {
    if (!isPlainObject(input.keys)) {
      fail("keys must be an object", "keys", "a keys object");
    }
    document.keys = {};
    for (const [name, child] of Object.entries(input.keys)) {
      document.keys[name] = parseNode(child, `keys.${name}`);
    }
  }
  return document;
}

export function createEmptyTransformDocument(): TransformDocument {
  return { kind: TRANSFORM_DOCUMENT_KIND, version: TRANSFORM_DOCUMENT_VERSION };
}

function cloneNode(node: TransformNode): TransformNode {
  const next: TransformNode = {};
  if (node.from !== undefined) next.from = node.from;
  if (node.scope !== undefined) next.scope = node.scope;
  if (node.keys) {
    next.keys = {};
    for (const [name, child] of Object.entries(node.keys)) {
      next.keys[name] = cloneNode(child);
    }
  }
  if (node.effect) {
    next.effect = node.effect.map((item) => ({
      name: item.name,
      params: item.params.map((param) => (typeof param === "object" ? { ...param } : param)),
    }));
  }
  return next;
}

export function cloneTransformDocument(document: TransformDocument): TransformDocument {
  const next: TransformDocument = {
    kind: TRANSFORM_DOCUMENT_KIND,
    version: TRANSFORM_DOCUMENT_VERSION,
  };
  if (document.keys) {
    next.keys = {};
    for (const [name, child] of Object.entries(document.keys)) {
      next.keys[name] = cloneNode(child);
    }
  }
  return next;
}
