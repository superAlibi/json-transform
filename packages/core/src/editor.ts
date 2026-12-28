import {
  deriveEditorFieldType,
  getArrayItemsSchema,
  getSchemaTitle,
  isBooleanSchema,
  type JSONSchema,
} from "@jse-editor/core";
import { cloneTransformDocument } from "./document.ts";
import { formatPath } from "./path.ts";
import {
  concatScopeAndFrom,
  formatJsonFormsPointer,
  itemsPointerForArray,
  parseJsonFormsPointer,
  pointerStartsWith,
  propertyPointer,
} from "./pointer.ts";
import { resolveSchemaAtPath } from "./schemaWalk.ts";
import { type MappingNodeType, mappingTypesCompatible, schemaNodeType } from "./typeCompat.ts";
import type {
  AtomicValue,
  EffectItem,
  EffectName,
  EffectParam,
  SchemaPath,
  SourcePointer,
  TransformDocument,
  TransformNode,
} from "./types.ts";
import {
  FILTER_ONLY_ON_ARRAY_NODE,
  SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH,
  SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY,
} from "./validate.ts";

/** Target key names from the document root, following the target schema hierarchy. */
export type KeyPath = string[];

/**
 * How a target schema node is edited: `array` iterates a source array,
 * `dynamic` is an object with schema-valued `additionalProperties` and no
 * fixed keys (filled by `group`), `object` has fixed keys, `scalar` is a leaf.
 */
export type TargetKind = "scalar" | "object" | "array" | "dynamic";

export interface TargetKeyNode {
  key: string;
  keyPath: KeyPath;
  id: string;
  label: string;
  title?: string;
  schema: JSONSchema;
  type?: MappingNodeType;
  typeLabel: string;
  kind: TargetKind;
  required: boolean;
  children: TargetKeyNode[];
}

export interface SourceFieldNode {
  name: string;
  pointer: string;
  label: string;
  title?: string;
  schema: JSONSchema;
  type?: MappingNodeType;
  typeLabel: string;
  insideArray: boolean;
  children: SourceFieldNode[];
}

export interface ScopeOption {
  pointer: string;
  kind: "items" | "object";
  label: string;
  /** A source array nested under the deepest opened array (flatten). */
  flatten: boolean;
}

export interface KeyContext {
  keyPath: KeyPath;
  targetSchema?: JSONSchema;
  kind?: TargetKind;
  iterating: boolean;
  /** Why this key cannot be mapped yet, such as an array ancestor without a source array. */
  blocked?: string;
  opened: string[];
  scopeOptions: ScopeOption[];
  defaultScope?: string;
}

export interface SourceFieldOption {
  pointer: string;
  from: string;
  label: string;
  type?: MappingNodeType;
  typeLabel: string;
  schema: JSONSchema;
  /** Set on root `from` options whose type does not fit the target key after its `effect`. */
  typeMismatch?: TypeMismatchHint;
}

export type PlanResult = { ok: true; node: TransformNode } | { ok: false; reason: string };

export interface MappingIssue {
  keyPath: KeyPath;
  path: string;
  reason: string;
}

export interface FitResult {
  document: TransformDocument;
  cleared: MappingIssue[];
}

export type GroupKeyChoices =
  | { mode: "choices"; values: AtomicValue[] }
  | { mode: "typed" }
  | { mode: "none" };

export const SCALAR_CONVERSIONS = [
  "upperCase",
  "lowerCase",
  "numberToString",
  "parseNumber",
] as const satisfies readonly EffectName[];

export const COMPARISONS = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
] as const satisfies readonly EffectName[];

const COMPARISON_SET = new Set<string>(COMPARISONS);
const ATOMIC_TYPES = new Set<MappingNodeType>(["string", "number", "integer", "boolean"]);

// ---------------------------------------------------------------------------
// Schema helpers

function isObjectLike(schema: JSONSchema): schema is Exclude<JSONSchema, boolean> {
  return !isBooleanSchema(schema);
}

function safeParse(pointer: string): SchemaPath | undefined {
  try {
    return parseJsonFormsPointer(pointer, pointer);
  } catch {
    return undefined;
  }
}

export function sourceSchemaAt(schema: JSONSchema, pointer: string): JSONSchema | undefined {
  const path = safeParse(pointer);
  if (!path) return undefined;
  const resolved = resolveSchemaAtPath(schema, path);
  return resolved.ok ? resolved.schema : undefined;
}

function typeLabelOf(schema: JSONSchema): string {
  if (isBooleanSchema(schema)) return schema ? "any" : "never";
  return deriveEditorFieldType(schema);
}

function titleOf(schema: JSONSchema): string | undefined {
  return isBooleanSchema(schema) ? undefined : getSchemaTitle(schema);
}

function objectProperties(schema: JSONSchema): [string, JSONSchema][] {
  if (!isObjectLike(schema) || !schema.properties) return [];
  return Object.entries(schema.properties) as [string, JSONSchema][];
}

function requiredSet(schema: JSONSchema): Set<string> {
  return new Set(isObjectLike(schema) ? (schema.required ?? []) : []);
}

