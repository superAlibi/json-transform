import { describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import { parseTransformDocument } from "../src/document.ts";
import {
  conditionWithLeft,
  conditionWithOperator,
  createFilterEffect,
  fitTransformDocument,
  keyContext,
} from "../src/editor.ts";
import { TransformError } from "../src/error.ts";
import {
  addFilterGroup,
  constantChoices,
  effectOperands,
  legacyFilterToBody,
  operatorsForType,
  removeFilterCondition,
  setBodyLogic,
  setGroupLogic,
} from "../src/filter.ts";
import type {
  EffectItem,
  FilterBody,
  FilterCondition,
  JSONSchema,
  TransformDocument,
} from "../src/types.ts";

const ITEMS = "#/properties/addresses/items";

const source: JSONSchema = {
  type: "object",
  properties: {
    home: { type: "object", properties: { city: { type: "string" } } },
    addresses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          street: { type: "string" },
          city: { type: "string" },
          label: { type: "string", enum: ["home", "work"] },
          floor: { type: "integer" },
          active: { type: "boolean" },
        },
      },
    },
  },
};

const target: JSONSchema = {
  type: "object",
  properties: {
    shipping: {
      type: "array",
      items: { type: "object", properties: { line1: { type: "string" } } },
    },
  },
};

const data = {
  home: { city: "Bath" },
  addresses: [
    { street: "12 St James Square", city: "London", label: "home", floor: 3, active: true },
    { street: "1 Main Street", city: "Bath", label: "work", floor: 0, active: false },
    { street: "4 Royal Crescent", city: "Bath", label: "home", floor: 1, active: true },
  ],
};

const field = (name: string) => ({ scope: ITEMS, from: `#/properties/${name}` });

function documentWith(effect: EffectItem[]): TransformDocument {
  return {
    kind: "transform",
    version: 1,
    keys: {
      shipping: {
        from: "#/properties/addresses",
        effect,
        keys: { line1: { scope: ITEMS, from: "#/properties/street" } },
      },
    },
  };
}

async function streets(body: FilterBody): Promise<string[]> {
  const output = (await applyTransform(data, documentWith([{ name: "filter", body }]), {
    sourceSchema: source,
    targetSchema: target,
  })) as { shipping: { line1: string }[] };
  return output.shipping.map((item) => item.line1);
}

const group = (name: "and" | "or", ...params: FilterCondition[]) => ({ name, params });

describe("filter body execution", () => {
  it("keeps elements whose groups hold, with and between groups", async () => {
    const body: FilterBody = {
      name: "and",
      params: [
        group("and", { name: "eq", params: [field("label"), "home"] }),
        group("or", { name: "eq", params: [field("city"), "Bath"] }),
      ],
    };
    expect(await streets(body)).toEqual(["4 Royal Crescent"]);
  });

  it("uses or between groups and inside a group", async () => {
    const body: FilterBody = {
      name: "or",
      params: [
        group(
          "or",
          { name: "eq", params: [field("city"), "London"] },
          { name: "gte", params: [field("floor"), 1] },
        ),
        group("and", { name: "eq", params: [field("active"), false] }),
      ],
    };
    expect(await streets(body)).toEqual([
      "12 St James Square",
      "1 Main Street",
      "4 Royal Crescent",
    ]);
  });

  it("supports in, notIn, neq and ordering", async () => {
    expect(
      await streets({
        name: "and",
        params: [group("and", { name: "in", params: [field("city"), "London", "Paris"] })],
      }),
    ).toEqual(["12 St James Square"]);
    expect(
      await streets({
        name: "and",
        params: [group("and", { name: "notIn", params: [field("label"), "home"] })],
      }),
    ).toEqual(["1 Main Street"]);
    expect(
      await streets({
        name: "and",
        params: [
          group(
            "and",
            { name: "neq", params: [field("label"), "work"] },
            { name: "lt", params: [field("floor"), 2] },
          ),
        ],
      }),
    ).toEqual(["4 Royal Crescent"]);
  });

  it("compares with another source field, including an opened ancestor object", async () => {
    const body: FilterBody = {
      name: "and",
      params: [
        group("and", {
          name: "eq",
          params: [field("city"), { scope: "#", from: "#/properties/home/properties/city" }],
        }),
      ],
    };
    expect(await streets(body)).toEqual(["1 Main Street", "4 Royal Crescent"]);
  });

  it("fails on a missing operand value and on a non-number ordering", async () => {
    const bad = { ...data, addresses: [{ ...data.addresses[0], floor: "3" }] };
    await expect(
      applyTransform(
        bad,
        documentWith([
          {
            name: "filter",
            body: {
              name: "and",
              params: [group("and", { name: "gt", params: [field("floor"), 1] })],
            },
          },
        ]),
        { sourceSchema: source, targetSchema: target },
      ),
    ).rejects.toMatchObject({ code: "COMPARISON_REQUIRES_NUMBERS" });
    const gone = { ...data, addresses: [{ street: "x", city: "y" }] };
    await expect(
      applyTransform(
        gone,
        documentWith([
          {
            name: "filter",
            body: {
              name: "and",
              params: [group("and", { name: "eq", params: [field("label"), "home"] })],
            },
          },
        ]),
        { sourceSchema: source, targetSchema: target },
      ),
    ).rejects.toMatchObject({ code: "MISSING_SOURCE_VALUE" });
  });

  it("still runs the deprecated params form", async () => {
    const output = await applyTransform(
      data,
      documentWith([{ name: "filter", params: [field("label"), "work"] }]),
      { sourceSchema: source, targetSchema: target },
    );
    expect(output).toEqual({ shipping: [{ line1: "1 Main Street" }] });
  });
});

