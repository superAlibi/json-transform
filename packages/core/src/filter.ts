import { isBooleanSchema, type JSONSchema } from "@jse-editor/core";
import { type MappingNodeType, schemaNodeType } from "./typeCompat.ts";
import type {
  AtomicValue,
  ComparisonOperator,
  EffectItem,
  EffectParam,
  FilterBody,
  FilterCondition,
  FilterEffect,
  FilterGroup,
  LogicOperator,
  SourcePointer,
} from "./types.ts";

export function isFilterEffect(item: EffectItem): item is FilterEffect {
  return "body" in item;
}

export function isSourceOperand(param: EffectParam): param is SourcePointer {
  return typeof param === "object";
}

/** Every param an effect reads: its `params`, or all operands of a filter body. */
export function effectOperands(item: EffectItem): EffectParam[] {
  if (!isFilterEffect(item)) return item.params;
  return item.body.params.flatMap((group) => group.params.flatMap((condition) => condition.params));
}

function cloneOperand(param: EffectParam): EffectParam {
  return typeof param === "object" ? { ...param } : param;
}

export function cloneFilterCondition(condition: FilterCondition): FilterCondition {
  return { name: condition.name, params: condition.params.map(cloneOperand) };
}

export function cloneFilterBody(body: FilterBody): FilterBody {
  return {
    name: body.name,
    params: body.params.map((group) => ({
      name: group.name,
      params: group.params.map(cloneFilterCondition),
    })),
  };
}

export function cloneEffectItem(item: EffectItem): EffectItem {
  if (isFilterEffect(item)) return { name: "filter", body: cloneFilterBody(item.body) };
  return { name: item.name, params: item.params.map(cloneOperand) };
}

const ORDERING = new Set<ComparisonOperator>(["gt", "gte", "lt", "lte"]);

export function isOrderingOperator(name: ComparisonOperator): boolean {
  return ORDERING.has(name);
}

/** `in` / `notIn` compare the source with one or more constants. */
export function isListOperator(name: ComparisonOperator): name is "in" | "notIn" {
  return name === "in" || name === "notIn";
}

/** Operators that fit a source field of this type. */
export function operatorsForType(type: MappingNodeType | undefined): ComparisonOperator[] {
  if (type === "number" || type === "integer") {
    return ["eq", "neq", "gt", "gte", "lt", "lte", "in", "notIn"];
  }
  if (type === "string") return ["eq", "neq", "in", "notIn"];
  if (type === "boolean") return ["eq", "neq"];
  return [];
}

/** Whether two source field types can be compared with each other. */
export function typesComparable(
  left: MappingNodeType | undefined,
  right: MappingNodeType | undefined,
): boolean {
  const numeric = (type: MappingNodeType | undefined) => type === "number" || type === "integer";
  if (numeric(left) || numeric(right)) return numeric(left) && numeric(right);
  return left !== undefined && left === right && (left === "string" || left === "boolean");
}

export interface ConstantChoice {
  value: AtomicValue;
  label?: string;
}