export function targetKindOf(schema: JSONSchema): TargetKind {
  if (!isObjectLike(schema)) return "scalar";
  const type = schemaNodeType(schema);
  if (type === "array") return "array";
  if (type === "object" || schema.properties) {
    if (schema.properties && Object.keys(schema.properties).length > 0) return "object";
    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
      return "dynamic";
    }
    return "object";
  }
  return "scalar";
}

/** Fixed child keys of a target node: object properties, array item properties, or group item properties. */
function targetChildEntries(schema: JSONSchema): [string, JSONSchema, boolean][] {
  const kind = targetKindOf(schema);
  let container: JSONSchema | undefined;
  if (kind === "object") container = schema;
  if (kind === "array") container = getArrayItemsSchema(schema) ?? undefined;
  if (
    kind === "dynamic" &&
    isObjectLike(schema) &&
    typeof schema.additionalProperties === "object"
  ) {
    const value = schema.additionalProperties;
    container =
      targetKindOf(value) === "array" ? (getArrayItemsSchema(value) ?? undefined) : undefined;
  }
  if (!container || targetKindOf(container) !== "object") return [];
  const required = requiredSet(container);
  return objectProperties(container).map(([name, child]) => [name, child, required.has(name)]);
}

function targetChildSchema(schema: JSONSchema, key: string): JSONSchema | undefined {
  return targetChildEntries(schema).find(([name]) => name === key)?.[1];
}

export function keyPathId(keyPath: KeyPath): string {
  return JSON.stringify(keyPath);
}

export function keyPathLabel(keyPath: KeyPath): string {
  return keyPath.join(".");
}

/** Target keys that the editor shows, following the target schema hierarchy. */
export function buildTargetKeyTree(targetSchema: JSONSchema): TargetKeyNode[] {
  const walk = (schema: JSONSchema, parent: KeyPath): TargetKeyNode[] =>
    targetChildEntries(schema).map(([key, child, required]) => {
      const keyPath = [...parent, key];
      return {
        key,
        keyPath,
        id: keyPathId(keyPath),
        label: keyPathLabel(keyPath),
        title: titleOf(child),
        schema: child,
        type: schemaNodeType(child),
        typeLabel: typeLabelOf(child),
        kind: targetKindOf(child),
        required,
        children: walk(child, keyPath),
      };
    });
  if (targetKindOf(targetSchema) !== "object") return [];
  return walk(targetSchema, []);
}

export function targetSchemaAtKeyPath(
  targetSchema: JSONSchema,
  keyPath: KeyPath,
): JSONSchema | undefined {
  let current: JSONSchema | undefined = targetSchema;
  for (const key of keyPath) {
    if (!current) return undefined;
    current = targetChildSchema(current, key);
  }
  return current;
}

/** Source schema tree with array items, so fields inside arrays can be dragged. */
export function buildSourceFieldTree(sourceSchema: JSONSchema): SourceFieldNode[] {
  const walk = (schema: JSONSchema, pointer: string, insideArray: boolean): SourceFieldNode[] => {
    const nodes: SourceFieldNode[] = [];
    for (const [name, child] of objectProperties(schema)) {
      const childPointer = propertyPointer(pointer, name);
      nodes.push(fieldNode(name, child, childPointer, insideArray));
    }
    return nodes;
  };
  const fieldNode = (
    name: string,
    schema: JSONSchema,
    pointer: string,
    insideArray: boolean,
  ): SourceFieldNode => {
    const node: SourceFieldNode = {
      name,
      pointer,
      label: pointerLabel(pointer),
      title: titleOf(schema),
      schema,
      type: schemaNodeType(schema),
      typeLabel: typeLabelOf(schema),
      insideArray,
      children: [],
    };
    if (schemaNodeType(schema) === "array") {
      const items = getArrayItemsSchema(schema);
      const itemsPointer = itemsPointerForArray(pointer);
      if (items && objectProperties(items).length > 0) {
        node.children = walk(items, itemsPointer, true);
      } else if (items) {
        node.children = [fieldNode("[item]", items, itemsPointer, true)];
      }
    } else if (objectProperties(schema).length > 0) {
      node.children = walk(schema, pointer, insideArray);
    }
    return node;
  };
  return walk(sourceSchema, "#", false);
}

// ---------------------------------------------------------------------------
// Pointer helpers

/** Human label for a source pointer, such as `orders[].lines[].sku`. */
export function pointerLabel(pointer: string): string {
  const path = safeParse(pointer);
  if (!path) return pointer;
  if (path.length === 0) return "(root)";
  return formatPath(path);
}

function pathAfter(scope: string, pointer: string): SchemaPath | undefined {
  if (!pointerStartsWith(pointer, scope)) return undefined;
  const scopePath = safeParse(scope);
  const fullPath = safeParse(pointer);
  if (!scopePath || !fullPath) return undefined;
  return fullPath.slice(scopePath.length);
}

export function pointerCrossesItems(pointer: string): boolean {
  return Boolean(safeParse(pointer)?.some((segment) => segment.kind === "items"));
}

/** Relative `from` for a pointer read under `scope`. Reading the scope node itself is `""`. */
export function relativeFrom(scope: string, pointer: string): string {
  if (pointer === scope) return "";
  const rest = pathAfter(scope, pointer);
  if (!rest) throw new Error(`${pointer} is not under scope ${scope}`);
  return formatJsonFormsPointer(rest);
}

