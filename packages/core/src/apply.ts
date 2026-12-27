import {
  cloneSchema,
  getArrayItemsSchema,
  isBooleanSchema,
  type JSONSchema,
} from "@jse-editor/core";
import { parseTransformDocument } from "./document.ts";
import { fail } from "./error.ts";
import {
  concatScopeAndFrom,
  itemsPointerForArray,
  parseJsonFormsPointer,
  pointerStartsWith,
  propertyPointer,
} from "./pointer.ts";
import { resolveSchemaAtPath } from "./schemaWalk.ts";
import { runSourceValidation } from "./sourceValidation.ts";
import { mappingTypesCompatible, schemaNodeType } from "./typeCompat.ts";
import type {
  ApplyTransformOptions,
  EffectItem,
  EffectParam,
  SourcePointer,
  TransformDocument,
  TransformNode,
} from "./types.ts";

type JsonObject = Record<string, unknown>;

interface IterScope {
  itemsPointer: string;
  index: number;
  element: unknown;
}

interface Runtime {
  source: unknown;
  sourceSchema: JSONSchema;
  targetSchema: JSONSchema;
  scopes: IterScope[];
}

const COMPARISON_NAMES = new Set(["eq", "neq", "gt", "gte", "lt", "lte"]);

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneJson<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function schemaTypeLabel(schema: JSONSchema): string {
  return schemaNodeType(schema) ?? "unknown";
}

function currentItemsPointer(runtime: Runtime): string | undefined {
  return runtime.scopes[runtime.scopes.length - 1]?.itemsPointer;
}

function inIteration(runtime: Runtime): boolean {
  return runtime.scopes.length > 0;
}

function readSchema(schema: JSONSchema, pointer: string, field: string): JSONSchema {
  const path = parseJsonFormsPointer(pointer, field);
  const resolved = resolveSchemaAtPath(schema, path);
  if (!resolved.ok || !resolved.schema) {
    fail("Pointer does not resolve on schema", field, resolved.message ?? `a node at ${pointer}`);
  }
  return resolved.schema;
}

function isArraySchema(schema: JSONSchema): boolean {
  return !isBooleanSchema(schema) && schemaNodeType(schema) === "array";
}

function targetChildSchema(schema: JSONSchema, key: string, field: string): JSONSchema {
  if (isBooleanSchema(schema)) {
    fail("Target schema node cannot hold keys", field, "an object or array schema");
  }
  if (isArraySchema(schema)) {
    const items = getArrayItemsSchema(schema);
    if (!items) fail("Target array is missing items", field, "array items schema");
    return targetChildSchema(items, key, field);
  }
  if (schema.properties?.[key] !== undefined) return schema.properties[key] as JSONSchema;
  if (schema.additionalProperties && schema.additionalProperties !== true) {
    return schema.additionalProperties;
  }
  fail("Target key does not exist on schema", field, `a schema property named ${key}`);
}

function itemsSchemaOf(schema: JSONSchema, field: string): JSONSchema {
  const items = getArrayItemsSchema(schema);
  if (!items) fail("Array schema is missing items", field, "array items schema");
  return items;
}

function resolveNodePointer(node: TransformNode, runtime: Runtime, field: string): string {
  if (inIteration(runtime)) {
    if (node.scope === undefined) {
      fail("Node inside an array iteration must carry scope", field, "one source schema pointer");
    }
    if (Array.isArray(node.scope as unknown)) {
      fail("scope must be one pointer string", field, "a single source schema pointer");
    }
    if (node.from === undefined) {
      fail("Node is missing from", field, "a JSON Forms from pointer");
    }
    const joined = concatScopeAndFrom(node.scope, node.from, field);
    if (node.scope !== "#" && !pointerStartsWith(joined, node.scope)) {
      fail("Concatenated from is not under scope", field, `a node under ${node.scope}`);
    }
    return joined;
  }
  if (node.scope !== undefined) {
    fail(
      "Node outside an array iteration must not carry scope",
      field,
      "a root from pointer without scope",
    );
  }
  if (node.from === undefined) {
    fail("Node is missing from", field, "a complete source pointer from #");
  }
  if (node.from === "") {
    fail("Empty from is only valid with scope", field, "a complete source pointer from #");
  }
  return node.from;
}

