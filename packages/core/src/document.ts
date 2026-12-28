import { fail } from "./error.ts";
import { cloneEffectItem } from "./filter.ts";
import {
  COMPARISON_OPERATORS,
  type ComparisonOperator,
  EFFECT_NAMES,
  type EffectItem,
  type EffectName,
  type EffectParam,
  type FilterBody,
  type FilterCondition,
  type FilterGroup,
  LOGIC_OPERATORS,
  type LogicOperator,
  TRANSFORM_DOCUMENT_KIND,
  TRANSFORM_DOCUMENT_VERSION,
  type TransformDocument,
  type TransformNode,
} from "./types.ts";

const ROOT_KEYS = new Set(["kind", "version", "keys"]);
const NODE_KEYS = new Set(["from", "scope", "keys", "effect"]);
const EFFECT_KEYS = new Set(["name", "params", "body"]);
const CALL_KEYS = new Set(["name", "params"]);
const POINTER_KEYS = new Set(["from", "scope"]);
const EFFECT_NAME_SET = new Set<string>(EFFECT_NAMES);
const COMPARISON_SET = new Set<string>(COMPARISON_OPERATORS);
const LOGIC_SET = new Set<string>(LOGIC_OPERATORS);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAtomic(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function parsePointerParam(value: unknown, field: string): EffectParam {
  if (isAtomic(value)) return value;
  if (!isPlainObject(value)) {
    fail("INVALID_EFFECT_PARAM", field, "a source pointer or an atomic constant");
  }
  for (const key of Object.keys(value)) {
    if (!POINTER_KEYS.has(key)) {
      fail("UNKNOWN_EFFECT_PARAM_KEY", `${field}.${key}`, "from and optional scope");
    }
  }
  if (typeof value.from !== "string") {
    fail("EFFECT_PARAM_MISSING_FROM", field, "a from pointer string");
  }
  if (value.scope !== undefined && typeof value.scope !== "string") {
    fail("SCOPE_NOT_ONE_POINTER", field, "a single source schema pointer");
  }
  return value.scope === undefined
    ? { from: value.from }
    : { from: value.from, scope: value.scope };
}

function callNode(value: unknown, field: string): { name: unknown; params: unknown[] } | undefined {
  if (!isPlainObject(value)) return undefined;
  for (const key of Object.keys(value)) {
    if (!CALL_KEYS.has(key)) {
      fail("UNKNOWN_CONDITION_KEY", `${field}.${key}`, "name and params");
    }
  }
  if (!Array.isArray(value.params)) return undefined;
  return { name: value.name, params: value.params };
}

function parseCondition(value: unknown, field: string): FilterCondition {
  if (isPlainObject(value) && typeof value.name === "string" && LOGIC_SET.has(value.name)) {
    fail("FILTER_GROUP_NESTED", field, "a condition; groups do not nest");
  }
  const node = callNode(value, field);
  if (!node || typeof node.name !== "string" || !COMPARISON_SET.has(node.name)) {
    fail("UNSUPPORTED_CONDITION", field, COMPARISON_OPERATORS.join(", "));
  }
  const name = node.name as ComparisonOperator;
  const params = node.params.map((param, index) =>
    parsePointerParam(param, `${field}.params[${index}]`),
  );
  if (typeof params[0] !== "object") {
    fail("CONDITION_LEFT_NOT_SOURCE", `${field}.params[0]`, "a source operand with scope and from");
  }
  if (name === "in" || name === "notIn") {
    if (params.length < 2) {
      fail("CONDITION_PARAM_COUNT", field, "a source and one or more constants", { name });
    }
    params.slice(1).forEach((param, index) => {
      if (typeof param === "object") {
        fail("CONDITION_RIGHT_NOT_CONSTANT", `${field}.params[${index + 1}]`, "a constant", {
          name,
        });
      }
    });
  } else if (params.length !== 2) {
    fail("CONDITION_PARAM_COUNT", field, "a source and one constant or source", { name });
  }
  return { name, params };
}

function parseFilterGroup(value: unknown, field: string): FilterGroup {
  const node = callNode(value, field);
  if (!node || typeof node.name !== "string" || !LOGIC_SET.has(node.name)) {
    fail("FILTER_GROUP_INVALID", field, 'a group { name: "and" | "or", params: [...] }');
  }
  if (node.params.length === 0) {
    fail("FILTER_GROUP_EMPTY", field, "one or more conditions");
  }
  return {
    name: node.name as LogicOperator,
    params: node.params.map((condition, index) =>
      parseCondition(condition, `${field}.params[${index}]`),
    ),
  };
}

function parseFilterBody(value: unknown, field: string): FilterBody {
  const node = callNode(value, field);
  if (!node || typeof node.name !== "string" || !LOGIC_SET.has(node.name)) {
    fail("FILTER_BODY_INVALID", field, 'a body { name: "and" | "or", params: [groups] }');
  }
  if (node.params.length === 0) {
    fail("FILTER_BODY_EMPTY", field, "one or more condition groups");
  }
  return {
    name: node.name as LogicOperator,
    params: node.params.map((group, index) => parseFilterGroup(group, `${field}.params[${index}]`)),
  };
}

function parseEffectItem(value: unknown, field: string): EffectItem {
  if (!isPlainObject(value)) {
    fail("INVALID_EFFECT_ITEM", field, "an object with name and params");
  }
  for (const key of Object.keys(value)) {
    if (!EFFECT_KEYS.has(key)) {
      fail("UNKNOWN_EFFECT_ITEM_KEY", `${field}.${key}`, "name and params, or a filter body");
    }
  }
  if (typeof value.name !== "string" || !EFFECT_NAME_SET.has(value.name)) {
    fail("UNSUPPORTED_EFFECT", field, EFFECT_NAMES.join(", "));
  }
  if (value.body !== undefined) {
    if (value.name !== "filter") {
      fail("BODY_ONLY_ON_FILTER", `${field}.body`, "params", { name: value.name });
    }
    if (value.params !== undefined) {
      fail("FILTER_BODY_WITH_PARAMS", field, "either body or params");
    }
    return { name: "filter", body: parseFilterBody(value.body, `${field}.body`) };
  }
  if (!Array.isArray(value.params)) {
    fail("EFFECT_PARAMS_NOT_ARRAY", field, "a params array");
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
    fail("INVALID_NODE", field, "an object node");
  }
  for (const key of Object.keys(value)) {
    if (!NODE_KEYS.has(key)) {
      fail("UNKNOWN_NODE_KEY", `${field}.${key}`, "from, scope, keys, or effect");
    }
  }
  if (value.scope !== undefined && typeof value.scope !== "string") {
    fail("SCOPE_NOT_ONE_POINTER", field, "a single source schema pointer");
  }
  if (value.from !== undefined && typeof value.from !== "string") {
    fail("FROM_NOT_STRING", field, "a JSON Forms pointer or empty string");
  }
  const node: TransformNode = {};
  if (typeof value.from === "string") node.from = value.from;
  if (typeof value.scope === "string") node.scope = value.scope;
  if (value.keys !== undefined) {
    if (!isPlainObject(value.keys)) {
      fail("KEYS_NOT_OBJECT", field, "a keys object");
    }
    node.keys = {};
    for (const [name, child] of Object.entries(value.keys)) {
      node.keys[name] = parseNode(child, `${field}.keys.${name}`);
    }
  }
  if (value.effect !== undefined) {
    if (!Array.isArray(value.effect)) {
      fail("EFFECT_NOT_ARRAY", field, "an effect function list");
    }
    node.effect = value.effect.map((item, index) =>
      parseEffectItem(item, `${field}.effect[${index}]`),
    );
  }
  return node;
}

export function parseTransformDocument(input: unknown): TransformDocument {
  if (!isPlainObject(input)) {
    fail("INVALID_DOCUMENT", "document", 'an object with kind "transform"');
  }
  for (const key of Object.keys(input)) {
    if (!ROOT_KEYS.has(key)) {
      fail("UNKNOWN_DOCUMENT_KEY", key, "kind, version, and optional keys");
    }
  }
  if (input.kind !== TRANSFORM_DOCUMENT_KIND) {
    fail("INVALID_DOCUMENT_KIND", "kind", '"transform"');
  }
  if (input.version !== TRANSFORM_DOCUMENT_VERSION) {
    fail("UNSUPPORTED_DOCUMENT_VERSION", "version", "1");
  }
  const document: TransformDocument = {
    kind: TRANSFORM_DOCUMENT_KIND,
    version: TRANSFORM_DOCUMENT_VERSION,
  };
  if (input.keys !== undefined) {
    if (!isPlainObject(input.keys)) {
      fail("KEYS_NOT_OBJECT", "keys", "a keys object");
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
  if (node.scope !== undefined) next.scope = node.scope;
  if (node.from !== undefined) next.from = node.from;
  if (node.keys) {
    next.keys = {};
    for (const [name, child] of Object.entries(node.keys)) {
      next.keys[name] = cloneNode(child);
    }
  }
  if (node.effect) next.effect = node.effect.map(cloneEffectItem);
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