/** Label for a `from` relative to a scope, such as `address.city`. */
export function relativeLabel(scope: string | undefined, pointer: string): string {
  if (!scope) return pointerLabel(pointer);
  if (scope === pointer) return scope.endsWith("/items") ? "(element)" : "(this object)";
  const rest = pathAfter(scope, pointer);
  return rest ? formatPath(rest) : pointerLabel(pointer);
}

export function scopeLabel(pointer: string): string {
  if (pointer === "#") return "(root object)";
  const label = pointerLabel(pointer);
  return pointer.endsWith("/items") ? `${label} element` : label;
}

/** A scope can execute a read when the pointer sits under it with no further `items` step. */
export function scopeCanExecute(scope: string, pointer: string): boolean {
  const rest = pathAfter(scope, pointer);
  if (!rest) return false;
  return rest.every((segment) => segment.kind === "property");
}

/** Absolute source pointer a node or effect param reads. */
export function sourcePointerOf(
  pointer: SourcePointer | TransformNode,
  iterating: boolean,
): string | undefined {
  if (pointer.from === undefined) return undefined;
  if (iterating) {
    if (pointer.scope === undefined) return undefined;
    try {
      return concatScopeAndFrom(pointer.scope, pointer.from, "from");
    } catch {
      return undefined;
    }
  }
  if (pointer.scope !== undefined || pointer.from === "") return undefined;
  return safeParse(pointer.from) ? pointer.from : undefined;
}

// ---------------------------------------------------------------------------
// Scope list

function nestedArrayItems(sourceSchema: JSONSchema, itemsPointer: string): string[] {
  const out: string[] = [];
  const walk = (schema: JSONSchema, pointer: string) => {
    for (const [name, child] of objectProperties(schema)) {
      const childPointer = propertyPointer(pointer, name);
      if (schemaNodeType(child) === "array") {
        const items = getArrayItemsSchema(child);
        const childItems = itemsPointerForArray(childPointer);
        out.push(childItems);
        if (items) walk(items, childItems);
      } else {
        walk(child, childPointer);
      }
    }
  };
  const base = sourceSchemaAt(sourceSchema, itemsPointer);
  if (base) walk(base, itemsPointer);
  return out;
}

function ancestorObjects(sourceSchema: JSONSchema, deepest: string): string[] {
  const path = safeParse(deepest);
  if (!path) return [];
  const out: string[] = [];
  for (let length = 0; length < path.length; length += 1) {
    const last = path[length - 1];
    if (length > 0 && last?.kind !== "property") continue;
    const pointer = formatJsonFormsPointer(path.slice(0, length));
    const schema = sourceSchemaAt(sourceSchema, pointer);
    if (schema && schemaNodeType(schema) === "object") out.push(pointer);
  }
  return out;
}

function chainCompatible(a: string, b: string): boolean {
  return pointerStartsWith(a, b) || pointerStartsWith(b, a);
}

function scopeOptionsFrom(
  sourceSchema: JSONSchema,
  opened: string[],
  allowFlatten: boolean,
  siblingScopes: string[],
): ScopeOption[] {
  const deepest = opened[opened.length - 1];
  if (!deepest) return [];
  const options: ScopeOption[] = opened.map((pointer) => ({
    pointer,
    kind: "items",
    label: scopeLabel(pointer),
    flatten: false,
  }));
  if (allowFlatten) {
    const used = siblingScopes.filter(
      (scope) => scope !== deepest && pointerStartsWith(scope, deepest) && scope.endsWith("/items"),
    );
    for (const pointer of nestedArrayItems(sourceSchema, deepest)) {
      if (!used.every((scope) => chainCompatible(scope, pointer))) continue;
      options.push({ pointer, kind: "items", label: scopeLabel(pointer), flatten: true });
    }
  }
  for (const pointer of ancestorObjects(sourceSchema, deepest)) {
    options.push({ pointer, kind: "object", label: scopeLabel(pointer), flatten: false });
  }
  return options;
}

function hasEffect(node: TransformNode | undefined, name: EffectName): boolean {
  return Boolean(node?.effect?.some((item) => item.name === name));
}

interface WalkState {
  iterating: boolean;
  opened: string[];
  openerKind?: TargetKind;
  openerNode?: TransformNode;
}

/**
 * Scope context of a target key. With `interior`, the key's own array or
 * group iteration is opened too, which is the context of its `filter` /
 * `group` params.
 */