function resolveParamPointer(param: SourcePointer, runtime: Runtime, field: string): string {
  return resolveNodePointer(param, runtime, field);
}

function findScope(runtime: Runtime, itemsPointer: string): IterScope | undefined {
  for (let index = runtime.scopes.length - 1; index >= 0; index -= 1) {
    const scope = runtime.scopes[index];
    if (scope?.itemsPointer === itemsPointer) return scope;
  }
  return undefined;
}

function readDataAtPointer(runtime: Runtime, pointer: string, field: string): unknown {
  const path = parseJsonFormsPointer(pointer, field);
  let current: unknown = runtime.source;
  let walked = "#";
  for (const segment of path) {
    if (segment.kind === "property") {
      if (!isPlainObject(current) || !(segment.name in current)) {
        return undefined;
      }
      current = current[segment.name];
      walked = propertyPointer(walked, segment.name);
      continue;
    }
    const itemsPointer = itemsPointerForArray(walked);
    const scope = findScope(runtime, itemsPointer);
    if (!scope) {
      fail(
        "Array items pointer has no open iteration scope",
        field,
        `an open scope for ${itemsPointer}`,
      );
    }
    current = scope.element;
    walked = itemsPointer;
  }
  return current;
}

function expectPresent(value: unknown, field: string, expected: string): unknown {
  if (value === undefined) {
    fail("Missing source value", field, expected);
  }
  return value;
}

function expectArray(value: unknown, field: string, expected: string): unknown[] {
  if (value === undefined) {
    fail("Missing optional source array", field, expected);
  }
  if (!Array.isArray(value)) {
    fail("Source value is not an array", field, expected);
  }
  if (value.length === 0) {
    fail("Source array is empty", field, expected);
  }
  return value;
}

function collectScopes(node: TransformNode, into: string[]): void {
  if (node.scope) into.push(node.scope);
  if (node.effect) {
    for (const item of node.effect) {
      for (const param of item.params) {
        if (typeof param === "object" && param.scope) into.push(param.scope);
      }
    }
  }
  if (node.keys) {
    for (const child of Object.values(node.keys)) collectScopes(child, into);
  }
}

function extraItemsPointers(
  arrayPointer: string,
  node: TransformNode,
  itemsSchema: JSONSchema,
  field: string,
): string[] {
  const startItems = itemsPointerForArray(arrayPointer);
  const scopes: string[] = [];
  if (node.keys) {
    for (const [key, child] of Object.entries(node.keys)) {
      const childSchema = targetChildSchema(itemsSchema, key, `${field}.${key}`);
      if (isArraySchema(childSchema)) continue;
      collectScopes(child, scopes);
    }
  }
  if (node.effect) collectScopes({ effect: node.effect }, scopes);

  const deeper = scopes.filter(
    (scope) =>
      scope !== startItems && pointerStartsWith(scope, startItems) && scope.endsWith("/items"),
  );
  if (deeper.length === 0) return [];

  const unique = [...new Set(deeper)].sort((a, b) => a.length - b.length);
  const deepest = unique[unique.length - 1];
  if (!deepest) return [];
  for (const scope of unique) {
    if (!pointerStartsWith(deepest, scope) && !pointerStartsWith(scope, deepest)) {
      fail(
        "Flatten scopes do not share one source array chain",
        field,
        `scopes under ${startItems}`,
      );
    }
  }

  const extras: string[] = [];
  const startPath = parseJsonFormsPointer(startItems, field);
  const deepPath = parseJsonFormsPointer(deepest, field);
  let pointer = startItems;
  for (let index = startPath.length; index < deepPath.length; index += 1) {
    const segment = deepPath[index];
    if (!segment) break;
    if (segment.kind === "property") {
      pointer = propertyPointer(pointer, segment.name);
    } else {
      pointer = itemsPointerForArray(pointer);
      extras.push(pointer);
    }
  }
  return extras;
}