function isAtomic(value: unknown): value is AtomicValue {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/**
 * Values a constant can take, read from the source field's schema: `enum`,
 * `oneOf` / `anyOf` branches with `const` (labelled by their `title`), `const`,
 * or `true` / `false` for a boolean. `undefined` when the value is typed freely.
 */
export function constantChoices(schema: JSONSchema | undefined): ConstantChoice[] | undefined {
  if (!schema || isBooleanSchema(schema)) return undefined;
  if (Array.isArray(schema.enum)) {
    const values = schema.enum.filter(isAtomic).map((value) => ({ value }));
    if (values.length > 0) return values;
  }
  for (const branches of [schema.oneOf, schema.anyOf]) {
    if (!Array.isArray(branches)) continue;
    const values: ConstantChoice[] = [];
    for (const branch of branches) {
      if (isBooleanSchema(branch as JSONSchema)) continue;
      const { const: value, title } = branch as { const?: unknown; title?: unknown };
      if (!isAtomic(value)) continue;
      values.push(typeof title === "string" ? { value, label: title } : { value });
    }
    if (values.length > 0) return values;
  }
  if (isAtomic((schema as { const?: unknown }).const)) {
    return [{ value: (schema as { const: AtomicValue }).const }];
  }
  if (schemaNodeType(schema) === "boolean") return [{ value: true }, { value: false }];
  return undefined;
}

/** A constant of the field's type: its first choice, `0`, `true`, or `""`. */
export function defaultConstant(schema: JSONSchema | undefined): AtomicValue {
  const choices = constantChoices(schema);
  if (choices?.[0]) return choices[0].value;
  const type = schema ? schemaNodeType(schema) : undefined;
  if (type === "number" || type === "integer") return 0;
  if (type === "boolean") return true;
  return "";
}

/** Whether a constant has the JSON type of a source field of `type`. */
export function constantFitsType(value: AtomicValue, type: MappingNodeType | undefined): boolean {
  if (type === "number" || type === "integer") return typeof value === "number";
  if (type === "boolean") return typeof value === "boolean";
  if (type === "string") return typeof value === "string";
  return false;
}

// ---------------------------------------------------------------------------
// Body edits. Each returns a new body; `undefined` means the filter is empty.

function mapGroup(
  body: FilterBody,
  groupIndex: number,
  update: (group: FilterGroup) => FilterGroup | undefined,
): FilterBody | undefined {
  const next = cloneFilterBody(body);
  const group = next.params[groupIndex];
  if (!group) return next;
  const updated = update(group);
  if (updated && updated.params.length > 0) next.params[groupIndex] = updated;
  else next.params.splice(groupIndex, 1);
  return next.params.length > 0 ? next : undefined;
}

export function setBodyLogic(body: FilterBody, name: LogicOperator): FilterBody {
  return { ...cloneFilterBody(body), name };
}

export function setGroupLogic(
  body: FilterBody,
  groupIndex: number,
  name: LogicOperator,
): FilterBody {
  return mapGroup(body, groupIndex, (group) => ({ ...group, name })) ?? body;
}

export function addFilterGroup(body: FilterBody, group: FilterGroup): FilterBody {
  const next = cloneFilterBody(body);
  next.params.push({ name: group.name, params: group.params.map(cloneFilterCondition) });
  return next;
}

export function removeFilterGroup(body: FilterBody, groupIndex: number): FilterBody | undefined {
  return mapGroup(body, groupIndex, () => undefined);
}

export function addFilterCondition(
  body: FilterBody,
  groupIndex: number,
  condition: FilterCondition,
): FilterBody {
  return (
    mapGroup(body, groupIndex, (group) => ({
      ...group,
      params: [...group.params, cloneFilterCondition(condition)],
    })) ?? body
  );
}

export function updateFilterCondition(
  body: FilterBody,
  groupIndex: number,
  conditionIndex: number,
  condition: FilterCondition,
): FilterBody {
  return (
    mapGroup(body, groupIndex, (group) => ({
      ...group,
      params: group.params.map((current, index) =>
        index === conditionIndex ? cloneFilterCondition(condition) : current,
      ),
    })) ?? body
  );
}

/** Removing the last condition removes its group; removing the last group empties the filter. */
export function removeFilterCondition(
  body: FilterBody,
  groupIndex: number,
  conditionIndex: number,
): FilterBody | undefined {
  return mapGroup(body, groupIndex, (group) => ({
    ...group,
    params: group.params.filter((_, index) => index !== conditionIndex),
  }));
}

/**
 * Convert an old `params` filter to a body: a source paired with a constant
 * becomes one `and` group holding `eq`. A pointers-only filter keeps items
 * whose values are truthy, which no condition reproduces, so it returns
 * `undefined`.
 */
export function legacyFilterToBody(params: EffectParam[]): FilterBody | undefined {
  if (params.length !== 2) return undefined;
  const [first, second] = params as [EffectParam, EffectParam];
  let condition: FilterCondition | undefined;
  if (isSourceOperand(first) && !isSourceOperand(second)) {
    condition = { name: "eq", params: [{ ...first }, second] };
  } else if (!isSourceOperand(first) && isSourceOperand(second)) {
    condition = { name: "eq", params: [{ ...second }, first] };
  }
  if (!condition) return undefined;
  return { name: "and", params: [{ name: "and", params: [condition] }] };
}