export function keyContext(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
  keyPath: KeyPath,
  options: { interior?: boolean } = {},
): KeyContext {
  const state: WalkState = { iterating: false, opened: [] };
  const base = (): KeyContext => ({
    keyPath,
    iterating: state.iterating,
    opened: [...state.opened],
    scopeOptions: [],
  });
  let schema: JSONSchema | undefined = targetSchema;
  let keys = document.keys;
  const openLimit = options.interior ? keyPath.length : keyPath.length - 1;
  for (let index = 0; index < keyPath.length; index += 1) {
    const key = keyPath[index] as string;
    const childSchema: JSONSchema | undefined = schema ? targetChildSchema(schema, key) : undefined;
    if (!childSchema) {
      return {
        ...base(),
        blocked: `Target key ${keyPathLabel(keyPath)} is not on the target schema`,
      };
    }
    const node: TransformNode | undefined = keys?.[key];
    if (index < openLimit) {
      const kind = targetKindOf(childSchema);
      const label = keyPathLabel(keyPath.slice(0, index + 1));
      if (kind === "array" || kind === "dynamic") {
        if (kind === "dynamic" && !hasEffect(node, "group")) {
          return {
            ...base(),
            targetSchema: childSchema,
            blocked: `Add a group effect and choose the source array on ${label} first`,
          };
        }
        if (!node || node.from === undefined) {
          return {
            ...base(),
            targetSchema: childSchema,
            blocked: `Choose the source array on ${label} first`,
          };
        }
        const pointer = sourcePointerOf(node, state.iterating);
        const sourceNode = pointer ? sourceSchemaAt(sourceSchema, pointer) : undefined;
        if (!pointer || !sourceNode || schemaNodeType(sourceNode) !== "array") {
          return { ...base(), blocked: `${label} does not read a source array` };
        }
        state.opened.push(itemsPointerForArray(pointer));
        state.iterating = true;
        state.openerKind = kind;
        state.openerNode = node;
      }
    }
    schema = childSchema;
    keys = node?.keys;
  }
  const kind = schema ? targetKindOf(schema) : undefined;
  const selfOpens = options.interior && (kind === "array" || kind === "dynamic");
  const allowFlatten =
    state.openerKind === "array" && (selfOpens || (kind !== "array" && kind !== "dynamic"));
  const siblingScopes: string[] = [];
  if (allowFlatten && state.openerNode) {
    const own = options.interior ? undefined : nodeAt(document, keyPath);
    const collect = (node: TransformNode) => {
      if (node === own) return;
      if (node.scope) siblingScopes.push(node.scope);
      for (const item of node.effect ?? []) {
        for (const param of item.params) {
          if (typeof param === "object" && param.scope) siblingScopes.push(param.scope);
        }
      }
      for (const child of Object.values(node.keys ?? {})) collect(child);
    };
    collect(state.openerNode);
  }
  const scopeOptions = scopeOptionsFrom(sourceSchema, state.opened, allowFlatten, siblingScopes);
  return {
    keyPath,
    targetSchema: schema,
    kind,
    iterating: state.iterating,
    opened: [...state.opened],
    scopeOptions,
    defaultScope: state.opened[state.opened.length - 1],
  };
}

export function executableScopes(context: KeyContext, pointer: string): ScopeOption[] {
  return context.scopeOptions.filter((option) => scopeCanExecute(option.pointer, pointer));
}

// ---------------------------------------------------------------------------
// Source field options and type checks

/**
 * Source fields readable under `scope` (or from the root without scope). The
 * walk follows object properties and stops at arrays, so it never offers a
 * read that the scope cannot execute.
 */
export function sourceFieldsUnderScope(
  sourceSchema: JSONSchema,
  scope?: string,
): SourceFieldOption[] {
  const base = scope ?? "#";
  const baseSchema = sourceSchemaAt(sourceSchema, base);
  if (!baseSchema) return [];
  const out: SourceFieldOption[] = [];
  const push = (pointer: string, schema: JSONSchema) => {
    out.push({
      pointer,
      from: scope ? relativeFrom(scope, pointer) : pointer,
      label: relativeLabel(scope, pointer),
      type: schemaNodeType(schema),
      typeLabel: typeLabelOf(schema),
      schema,
    });
  };
  if (scope?.endsWith("/items")) push(scope, baseSchema);
  const walk = (schema: JSONSchema, pointer: string) => {
    for (const [name, child] of objectProperties(schema)) {
      const childPointer = propertyPointer(pointer, name);
      push(childPointer, child);
      if (schemaNodeType(child) !== "array") walk(child, childPointer);
    }
  };
  walk(baseSchema, base);
  return out;
}

function conversionOutput(
  name: EffectName,
  input: MappingNodeType | undefined,
  hasParam: boolean,
): { type?: MappingNodeType; issue?: string } {
  if (COMPARISON_SET.has(name)) return { type: "boolean" };
  if (name === "upperCase" || name === "lowerCase") {
    if (!hasParam && input !== "string") return { issue: `${name} needs a string value` };
    return { type: "string" };
  }
  if (name === "numberToString") {
    if (!hasParam && input !== "number" && input !== "integer") {
      return { issue: "numberToString needs a number value" };
    }
    return { type: "string" };
  }
  if (name === "parseNumber") {
    if (!hasParam && input !== "string") return { issue: "parseNumber needs a string value" };
    return { type: "number" };
  }
  return { type: input };
}

/** Type after the node's scalar `effect` chain. `filter` / `group` do not change the value type. */
export function effectOutputType(
  input: MappingNodeType | undefined,
  effect: EffectItem[] | undefined,
): { type?: MappingNodeType; converted: boolean; issue?: string } {
  let type = input;
  let converted = false;
  for (const item of effect ?? []) {
    if (item.name === "filter" || item.name === "group") continue;
    const next = conversionOutput(item.name, type, item.params.length > 0);
    if (next.issue) return { converted: true, issue: next.issue };
    type = next.type;
    converted = true;
  }
  return { type, converted };
}

