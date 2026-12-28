# ADR-0021: `filter` has a boolean body of condition groups

## Status

Accepted

Supersedes ADR-0011 decision 5 (the `filter` param shapes). For `filter`, it also closes the comparison-to-filter handoff that ADR-0011 decision 6 left open: a comparison sits inside the filter body instead of being handed along the `effect` list. ADR-0011 decision 6 still holds for a comparison effect followed by a later `filter` in the same list. Keeps ADR-0009 (JSON tree, JSON Forms pointers), ADR-0010 (a missing source value fails the run), ADR-0011 decisions 1–4, ADR-0018 / ADR-0019 (scope and `from` lists) and ADR-0020 (stable error codes, catalog text).

## Context

`filter` on an array node took a flat `params` list. `[pointer, constant]` kept the items whose source value strictly equals the constant. A list of pointers only kept the items whose every value is truthy. The editor showed each param as its own row: a "source" row (scope + `from`) and a "constant" row (type + value). Nothing tied the rows together, there was no operator, and conditions could not be combined.

The user asked for each condition to read as one unit, "a source field, a comparison operator, a constant or enum value", and for conditions to be combined in logic groups that can be added. The user then fixed the model:

- `filter` is a function. The condition is its body: evaluated for each element, it returns true or false.
- The body sees every outer scope: the current element, upper iterations and opened ancestor objects. It reads them with `scope` + `from`.
- In the transform document the body is a boolean expression JSON tree (comparisons and logic operators), not a flat param list.
- The right side of a comparison is a typed constant, an enum value taken from the left field's schema (`enum` / `oneOf` + `const`), or another source field.
- Logic groups have one level only: the body is a list of groups, and a group holds only conditions.

The document is a cross-language AST. Expressions are a JSON tree. There is no JSONata and no expression text.

## Decision

### 1. Shape

A filter effect item is `{ "name": "filter", "body": <body> }` and carries no `params`. The body is a fixed three-level JSON tree, and every level is a call node `{ name, params }`:

| Level | Shape | Children |
| --- | --- | --- |
| Body | `{ "name": "and" \| "or", "params": [<group>, ...] }` | one or more groups |
| Group | `{ "name": "and" \| "or", "params": [<condition>, ...] }` | one or more conditions; never a group |
| Condition | `{ "name": <operator>, "params": [<left>, <right>, ...] }` | operands |

- `left` MUST be a source operand `{ scope, from }`.
- `right` MUST be an atomic constant (`string`, `number` or `boolean`) or, for `eq` … `lte`, a source operand.
- The body is evaluated once per element of the filtered array, inside that array's iteration. Every source operand therefore carries `scope`, which names one opened scope: the filtered array's `items` (the current element), an upper array's `items`, or an opened ancestor object such as `#`. `from` is joined to `scope` as for any node (ADR-0009).
- The document stores the chosen constants only, never an enum list.

```json
{
  "name": "filter",
  "body": {
    "name": "or",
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
            "name": "in",
            "params": [
              { "scope": "#/properties/addresses/items", "from": "#/properties/city" },
              "London",
              "Bath"
            ]
          }
        ]
      },
      {
        "name": "and",
        "params": [
          {
            "name": "eq",
            "params": [
              { "scope": "#/properties/addresses/items", "from": "#/properties/city" },
              { "scope": "#", "from": "#/properties/address/properties/city" }
            ]
          }
        ]
      }
    ]
  }
}
```

This keeps an address when (`label` is `"home"` and `city` is London or Bath), or when its `city` equals the root `address.city`.

### 2. Operators

| Name | Meaning | Right side | Left types offered |
| --- | --- | --- | --- |
| `eq` | equals | 1 constant or 1 source field | string, number, integer, boolean |
| `neq` | does not equal | 1 constant or 1 source field | string, number, integer, boolean |
| `gt` | greater than | 1 number or 1 number field | number, integer |
| `gte` | greater than or equal | 1 number or 1 number field | number, integer |
| `lt` | less than | 1 number or 1 number field | number, integer |
| `lte` | less than or equal | 1 number or 1 number field | number, integer |
| `in` | equals one of | 1 or more constants | string, number, integer |
| `notIn` | equals none of | 1 or more constants | string, number, integer |

- Equality is strict JSON equality of atomic values (`1` equals `1.0`; `"1"` does not equal `1`). There is no coercion (ADR-0008).
- `gt` / `gte` / `lt` / `lte` MUST fail with `COMPARISON_REQUIRES_NUMBERS` when either side is not a number at run time.
- `in` / `notIn` list their constants as further params, so constants stay atomic and no array literal enters the document.
- `eq` … `lte` are also the existing comparison effect names. `in`, `notIn`, `and` and `or` are body names only. They MUST NOT be accepted as `effect` items.
- The editor MUST offer only the operators that fit the left field's type, as in the table. The right side MUST be typed by the left field: a number input for number and integer, a true / false choice for boolean, and text for string. A right-side field list MUST offer only fields of a comparable type (string with string, number or integer with number or integer, boolean with boolean).