describe("filter body parsing", () => {
  const parseEffect = (effect: unknown) => {
    try {
      parseTransformDocument({
        kind: "transform",
        version: 1,
        keys: { shipping: { from: "#/properties/addresses", effect: [effect] } },
      });
      return "ok";
    } catch (error) {
      return error instanceof TransformError ? error.code : String(error);
    }
  };
  const eq = { name: "eq", params: [field("label"), "home"] };

  it("accepts the three-level body and round-trips it", () => {
    const effect = {
      name: "filter",
      body: { name: "or", params: [{ name: "and", params: [eq] }] },
    };
    const parsed = parseTransformDocument({
      kind: "transform",
      version: 1,
      keys: { shipping: { from: "#/properties/addresses", effect: [effect] } },
    });
    expect(parsed.keys?.shipping?.effect).toEqual([effect]);
  });

  it("rejects malformed bodies with stable codes", () => {
    const body = (params: unknown[], name = "and") => ({ name: "filter", body: { name, params } });
    expect(parseEffect({ name: "filter", body: { name: "and", params: [] }, params: [] })).toBe(
      "FILTER_BODY_WITH_PARAMS",
    );
    expect(parseEffect({ name: "group", body: { name: "and", params: [] } })).toBe(
      "BODY_ONLY_ON_FILTER",
    );
    expect(parseEffect(body([], "xor"))).toBe("FILTER_BODY_INVALID");
    expect(parseEffect(body([]))).toBe("FILTER_BODY_EMPTY");
    expect(parseEffect(body([eq]))).toBe("FILTER_GROUP_INVALID");
    expect(parseEffect(body([{ name: "and", params: [] }]))).toBe("FILTER_GROUP_EMPTY");
    expect(parseEffect(body([{ name: "and", params: [{ name: "or", params: [eq] }] }]))).toBe(
      "FILTER_GROUP_NESTED",
    );
    expect(parseEffect(body([{ name: "and", params: [{ ...eq, extra: true }] }]))).toBe(
      "UNKNOWN_CONDITION_KEY",
    );
    expect(parseEffect(body([{ name: "and", params: [{ name: "like", params: [] }] }]))).toBe(
      "UNSUPPORTED_CONDITION",
    );
    expect(
      parseEffect(
        body([{ name: "and", params: [{ name: "eq", params: ["home", field("label")] }] }]),
      ),
    ).toBe("CONDITION_LEFT_NOT_SOURCE");
    expect(
      parseEffect(body([{ name: "and", params: [{ name: "eq", params: [field("label")] }] }])),
    ).toBe("CONDITION_PARAM_COUNT");
    expect(
      parseEffect(
        body([{ name: "and", params: [{ name: "in", params: [field("label"), field("city")] }] }]),
      ),
    ).toBe("CONDITION_RIGHT_NOT_CONSTANT");
  });
});