export function sourceFitsTarget(
  sourceNode: JSONSchema,
  targetNode: JSONSchema,
  effect: EffectItem[] | undefined,
): { ok: boolean; reason?: string } {
  const kind = targetKindOf(targetNode);
  const sourceType = schemaNodeType(sourceNode);
  if (kind === "dynamic" && effect?.some((item) => item.name === "group")) {
    return sourceType === "array"
      ? { ok: true }
      : { ok: false, reason: "group reads a source array" };
  }
  const output = effectOutputType(sourceType, effect);
  if (output.issue) return { ok: false, reason: output.issue };
  const targetType = schemaNodeType(targetNode);
  if (mappingTypesCompatible(output.type, targetType)) return { ok: true };
  return {
    ok: false,
    reason: `${SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH}: target expects ${targetType ?? typeLabelOf(targetNode)}, source gives ${output.type ?? typeLabelOf(sourceNode)}`,
  };
}

/** Source fields under `scope` whose type fits the target key. */
export function compatibleFieldOptions(
  sourceSchema: JSONSchema,
  targetNode: JSONSchema,
  effect: EffectItem[] | undefined,
  scope?: string,
): SourceFieldOption[] {
  return sourceFieldsUnderScope(sourceSchema, scope).filter(
    (option) => sourceFitsTarget(option.schema, targetNode, effect).ok,
  );
}

function opensIteration(targetNode: JSONSchema, effect: EffectItem[] | undefined): boolean {
  const kind = targetKindOf(targetNode);
  return (
    kind === "array" ||
    (kind === "dynamic" && Boolean(effect?.some((item) => item.name === "group")))
  );
}

/**
 * `from` options for a target key: every source field readable under `scope`
 * (or from the root through object properties, never through an array).
 * Types are not filtered; an option whose type does not fit carries
 * `typeMismatch`. A target array or group node opens an iteration, so it
 * still needs a compatible source array.
 */
export function markedFieldOptions(
  sourceSchema: JSONSchema,
  targetNode: JSONSchema,
  effect: EffectItem[] | undefined,
  scope?: string,
): SourceFieldOption[] {
  if (opensIteration(targetNode, effect)) {
    return compatibleFieldOptions(sourceSchema, targetNode, effect, scope);
  }
  return sourceFieldsUnderScope(sourceSchema, scope).map((option) => {
    const typeMismatch = typeMismatchHint(option.schema, targetNode, effect);
    return typeMismatch ? { ...option, typeMismatch } : option;
  });
}

/** `from` options for a target key outside any iteration. */
export function rootFieldOptions(
  sourceSchema: JSONSchema,
  targetNode: JSONSchema,
  effect: EffectItem[] | undefined,
): SourceFieldOption[] {
  return markedFieldOptions(sourceSchema, targetNode, effect);
}

export interface TypeMismatchHint {
  reason: string;
  /** Scalar conversions that make the value fit when appended to the node's `effect`. */
  conversions: EffectName[];
}

/**
 * Why a mapped source does not fit the target type after the node's `effect`,
 * and which conversions would fix it. The executor checks the type after the
 * conversions, so a mismatch without a fitting conversion fails at run time.
 */
export function typeMismatchHint(
  sourceNode: JSONSchema,
  targetNode: JSONSchema,
  effect: EffectItem[] | undefined,
): TypeMismatchHint | undefined {
  const fit = sourceFitsTarget(sourceNode, targetNode, effect);
  if (fit.ok) return undefined;
  const conversions =
    targetKindOf(targetNode) === "scalar"
      ? SCALAR_CONVERSIONS.filter(
          (name) =>
            sourceFitsTarget(sourceNode, targetNode, [...(effect ?? []), { name, params: [] }]).ok,
        )
      : [];
  return { reason: fit.reason ?? SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH, conversions };
}

/** Atomic source fields under `scope`, for effect params. */
export function atomicFieldOptions(sourceSchema: JSONSchema, scope?: string): SourceFieldOption[] {
  return sourceFieldsUnderScope(sourceSchema, scope).filter(
    (option) => option.type !== undefined && ATOMIC_TYPES.has(option.type),
  );
}

export function groupKeyChoices(schema: JSONSchema | undefined): GroupKeyChoices {
  if (!schema || isBooleanSchema(schema)) return { mode: "none" };
  if (Array.isArray(schema.enum)) {
    return {
      mode: "choices",
      values: schema.enum.filter(
        (value): value is AtomicValue =>
          typeof value === "string" || typeof value === "number" || typeof value === "boolean",
      ),
    };
  }
  if (Array.isArray(schema.oneOf)) {
    const values: AtomicValue[] = [];
    for (const branch of schema.oneOf) {
      if (isBooleanSchema(branch as JSONSchema)) continue;
      const value = (branch as { const?: unknown }).const;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        values.push(value);
      }
    }
    if (values.length > 0) return { mode: "choices", values };
  }
  const type = schemaNodeType(schema);
  if (type === "string") return { mode: "typed" };
  return { mode: "none" };
}

