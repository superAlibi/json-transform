# ADR-0021: `filter` takes a condition tree of comparisons and logic groups

## Status

Proposed

Two points wait for the user's answer and are marked **Pending P1** and **Pending P2** below. This draft assumes the answers "each group chooses `and` or `or`" and "groups nest".

When accepted, this supersedes ADR-0011 decision 5 (the `filter` param shapes) and closes, for `filter`, the comparison-to-filter handoff that ADR-0011 decision 6 left open: a comparison is nested inside `filter` instead of handed along the `effect` list. ADR-0011 decision 6 still holds for a comparison effect followed by a later `filter` in the same list. Keeps ADR-0009 (JSON tree, JSON Forms pointers), ADR-0010 (a missing source value fails the run), ADR-0011 decisions 1–4, ADR-0018 / ADR-0019 (scope and `from` lists) and ADR-0020 (stable error codes, catalog text).

## Context

`filter` on an array node takes a flat `params` list. Today a list `[pointer, constant]` keeps the items whose source value strictly equals the constant, and a list of pointers only keeps the items whose every value is truthy. The editor shows each param as its own row: a "source" row with a scope select and a `from` select, and a "constant" row with a type select and a value input. Nothing says the rows belong together, there is no operator, and there is no way to combine conditions with `and` / `or`.

The user asked for each condition to read as one unit, "a source field, a comparison operator, a constant or enum value", and for conditions to be combined in logic groups that can be added.

The document is a cross-language AST. Expressions are a JSON tree. There is no JSONata and no expression text (project preferences; `transform-ast.md` §11). The executor reads only `{ name, params }` effect items whose params are source pointers or atomic constants (ADR-0011 decision 2).

## Decision

### 1. Shape: one call-node form for every condition

A condition is a JSON call node with the same `{ name, params }` shape as an effect item, so the whole filter is one JSON tree that any language can walk:

- **Comparison**: `{ "name": <operator>, "params": [<source pointer>, <constant>, ...] }`. The first param MUST be a source pointer (`{ from }` or `{ scope, from }`, ADR-0009 rules). The remaining params MUST be atomic constants (`string`, `number` or `boolean`).
- **Logic group**: `{ "name": "and" | "or", "params": [<condition>, ...] }`, with at least one child condition. A child is a comparison or, see Pending P2, another logic group.

A `filter` effect item MUST have exactly one param, and that param MUST be a condition. The editor MUST always write a logic group at the root, so the user can switch the root between `and` and `or` and add conditions to it. The reader MUST also accept a single comparison as the root.

The reader tells the param kinds apart by their keys: an object with `name` is a condition; an object with `from` is a source pointer. An object with both, or with unknown keys, MUST fail. Constants stay atomic: there are no array or object literals, and no pointer lists.

Several `filter` items in one `effect` list keep their current meaning: an item is kept only when every `filter` keeps it.

```json
{
  "kind": "transform",
  "version": 1,
  "keys": {
    "shipping": {
      "from": "#/properties/addresses",
      "effect": [
        {
          "name": "filter",
          "params": [
            {
              "name": "and",
              "params": [
                {
                  "name": "eq",
                  "params": [
                    { "scope": "#/properties/addresses/items", "from": "#/properties/label" },
                    "home"
                  ]
                },
                {
                  "name": "or",
                  "params": [
                    {
                      "name": "in",
                      "params": [
                        { "scope": "#/properties/addresses/items", "from": "#/properties/city" },
                        "London",
                        "Bath"
                      ]
                    },
                    {
                      "name": "neq",
                      "params": [
                        { "scope": "#/properties/addresses/items", "from": "#/properties/street" },
                        ""
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  }
}
```

This keeps an address when its `label` is `"home"` and, in addition, its `city` is London or Bath or its `street` is not empty.

### 2. Operators

| Name | Meaning | Params after the source | Source types offered |
| --- | --- | --- | --- |
| `eq` | equals | exactly 1 constant | string, number, integer, boolean |
| `neq` | does not equal | exactly 1 constant | string, number, integer, boolean |
| `gt` | greater than | exactly 1 number | number, integer |
| `gte` | greater than or equal | exactly 1 number | number, integer |
| `lt` | less than | exactly 1 number | number, integer |
| `lte` | less than or equal | exactly 1 number | number, integer |
| `in` | equals one of | 1 or more constants | string, number, integer |
| `notIn` | equals none of | 1 or more constants | string, number, integer |

- Equality is strict JSON equality of atomic values (`1` equals `1.0`; `"1"` does not equal `1`). There is no coercion (ADR-0008).
- `gt` / `gte` / `lt` / `lte` MUST fail with `COMPARISON_REQUIRES_NUMBERS` when either side is not a number at run time.
- `in` / `notIn` list their constants as further params instead of an array literal, so params stay "pointer or atomic constant".
- The names `eq` … `lte` are the existing comparison effect names. `in`, `notIn`, `and` and `or` are condition names only. They MUST NOT be accepted as `effect` items.
- The editor MUST offer only the operators that fit the source field's type, as in the table. It MUST type the constant input by the source type: a number input for number and integer, a true / false choice for boolean, and text for string.