### 3. Enum values

The editor reads choices from the schema of the left operand's field:

- `enum` gives its atomic values.
- `oneOf` / `anyOf` branches with `const` give those values, labelled with the branch `title` when present.
- `const` gives one value.
- `boolean` gives `true` and `false`.

When choices exist, a constant MUST be picked from them; `in` / `notIn` pick one or more. When the source schema later drops a stored constant from its choices, the editor MUST mark that value and MUST NOT clear it silently. The executor does not check enum membership.

### 4. Logic groups

- The body holds one or more groups. A group holds one or more conditions, and MUST NOT hold a group.
- Each group chooses `and` (every condition holds) or `or` (at least one holds). The body chooses `and` or `or` between its groups.
- **This and / or rule is the coordinator's default, not a choice the user made. The user may change it.**
- Evaluation follows document order and stops as soon as a group or the body is decided (`and` at the first false, `or` at the first true). Every port MUST keep this order, because a missing source value fails the run (ADR-0010) and short-circuiting decides whether a later operand is read.
- Removing the last condition of a group removes the group. Removing the last group removes the `filter` item.
- Several `filter` items in one `effect` list keep their meaning: an element is kept only when every `filter` keeps it.

### 5. Executor

- A source operand whose value is missing MUST fail the run with `MISSING_SOURCE_VALUE` (ADR-0010). It MUST NOT count as false.
- Placement does not change: `filter` only on an array node itself, never on an atomic key inside an iteration (ADR-0011 decision 4).
- New stable error codes (ADR-0020; adding codes is not a breaking change):
  - `FILTER_BODY_WITH_PARAMS`: a `filter` carries both `body` and `params`.
  - `BODY_ONLY_ON_FILTER`: a `body` on another effect.
  - `FILTER_BODY_INVALID`: the body is not `{ name: "and" | "or", params: [...] }`.
  - `FILTER_BODY_EMPTY`: the body has no groups.
  - `FILTER_GROUP_INVALID`: a group is not `{ name: "and" | "or", params: [...] }`.
  - `FILTER_GROUP_EMPTY`: a group has no conditions.
  - `FILTER_GROUP_NESTED`: a group holds a group.
  - `UNKNOWN_CONDITION_KEY`: a body node carries a key other than `name` and `params`.
  - `UNSUPPORTED_CONDITION`: a condition name outside the operator list.
  - `CONDITION_LEFT_NOT_SOURCE`: a condition whose first operand is not a source operand.
  - `CONDITION_PARAM_COUNT`: the wrong number of operands for the operator.
  - `CONDITION_RIGHT_NOT_CONSTANT`: an `in` / `notIn` operand after the first is not a constant.

### 6. Compatibility and migration

- The document stays `version: 1`. The change is additive for readers: `body` is a new key, allowed only on `filter`.
- The old `params` filter shapes stay readable and executable and are deprecated.
- The editor MUST NOT rewrite a document on load. It shows an old-form `filter` with its old rows, a note, and a convert action when one exists: `[pointer, constant]` and `[constant, pointer]` convert to a body with one `and` group holding one `eq`. A pointers-only filter has no exact equivalent, because "truthy" also drops `0`, `""` and `false`, so it can only be removed.
- `@jse-transform/core` types:
  - `EffectItem` becomes `EffectCall | FilterEffect`, where `EffectCall` is `{ name, params }` and `FilterEffect` is `{ name: "filter", body }`.
  - New types `FilterBody`, `FilterGroup`, `FilterCondition`, `ComparisonOperator` and `LogicOperator`.
  - Code that reads `item.params` narrows first with `isFilterEffect`.

## Consequences

- A filter reads as one unit in the document and in the editor: a source field, an operator, and a value or another field. Groups can be added and each chooses `and` or `or`.
- Comparisons feed `filter` by sitting in its body, so "compare, then filter" works without the handoff that ADR-0011 left unspecified.
- The JSON tree uses one node form, `{ name, params }`, at every level of the body. A port needs a fixed three-level walk and eight operators, and no expression parser.
- Spec updates: `transform-document.md` rules 21–25 and 27, and `mapping-editor.md` rules 13–17.
- Not in this decision:
  - groups inside groups;
  - `not`;
  - string operators such as contains, starts with or a regex;
  - array literals;
  - reading the iteration index;
  - filtering scalar keys;
  - `in` against another field.