/** Effect functions the editor offers on a target node. */
export function allowedEffectNames(kind: TargetKind | undefined): EffectName[] {
  if (kind === "array") return ["filter"];
  if (kind === "dynamic") return ["group"];
  if (kind === "scalar") return [...SCALAR_CONVERSIONS, ...COMPARISONS];
  return [];
}

export function isComparison(name: EffectName): boolean {
  return COMPARISON_SET.has(name);
}

// ---------------------------------------------------------------------------
// Document edits

export function nodeAt(document: TransformDocument, keyPath: KeyPath): TransformNode | undefined {
  let keys = document.keys;
  let node: TransformNode | undefined;
  for (const key of keyPath) {
    node = keys?.[key];
    if (!node) return undefined;
    keys = node.keys;
  }
  return node;
}

/**
 * Plan the node a source pointer writes onto a target key. Rejects reads
 * inside a source array without an opened target array ancestor, and scopes
 * that cannot execute the read. Type mismatches are rejected only on nodes
 * that open an iteration.
 */
export function planSourceMapping(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
  keyPath: KeyPath,
  pointer: string,
  preferredScope?: string,
): PlanResult {
  const context = keyContext(sourceSchema, targetSchema, document, keyPath);
  if (context.blocked) return { ok: false, reason: context.blocked };
  const targetNode = context.targetSchema;
  if (!targetNode) return { ok: false, reason: `Target key ${keyPathLabel(keyPath)} is missing` };
  const sourceNode = sourceSchemaAt(sourceSchema, pointer);
  if (!sourceNode) return { ok: false, reason: `Source ${pointer} is not on the source schema` };
  const existing = nodeAt(document, keyPath);
  const effect = existing?.effect;
  if (opensIteration(targetNode, effect)) {
    const fit = sourceFitsTarget(sourceNode, targetNode, effect);
    if (!fit.ok) {
      return {
        ok: false,
        reason: `${fit.reason} (${pointerLabel(pointer)} → ${keyPathLabel(keyPath)})`,
      };
    }
  }

  const next: TransformNode = {};
  if (!context.iterating) {
    if (pointerCrossesItems(pointer)) {
      return {
        ok: false,
        reason: `${SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY}: ${pointerLabel(pointer)} is inside a source array and ${keyPathLabel(keyPath)} has no target array ancestor`,
      };
    }
    next.from = pointer;
  } else {
    const executable = executableScopes(context, pointer);
    if (executable.length === 0) {
      return {
        ok: false,
        reason: `${SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY}: ${pointerLabel(pointer)} is not readable from the opened scopes of ${keyPathLabel(keyPath)}`,
      };
    }
    const preferred =
      executable.find((option) => option.pointer === preferredScope) ??
      executable.find((option) => option.pointer === existing?.scope) ??
      [...executable].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "items" ? -1 : 1;
        return b.pointer.length - a.pointer.length;
      })[0];
    if (!preferred) return { ok: false, reason: "No executable scope" };
    next.scope = preferred.pointer;
    next.from = relativeFrom(preferred.pointer, pointer);
  }

  if (effect) next.effect = effect.map(cloneEffect);
  const kind = context.kind;
  if ((kind === "array" || kind === "dynamic") && existing?.keys) {
    const previous = sourcePointerOf(existing, context.iterating);
    if (previous === pointer) {
      next.keys = cloneTransformDocument({
        kind: "transform",
        version: 1,
        keys: existing.keys,
      }).keys;
    }
  }
  return { ok: true, node: next };
}

function cloneEffect(item: EffectItem): EffectItem {
  return {
    name: item.name,
    params: item.params.map((param) => (typeof param === "object" ? { ...param } : param)),
  };
}

/**
 * Write a node at a key path. Missing object ancestors become `keys`
 * containers; inside an iteration a container carries the deepest opened
 * scope. An object ancestor that was a direct copy turns into a container.
 */
export function writeNodeAt(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
  keyPath: KeyPath,
  node: TransformNode | undefined,
): TransformDocument {
  const next = cloneTransformDocument(document);
  if (keyPath.length === 0) return next;
  next.keys ??= {};
  let keys = next.keys;
  let schema: JSONSchema | undefined = targetSchema;
  let iterating = false;
  let deepest: string | undefined;
  for (let index = 0; index < keyPath.length - 1; index += 1) {
    const key = keyPath[index] as string;
    const childSchema: JSONSchema | undefined = schema ? targetChildSchema(schema, key) : undefined;
    const kind = childSchema ? targetKindOf(childSchema) : "object";
    keys[key] ??= {};
    const container = keys[key] as TransformNode;
    if (kind === "array" || kind === "dynamic") {
      const pointer = sourcePointerOf(container, iterating);
      if (pointer) {
        deepest = itemsPointerForArray(pointer);
        iterating = true;
      }
    } else {
      if (container.from !== undefined && !container.keys) {
        delete container.from;
        delete container.effect;
      }
      if (iterating && container.scope === undefined && deepest) container.scope = deepest;
      if (!iterating) delete container.scope;
    }
    container.keys ??= {};
    keys = container.keys;
    schema = childSchema;
  }
  const last = keyPath[keyPath.length - 1] as string;
  if (node) {
    keys[last] = node;
  } else {
    delete keys[last];
    pruneEmptyContainers(next, keyPath.slice(0, -1), sourceSchema, targetSchema);
  }
  return next;
}