### 3. Enum values

The document stores only the chosen constants, never the enum list. The editor reads the choices from the source schema node that the comparison's source pointer resolves to:

- `enum` gives its atomic values.
- `oneOf` or `anyOf` branches with `const` give those values, labelled with the branch `title` when present.
- `const` gives one value.
- `boolean` gives `true` and `false`.

When choices exist, the constant input MUST be a select (a multi-select for `in` / `notIn`) and MUST NOT accept free text. This reuses the reading that `group` key choices already do (ADR-0012, mapping-editor rule 16). When the source schema later drops a stored constant from its enum, the editor MUST show an issue on that condition and MUST NOT clear it silently; the executor does not check enum membership.

### 4. Source side

The source of a comparison is picked like any effect param (mapping-editor rule 14): a scope from the key's scope list, then a field the scope can read (ADR-0018, ADR-0019). The `from` list for a condition MUST offer only atomic fields (string, number, integer, boolean), because every operator compares atomic values. Changing the source MUST keep the operator when it still fits the new type and MUST otherwise reset the operator and its constants.

### 5. Logic groups

- **Pending P1: how a group combines.** Draft: each group chooses `and` (every child holds) or `or` (at least one child holds) with a toggle in its header. Other options: only `and` everywhere; only `or` inside a group with `and` between groups; a fixed root operator.
- **Pending P2: whether groups nest.** Draft: a group MAY contain groups, with no depth limit in the document; the editor indents each level and offers "add condition" and "add condition group" in every group. Other options: one level only (the root group holds comparisons and groups of comparisons); no nesting (one flat group).
- A group MUST have at least one child. Removing the last child of a nested group MUST remove that group; removing the last child of the root group MUST remove the `filter` item.
- Evaluation runs children in document order and stops at the first child that decides the group (`and` at the first false, `or` at the first true). Every port MUST keep that order, because a missing source value fails the run (ADR-0010) and short-circuiting decides whether a later child is read.

### 6. Executor

- A comparison whose source value is missing MUST fail the run with `MISSING_SOURCE_VALUE`, as every mapped read does (ADR-0010). It MUST NOT count as false.
- The placement rules do not change: `filter` only on an array node itself, never on an atomic key inside an iteration (ADR-0011 decision 4, mapping-editor rule 15).
- New stable error codes (ADR-0020; additive, not a breaking change):
  - `FILTER_REQUIRES_ONE_CONDITION`: a new-form `filter` that does not have exactly one condition param.
  - `UNSUPPORTED_CONDITION`: a condition `name` outside the operator and group names.
  - `CONDITION_REQUIRES_SOURCE`: a comparison whose first param is not a source pointer.
  - `CONDITION_CONSTANT_COUNT`: wrong number of constants for the operator.
  - `CONDITION_CONSTANT_NOT_ATOMIC`: a constant that is not a string, number or boolean.
  - `LOGIC_GROUP_EMPTY`: an `and` / `or` without children.
  - `FILTER_MIXED_PARAMS`: a `filter` that mixes a condition with the old pointer or constant params.

### 7. Compatibility and migration

- The document stays `version: 1`. The change is additive for readers: a condition is a new param kind, allowed only inside `filter`.
- The old param shapes stay readable and executable in version 1 and are deprecated: `[pointer, constant]` and `[constant, pointer]` (strict equality), and pointers only (every value truthy).
- The editor MUST NOT rewrite a document on load. When the user edits an old-form `filter`, the editor converts it first: `[pointer, constant]` and `[constant, pointer]` become `{ "name": "and", "params": [{ "name": "eq", "params": [pointer, constant] }] }`. An old pointers-only filter has no exact equivalent, because "truthy" also drops `0`, `""` and `false`. The editor shows it read-only with a note and a remove action instead of converting it.
- `@jse-transform/core` types gain `ConditionExpr` (comparison or logic group), `ComparisonName` and `LogicName`. `EffectParam` gains `ConditionExpr` only for `filter` items. `TransformDocument` keeps its shape.
- A later document version MAY drop the old shapes; that removal needs its own decision.

## Consequences

- A filter reads as one unit in the document and in the editor: source, operator, value. `and` / `or` groups can be added, and nested as Pending P2 decides.
- Comparisons now feed `filter` by nesting, so the common "compare, then filter" case works without the unspecified handoff of ADR-0011 decision 6.
- The JSON tree uses one node form, `{ name, params }`, for effects and conditions. A port needs a recursive walk and the eight operators, and no expression parser.
- The editor gets a recursive condition-group component, operator labels in the i18n catalog (`en` and `zh-CN`, ADR-0020), and enum choices read from the source schema.
- Spec updates follow acceptance: `transform-document.md` rules 21–25 and 27 (condition shape, operators, legacy shapes, new error codes) and `mapping-editor.md` rules 13–17 (condition rows, groups, enum choices).
- Not in this decision:
  - comparing one source field with another;
  - string operators such as contains, starts with or a regex;
  - `not`;
  - array literals;
  - a condition that reads the iteration index;
  - filtering scalar keys.