describe("filter editing helpers", () => {
  const empty: TransformDocument = {
    kind: "transform",
    version: 1,
    keys: { shipping: { from: "#/properties/addresses" } },
  };
  const context = keyContext(source, target, empty, ["shipping"], { interior: true });

  it("creates a filter with one group and a first condition on the element", () => {
    expect(createFilterEffect(source, context)).toEqual({
      name: "filter",
      body: {
        name: "and",
        params: [{ name: "and", params: [{ name: "eq", params: [field("street"), ""] }] }],
      },
    });
  });

  it("offers operators by type and reads enum, oneOf and boolean choices", () => {
    expect(operatorsForType("string")).toEqual(["eq", "neq", "in", "notIn"]);
    expect(operatorsForType("boolean")).toEqual(["eq", "neq"]);
    expect(operatorsForType("integer")).toContain("gte");
    expect(constantChoices({ type: "string", enum: ["a", "b"] })).toEqual([
      { value: "a" },
      { value: "b" },
    ]);
    expect(
      constantChoices({ oneOf: [{ const: 1, title: "One" }, { const: 2 }] } as JSONSchema),
    ).toEqual([{ value: 1, label: "One" }, { value: 2 }]);
    expect(constantChoices({ type: "boolean" })).toEqual([{ value: true }, { value: false }]);
    expect(constantChoices({ type: "string" })).toBeUndefined();
  });

  it("resets the operator and value when the left field changes type", () => {
    const condition: FilterCondition = { name: "gte", params: [field("floor"), 2] };
    expect(conditionWithLeft(source, condition, field("label"))).toEqual({
      name: "eq",
      params: [field("label"), "home"],
    });
    expect(conditionWithLeft(source, condition, field("floor"))).toEqual(condition);
    expect(
      conditionWithLeft(source, { name: "eq", params: [field("city"), "Bath"] }, field("label")),
    ).toEqual({ name: "eq", params: [field("label"), "home"] });
    expect(
      conditionWithLeft(source, { name: "eq", params: [field("label"), "work"] }, field("city")),
    ).toEqual({ name: "eq", params: [field("city"), "work"] });
    expect(
      conditionWithOperator(source, { name: "eq", params: [field("label"), "work"] }, "in"),
    ).toEqual({
      name: "in",
      params: [field("label"), "work"],
    });
    expect(
      conditionWithOperator(source, { name: "in", params: [field("city"), "a", "b"] }, "eq"),
    ).toEqual({ name: "eq", params: [field("city"), "a"] });
  });

  it("removes an emptied group and an emptied body", () => {
    const body: FilterBody = {
      name: "and",
      params: [group("and", { name: "eq", params: [field("city"), "Bath"] })],
    };
    const two = addFilterGroup(body, group("or", { name: "eq", params: [field("label"), "home"] }));
    expect(two.params).toHaveLength(2);
    expect(setGroupLogic(setBodyLogic(two, "or"), 1, "and").params[1]?.name).toBe("and");
    expect(removeFilterCondition(two, 0, 0)?.params).toEqual([two.params[1]]);
    expect(removeFilterCondition(body, 0, 0)).toBeUndefined();
  });

  it("converts a source-and-constant legacy filter, not a truthy one", () => {
    expect(legacyFilterToBody(["home", field("label")])).toEqual({
      name: "and",
      params: [group("and", { name: "eq", params: [field("label"), "home"] })],
    });
    expect(legacyFilterToBody([field("label"), field("city")])).toBeUndefined();
  });

  it("keeps a body whose operands fit and clears one whose operand left the schema", () => {
    const body: FilterBody = {
      name: "and",
      params: [group("and", { name: "eq", params: [field("label"), "home"] })],
    };
    const document = documentWith([{ name: "filter", body }]);
    expect(effectOperands({ name: "filter", body })).toEqual([field("label"), "home"]);
    expect(fitTransformDocument(source, target, document).cleared).toEqual([]);
    const narrowed: JSONSchema = {
      type: "object",
      properties: {
        addresses: {
          type: "array",
          items: { type: "object", properties: { street: { type: "string" } } },
        },
      },
    };
    expect(fitTransformDocument(narrowed, target, document).cleared.map((c) => c.path)).toEqual([
      "shipping",
    ]);
  });
});