function pruneEmptyContainers(
  document: TransformDocument,
  keyPath: KeyPath,
  _sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
): void {
  for (let length = keyPath.length; length > 0; length -= 1) {
    const path = keyPath.slice(0, length);
    const node = nodeAt(document, path);
    const schema = targetSchemaAtKeyPath(targetSchema, path);
    if (!node || !schema) return;
    const kind = targetKindOf(schema);
    if (kind === "array" || kind === "dynamic") return;
    if (Object.keys(node.keys ?? {}).length > 0 || node.from !== undefined || node.effect) return;
    const parentKeys = length === 1 ? document.keys : nodeAt(document, path.slice(0, -1))?.keys;
    if (parentKeys) delete parentKeys[path[path.length - 1] as string];
  }
}

export function setArrayMode(
  document: TransformDocument,
  keyPath: KeyPath,
  mode: "copy" | "keys",
): TransformDocument {
  const next = cloneTransformDocument(document);
  const node = nodeAt(next, keyPath);
  if (!node) return next;
  if (mode === "copy") delete node.keys;
  else node.keys ??= {};
  return next;
}

/**
 * Switch the scope of a key inside an iteration. A different scope drops the
 * key's `from`, and on an array or group node the item `keys` read through
 * it; the `effect` stays. A node left with no `effect` and no `keys` is
 * removed, so no half-mapped node stays behind.
 */
export function switchScope(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
  keyPath: KeyPath,
  scope: string,
): TransformDocument {
  const node = nodeAt(document, keyPath);
  if (!node || node.scope === scope) return cloneTransformDocument(document);
  const schema = targetSchemaAtKeyPath(targetSchema, keyPath);
  const kind = schema ? targetKindOf(schema) : undefined;
  const next: TransformNode = { scope };
  if (node.effect) next.effect = node.effect.map(cloneEffect);
  if (node.keys && kind !== "array" && kind !== "dynamic") {
    next.keys = cloneTransformDocument({ kind: "transform", version: 1, keys: node.keys }).keys;
  }
  const keep = next.effect !== undefined || next.keys !== undefined;
  return writeNodeAt(sourceSchema, targetSchema, document, keyPath, keep ? next : undefined);
}