function hasFilter(node: TransformNode): boolean {
  return Boolean(node.effect?.some((item) => item.name === "filter"));
}

function sourcePointerIsArray(node: TransformNode, runtime: Runtime, field: string): boolean {
  try {
    const pointer = resolveNodePointer(node, runtime, field);
    return isArraySchema(readSchema(runtime.sourceSchema, pointer, pointer));
  } catch {
    return false;
  }
}

function assertFilterPlacement(
  node: TransformNode,
  targetSchema: JSONSchema,
  runtime: Runtime,
  field: string,
  iterating: boolean,
): void {
  if (!hasFilter(node)) return;
  if (isArraySchema(targetSchema) || sourcePointerIsArray(node, runtime, field)) return;
  if (iterating) {
    fail(
      "filter applies only to an array node itself; an atomic key inside an iteration cannot use the filter effect",
      field,
      "filter on the array node",
    );
  }
  fail("filter applies only to an array node itself", field, "an array node");
}

function assertComparisonFilterHandoff(effect: EffectItem[] | undefined, field: string): void {
  if (!effect) return;
  let sawComparison = false;
  for (const item of effect) {
    if (COMPARISON_NAMES.has(item.name)) sawComparison = true;
    if (item.name === "filter" && sawComparison) {
      fail(
        "The rule for handing a comparison result to a later filter is unspecified",
        field,
        "a later decision that names the comparison-to-filter handoff",
      );
    }
  }
}

function isSourcePointer(param: EffectParam): param is SourcePointer {
  return typeof param === "object";
}

function evalParam(param: EffectParam, runtime: Runtime, field: string): unknown {
  if (!isSourcePointer(param)) return param;
  const pointer = resolveParamPointer(param, runtime, field);
  return expectPresent(
    readDataAtPointer(runtime, pointer, pointer),
    pointer,
    "a present source value",
  );
}

function compareValues(name: string, left: unknown, right: unknown, field: string): boolean {
  if (name === "eq") return left === right;
  if (name === "neq") return left !== right;
  if (typeof left !== "number" || typeof right !== "number") {
    fail("Comparison requires numbers", field, "two number values");
  }
  if (name === "gt") return left > right;
  if (name === "gte") return left >= right;
  if (name === "lt") return left < right;
  return left <= right;
}

function applyScalarEffect(
  value: unknown,
  item: EffectItem,
  runtime: Runtime,
  field: string,
): unknown {
  if (item.name === "upperCase" || item.name === "lowerCase") {
    const input =
      item.params.length === 0 ? value : evalParam(item.params[0] as EffectParam, runtime, field);
    if (typeof input !== "string") fail(`${item.name} requires a string`, field, "a string value");
    return item.name === "upperCase" ? input.toUpperCase() : input.toLowerCase();
  }
  if (item.name === "numberToString") {
    const input =
      item.params.length === 0 ? value : evalParam(item.params[0] as EffectParam, runtime, field);
    if (typeof input !== "number")
      fail("numberToString requires a number", field, "a number value");
    return String(input);
  }
  if (item.name === "parseNumber") {
    const input =
      item.params.length === 0 ? value : evalParam(item.params[0] as EffectParam, runtime, field);
    if (typeof input !== "string") fail("parseNumber requires a string", field, "a string value");
    const parsed = Number(input);
    if (!Number.isFinite(parsed))
      fail("parseNumber could not parse a number", field, "a numeric string");
    return parsed;
  }
  if (COMPARISON_NAMES.has(item.name)) {
    if (item.params.length !== 2) {
      fail(`${item.name} requires two params`, field, "two comparison params");
    }
    const left = evalParam(item.params[0] as EffectParam, runtime, field);
    const right = evalParam(item.params[1] as EffectParam, runtime, field);
    return compareValues(item.name, left, right, field);
  }
  return value;
}