export function updateEffect(
  document: TransformDocument,
  keyPath: KeyPath,
  update: (effect: EffectItem[]) => EffectItem[],
): TransformDocument {
  const next = cloneTransformDocument(document);
  const node = nodeAt(next, keyPath);
  if (!node) return next;
  const effect = update((node.effect ?? []).map(cloneEffect));
  if (effect.length === 0) delete node.effect;
  else node.effect = effect;
  return next;
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

export function createEffectItem(name: EffectName): EffectItem {
  return { name, params: [] };
}

// ---------------------------------------------------------------------------
// Fit pass

/**
 * Check every mapping against the given schemas and drop the ones that no
 * longer fit. Used after a target schema switch, and to list stale mappings.
 */
export function fitTransformDocument(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  document: TransformDocument,
): FitResult {
  const cleared: MappingIssue[] = [];
  const next = cloneTransformDocument(document);
  if (!next.keys) return { document: next, cleared };

  const clear = (keyPath: KeyPath, reason: string): undefined => {
    cleared.push({ keyPath, path: keyPathLabel(keyPath), reason });
    return undefined;
  };

  const paramsFit = (
    effect: EffectItem[] | undefined,
    iterating: boolean,
    options: ScopeOption[],
  ): string | undefined => {
    for (const item of effect ?? []) {
      for (const param of item.params) {
        if (typeof param !== "object") continue;
        const pointer = sourcePointerOf(param, iterating);
        if (!pointer || !sourceSchemaAt(sourceSchema, pointer)) {
          return `${item.name} param does not resolve on the source schema`;
        }
        if (iterating) {
          const option = options.find((candidate) => candidate.pointer === param.scope);
          if (!option || !scopeCanExecute(option.pointer, pointer)) {
            return `${item.name} param scope is not an opened scope that can read it`;
          }
        } else if (pointerCrossesItems(pointer)) {
          return `${item.name} param: ${SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY}`;
        }
      }
    }
    return undefined;
  };

  const fitNode = (
    node: TransformNode,
    keyPath: KeyPath,
    schema: JSONSchema,
    state: WalkState,
  ): TransformNode | undefined => {
    const kind = targetKindOf(schema);
    if (state.iterating && node.scope === undefined) {
      return clear(keyPath, "node inside an array iteration must carry scope");
    }
    if (!state.iterating && node.scope !== undefined) {
      return clear(keyPath, "node outside an array iteration must not carry scope");
    }
    const allowFlatten = state.openerKind === "array" && kind !== "array" && kind !== "dynamic";
    const options = scopeOptionsFrom(sourceSchema, state.opened, allowFlatten, []);
    if (state.iterating && !options.some((option) => option.pointer === node.scope)) {
      return clear(keyPath, `scope ${node.scope} is not an opened source scope here`);
    }
    const allowed = new Set(allowedEffectNames(kind));
    const disallowed = node.effect?.find((item) => !allowed.has(item.name));
    if (disallowed) {
      return clear(
        keyPath,
        disallowed.name === "filter"
          ? FILTER_ONLY_ON_ARRAY_NODE
          : `${disallowed.name} is not available on a ${kind} target`,
      );
    }

    const opensIteration = kind === "array" || (kind === "dynamic" && hasEffect(node, "group"));
    if (opensIteration) {
      const pointer = sourcePointerOf(node, state.iterating);
      const sourceNode = pointer ? sourceSchemaAt(sourceSchema, pointer) : undefined;
      if (!pointer || !sourceNode || schemaNodeType(sourceNode) !== "array") {
        return clear(keyPath, "array node must read a source array");
      }
      if (state.iterating && !scopeCanExecute(node.scope as string, pointer)) {
        return clear(keyPath, "scope cannot read this source array");
      }
      if (!state.iterating && pointerCrossesItems(pointer)) {
        return clear(keyPath, SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY);
      }
      const interior: WalkState = {
        iterating: true,
        opened: [...state.opened, itemsPointerForArray(pointer)],
        openerKind: kind,
        openerNode: node,
      };
      const paramIssue = paramsFit(
        node.effect,
        true,
        scopeOptionsFrom(sourceSchema, interior.opened, kind === "array", []),
      );
      if (paramIssue) return clear(keyPath, paramIssue);
      if (node.keys) node.keys = fitKeys(node.keys, keyPath, schema, interior);
      return node;
    }

    if (node.keys) {
      if (kind !== "object") return clear(keyPath, `target is a ${kind}, not an object`);
      node.keys = fitKeys(node.keys, keyPath, schema, state);
      if (Object.keys(node.keys).length === 0 && node.from === undefined) {
        return clear(keyPath, "object has no mapped keys left");
      }
      return node;
    }

    const pointer = sourcePointerOf(node, state.iterating);
    if (!pointer) return clear(keyPath, "from does not resolve");
    const sourceNode = sourceSchemaAt(sourceSchema, pointer);
    if (!sourceNode) return clear(keyPath, `source ${pointer} is not on the source schema`);
    if (!state.iterating && pointerCrossesItems(pointer)) {
      return clear(keyPath, SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY);
    }
    if (state.iterating && !scopeCanExecute(node.scope as string, pointer)) {
      return clear(keyPath, "scope cannot execute this read");
    }
    const paramIssue = paramsFit(node.effect, state.iterating, options);
    if (paramIssue) return clear(keyPath, paramIssue);
    return node;
  };

  const fitKeys = (
    keys: Record<string, TransformNode>,
    parentPath: KeyPath,
    parentSchema: JSONSchema | undefined,
    state: WalkState,
  ): Record<string, TransformNode> => {
    const out: Record<string, TransformNode> = {};
    for (const [key, child] of Object.entries(keys)) {
      const keyPath = [...parentPath, key];
      const schema = parentSchema ? targetChildSchema(parentSchema, key) : undefined;
      if (!schema) {
        clear(keyPath, "key is not on the target schema");
        continue;
      }
      const fitted = fitNode(child, keyPath, schema, state);
      if (fitted) out[key] = fitted;
    }
    return out;
  };

  next.keys = fitKeys(next.keys, [], targetSchema, { iterating: false, opened: [] });
  return { document: next, cleared };
}

// ---------------------------------------------------------------------------
// Auto-map

/**
 * Map every target key whose same-named source field sits at the same place
 * with a compatible type. On the default clone this maps every key.
 */
export function autoMapSameNames(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
): TransformDocument {
  const walk = (
    targetNode: JSONSchema,
    sourceBase: string,
    scope: string | undefined,
  ): Record<string, TransformNode> => {
    const out: Record<string, TransformNode> = {};
    for (const [key, childSchema] of targetChildEntries(targetNode)) {
      const pointer = propertyPointer(sourceBase, key);
      const sourceNode = sourceSchemaAt(sourceSchema, pointer);
      if (!sourceNode) continue;
      const read = (): TransformNode =>
        scope ? { scope, from: relativeFrom(scope, pointer) } : { from: pointer };
      const kind = targetKindOf(childSchema);
      if (kind === "array") {
        if (schemaNodeType(sourceNode) !== "array") continue;
        const node = read();
        const items = itemsPointerForArray(pointer);
        if (targetChildEntries(childSchema).length > 0) {
          const keys = walk(childSchema, items, items);
          if (Object.keys(keys).length > 0) node.keys = keys;
        }
        out[key] = node;
      } else if (kind === "object") {
        if (schemaNodeType(sourceNode) !== "object") continue;
        const keys = walk(childSchema, pointer, scope);
        if (Object.keys(keys).length === 0) continue;
        out[key] = scope ? { scope, keys } : { keys };
      } else if (sourceFitsTarget(sourceNode, childSchema, undefined).ok) {
        out[key] = read();
      }
    }
    return out;
  };
  return { kind: "transform", version: 1, keys: walk(targetSchema, "#", undefined) };
}

export function isSourcePointerParam(param: EffectParam): param is SourcePointer {
  return typeof param === "object";
}