function keepFilteredItem(item: EffectItem, runtime: Runtime, field: string): boolean {
  const params = item.params;
  if (params.length === 0) {
    fail("filter requires params", field, "source pointers and optional atomic constants");
  }
  if (
    params.length === 2 &&
    isSourcePointer(params[0] as EffectParam) &&
    !isSourcePointer(params[1] as EffectParam)
  ) {
    return evalParam(params[0] as EffectParam, runtime, field) === params[1];
  }
  if (
    params.length === 2 &&
    !isSourcePointer(params[0] as EffectParam) &&
    isSourcePointer(params[1] as EffectParam)
  ) {
    return params[0] === evalParam(params[1] as EffectParam, runtime, field);
  }
  if (params.every((param) => isSourcePointer(param))) {
    return params.every((param) => Boolean(evalParam(param, runtime, field)));
  }
  fail(
    "Unsupported filter params",
    field,
    "source pointers, optionally paired with an atomic constant",
  );
}

function groupKeyOf(item: EffectItem, runtime: Runtime, field: string): string {
  if (item.params.length !== 1) fail("group requires one key param", field, "one group key");
  const value = evalParam(item.params[0] as EffectParam, runtime, field);
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    fail("group key must be atomic", field, "a string, number, or boolean group key");
  }
  return String(value);
}

function checkCompatible(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  field: string,
  converted: boolean,
): void {
  if (converted) return;
  const sourceType = schemaNodeType(sourceSchema);
  const targetType = schemaNodeType(targetSchema);
  if (!mappingTypesCompatible(sourceType, targetType)) {
    fail(
      "Source and target types do not match",
      field,
      `${schemaTypeLabel(targetSchema)} compatible with ${schemaTypeLabel(sourceSchema)}`,
    );
  }
}

function runtimeTypeOf(value: unknown): string {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function checkRuntimeType(value: unknown, targetSchema: JSONSchema, field: string): void {
  const targetType = schemaNodeType(targetSchema);
  if (!targetType) return;
  const actual = runtimeTypeOf(value);
  if (targetType === "number" && (actual === "number" || actual === "integer")) return;
  if (targetType === "integer" && actual === "integer") return;
  if (actual === targetType) return;
  fail("Transformed value type does not match target schema", field, targetType);
}

function applyEffectsOnValue(
  value: unknown,
  node: TransformNode,
  runtime: Runtime,
  field: string,
): { value: unknown; converted: boolean } {
  if (!node.effect) return { value, converted: false };
  assertComparisonFilterHandoff(node.effect, field);
  let current = value;
  let converted = false;
  for (const item of node.effect) {
    if (item.name === "filter" || item.name === "group") continue;
    current = applyScalarEffect(current, item, runtime, field);
    converted = true;
  }
  return { value: current, converted };
}

function rebuildItem(
  node: TransformNode,
  itemsSchema: JSONSchema,
  runtime: Runtime,
  field: string,
): unknown {
  if (!node.keys) {
    const pointer = currentItemsPointer(runtime);
    if (!pointer) fail("Missing iteration scope", field, "an open array items scope");
    return cloneJson(findScope(runtime, pointer)?.element);
  }
  const out: JsonObject = {};
  for (const [key, child] of Object.entries(node.keys)) {
    const childSchema = targetChildSchema(itemsSchema, key, `${field}.${key}`);
    out[key] = executeNode(child, childSchema, runtime, `${field}.${key}`, true);
  }
  return out;
}

function iterateArray(
  arrayValue: unknown[],
  arrayPointer: string,
  extraItems: string[],
  visit: () => void,
  runtime: Runtime,
  field: string,
): void {
  const itemsPointer = itemsPointerForArray(arrayPointer);
  arrayValue.forEach((element, index) => {
    runtime.scopes.push({ itemsPointer, index, element });
    if (extraItems.length === 0) {
      visit();
    } else {
      walkExtra(element, arrayPointer, extraItems, 0, visit, runtime, field);
    }
    runtime.scopes.pop();
  });
}

function walkExtra(
  currentElement: unknown,
  parentPointer: string,
  extraItems: string[],
  extraIndex: number,
  visit: () => void,
  runtime: Runtime,
  field: string,
): void {
  const itemsPointer = extraItems[extraIndex];
  if (!itemsPointer) {
    visit();
    return;
  }
  const parentItems =
    extraIndex === 0 ? itemsPointerForArray(parentPointer) : extraItems[extraIndex - 1];
  if (!parentItems) {
    fail("Flatten is missing a parent items pointer", field, "a parent array items pointer");
  }
  const relative = itemsPointer.slice(parentItems.length);
  const propertyMatch = /^\/properties\/([^/]+)\/items$/.exec(relative);
  if (!propertyMatch?.[1]) {
    fail("Flatten could not find the inner source array", field, `an array under ${parentItems}`);
  }
  const name = propertyMatch[1].replaceAll("~1", "/").replaceAll("~0", "~");
  const nestedPointer = propertyPointer(parentItems, name);
  const nested = isPlainObject(currentElement) ? currentElement[name] : undefined;
  const nestedArray = expectArray(nested, nestedPointer, "a non-empty source array");
  nestedArray.forEach((element, index) => {
    runtime.scopes.push({ itemsPointer, index, element });
    walkExtra(element, nestedPointer, extraItems, extraIndex + 1, visit, runtime, field);
    runtime.scopes.pop();
  });
}

function executeArrayNode(
  node: TransformNode,
  targetSchema: JSONSchema,
  runtime: Runtime,
  field: string,
): unknown[] {
  const pointer = resolveNodePointer(node, runtime, field);
  const sourceArraySchema = readSchema(runtime.sourceSchema, pointer, pointer);
  if (!isArraySchema(sourceArraySchema) && !isArraySchema(targetSchema)) {
    fail("Array node from does not resolve to an array", pointer, "a source array");
  }
  checkCompatible(sourceArraySchema, targetSchema, field, Boolean(node.effect?.length));
  const raw = readDataAtPointer(runtime, pointer, pointer);
  const arrayValue = expectArray(raw, pointer, "a non-empty source array");
  const itemsSchema = itemsSchemaOf(targetSchema, field);
  const extraItems = extraItemsPointers(pointer, node, itemsSchema, field);
  const filters = node.effect?.filter((item) => item.name === "filter") ?? [];

  assertComparisonFilterHandoff(node.effect, field);
  if (node.effect) {
    for (const item of node.effect) {
      if (item.name === "filter") continue;
      if (item.name === "group") {
        fail(
          "group on an array target must write an object",
          field,
          "a target object schema for group",
        );
      }
      fail(`${item.name} cannot run on an array node`, field, "filter on an array node");
    }
  }

  if (!node.keys && extraItems.length === 0 && filters.length === 0) {
    return cloneJson(arrayValue);
  }

  const out: unknown[] = [];
  iterateArray(
    arrayValue,
    pointer,
    extraItems,
    () => {
      if (filters.some((item) => !keepFilteredItem(item, runtime, field))) return;
      if (!node.keys && extraItems.length === 0) {
        const innermost = runtime.scopes[runtime.scopes.length - 1];
        out.push(cloneJson(innermost?.element));
        return;
      }
      out.push(rebuildItem(node, itemsSchema, runtime, field));
    },
    runtime,
    field,
  );
  return out;
}

function targetHasFixedProperties(schema: JSONSchema): boolean {
  return (
    !isBooleanSchema(schema) &&
    Boolean(schema.properties && Object.keys(schema.properties).length > 0)
  );
}

function targetIsDynamicObject(schema: JSONSchema): boolean {
  return (
    !isBooleanSchema(schema) &&
    !targetHasFixedProperties(schema) &&
    schema.additionalProperties !== undefined &&
    schema.additionalProperties !== false
  );
}

function executeGroupNode(
  node: TransformNode,
  targetSchema: JSONSchema,
  runtime: Runtime,
  field: string,
): JsonObject {
  const pointer = resolveNodePointer(node, runtime, field);
  const raw = readDataAtPointer(runtime, pointer, pointer);
  const arrayValue = expectArray(raw, pointer, "a non-empty source array");
  const groupEffect = node.effect?.find((item) => item.name === "group");
  if (!groupEffect) fail("group node is missing group effect", field, "a group effect");
  assertComparisonFilterHandoff(node.effect, field);

  const grouped = new Map<string, unknown[]>();
  arrayValue.forEach((element, index) => {
    runtime.scopes.push({ itemsPointer: itemsPointerForArray(pointer), index, element });
    if (node.effect) {
      for (const item of node.effect) {
        if (item.name === "filter" && !keepFilteredItem(item, runtime, field)) {
          runtime.scopes.pop();
          return;
        }
      }
    }
    const key = groupKeyOf(groupEffect, runtime, field);
    const bucket = grouped.get(key) ?? [];
    bucket.push(element);
    grouped.set(key, bucket);
    runtime.scopes.pop();
  });

  const out: JsonObject = {};
  const writeGroup = (key: string, items: unknown[]) => {
    const valueSchema =
      !isBooleanSchema(targetSchema) && targetSchema.properties?.[key]
        ? (targetSchema.properties[key] as JSONSchema)
        : !isBooleanSchema(targetSchema) &&
            targetSchema.additionalProperties &&
            targetSchema.additionalProperties !== true
          ? targetSchema.additionalProperties
          : targetSchema;
    const itemsSchema = isArraySchema(valueSchema)
      ? itemsSchemaOf(valueSchema, field)
      : valueSchema;
    const rebuilt: unknown[] = [];
    items.forEach((element, index) => {
      runtime.scopes.push({ itemsPointer: itemsPointerForArray(pointer), index, element });
      rebuilt.push(rebuildItem(node, itemsSchema, runtime, `${field}.${key}`));
      runtime.scopes.pop();
    });
    out[key] = rebuilt;
  };

  if (
    targetHasFixedProperties(targetSchema) &&
    !isBooleanSchema(targetSchema) &&
    targetSchema.properties
  ) {
    for (const key of Object.keys(targetSchema.properties)) {
      writeGroup(key, grouped.get(key) ?? []);
    }
  } else if (targetIsDynamicObject(targetSchema) || !targetHasFixedProperties(targetSchema)) {
    for (const [key, items] of grouped) writeGroup(key, items);
  } else {
    fail("group requires a dynamic or fixed object target", field, "an object target schema");
  }
  return out;
}

function executeNode(
  node: TransformNode,
  targetSchema: JSONSchema,
  runtime: Runtime,
  field: string,
  iterating: boolean,
): unknown {
  if (iterating && node.scope === undefined) {
    fail("Node inside an array iteration must carry scope", field, "one source schema pointer");
  }
  if (!iterating && node.scope !== undefined) {
    fail(
      "Node outside an array iteration must not carry scope",
      field,
      "a root from pointer without scope",
    );
  }
  assertFilterPlacement(node, targetSchema, runtime, field, iterating);

  if (node.effect?.some((item) => item.name === "group")) {
    return executeGroupNode(node, targetSchema, runtime, field);
  }

  if (isArraySchema(targetSchema)) {
    return executeArrayNode(node, targetSchema, runtime, field);
  }

  if (node.keys) {
    const out: JsonObject = {};
    for (const [key, child] of Object.entries(node.keys)) {
      const childSchema = targetChildSchema(targetSchema, key, `${field}.${key}`);
      out[key] = executeNode(child, childSchema, runtime, `${field}.${key}`, iterating);
    }
    if (node.effect) {
      const applied = applyEffectsOnValue(out, node, runtime, field);
      return applied.value;
    }
    return out;
  }

  if (node.from === undefined && !iterating) {
    fail("Node is missing from", field, "a source pointer or nested keys");
  }

  const pointer = resolveNodePointer(node, runtime, field);
  const sourceSchema = readSchema(runtime.sourceSchema, pointer, pointer);
  const raw = expectPresent(
    readDataAtPointer(runtime, pointer, pointer),
    pointer,
    `a value for target ${field}`,
  );
  const applied = applyEffectsOnValue(raw, node, runtime, field);
  checkCompatible(sourceSchema, targetSchema, field, applied.converted);
  checkRuntimeType(applied.value, targetSchema, field);
  return cloneJson(applied.value);
}

function validateTargetValue(value: unknown, schema: JSONSchema, field: string): void {
  if (isBooleanSchema(schema)) {
    if (!schema)
      fail("Target schema rejects every value", field, "a value allowed by the target schema");
    return;
  }
  const type = schemaNodeType(schema);
  if (type) checkRuntimeType(value, schema, field);
  if (type === "object") {
    if (!isPlainObject(value)) fail("Target value is not an object", field, "an object");
    for (const required of schema.required ?? []) {
      if (!(required in value)) {
        fail(
          "Target required key has no value",
          `${field}.${required}`,
          `a value for required key ${required}`,
        );
      }
    }
    if (schema.properties) {
      for (const [key, childSchema] of Object.entries(schema.properties)) {
        if (key in value)
          validateTargetValue(value[key], childSchema as JSONSchema, `${field}.${key}`);
      }
    }
    if (schema.additionalProperties && schema.additionalProperties !== true) {
      for (const [key, child] of Object.entries(value)) {
        if (schema.properties && key in schema.properties) continue;
        validateTargetValue(child, schema.additionalProperties, `${field}.${key}`);
      }
    }
  }
  if (type === "array") {
    if (!Array.isArray(value)) fail("Target value is not an array", field, "an array");
    const items = getArrayItemsSchema(schema);
    if (items) {
      value.forEach((item, index) => {
        validateTargetValue(item, items, `${field}[${index}]`);
      });
    }
  }
}

async function runSourceHook(source: unknown, options: ApplyTransformOptions): Promise<void> {
  const outcome = await runSourceValidation(source, options.sourceSchema, options.validateSource);
  if (outcome.status === "invalid-result") {
    fail(
      "Source validation hook must return a result",
      "validateSource",
      "an object with boolean ok",
    );
  }
  if (outcome.status === "failed") {
    fail(
      "Source JSON failed caller validation",
      "source",
      outcome.issues.join("; ") || "a source document that passes the caller hook",
    );
  }
}

/**
 * Execute a hierarchical transform document. Missing values, missing optional
 * arrays, and empty arrays fail and do not return a target.
 */
export async function applyTransform(
  source: unknown,
  document: TransformDocument | unknown,
  options: ApplyTransformOptions,
): Promise<unknown> {
  if (!options?.sourceSchema) {
    fail("sourceSchema is required", "sourceSchema", "one source JSON Schema");
  }
  const parsed = parseTransformDocument(document);
  await runSourceHook(source, options);
  const targetSchema = options.targetSchema ?? cloneSchema(options.sourceSchema);
  const runtime: Runtime = {
    source,
    sourceSchema: options.sourceSchema,
    targetSchema,
    scopes: [],
  };

  let result: unknown;
  if (!parsed.keys) {
    result = cloneJson(source);
  } else {
    const out: JsonObject = {};
    for (const [key, node] of Object.entries(parsed.keys)) {
      const childSchema = targetChildSchema(targetSchema, key, `keys.${key}`);
      out[key] = executeNode(node, childSchema, runtime, `keys.${key}`, false);
    }
    result = out;
  }

  validateTargetValue(result, targetSchema, "target");
  return result;
}

export function defaultTargetSchema(sourceSchema: JSONSchema): JSONSchema {
  return cloneSchema(sourceSchema);
}
