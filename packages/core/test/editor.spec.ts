import { describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import {
  allowedEffectNames,
  autoMapSameNames,
  buildSourceFieldTree,
  buildTargetKeyTree,
  compatibleFieldOptions,
  executableScopes,
  fitTransformDocument,
  groupKeyChoices,
  keyContext,
  markedFieldOptions,
  planSourceMapping,
  rootFieldOptions,
  sourceFieldsUnderScope,
  switchScope,
  typeMismatchHint,
  writeNodeAt,
} from "../src/editor.ts";
import { runSourceValidation } from "../src/sourceValidation.ts";
import type { EffectItem, JSONSchema, TransformDocument } from "../src/types.ts";

const sourceSchema: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string" },
    age: { type: "integer" },
    address: { type: "object", properties: { city: { type: "string" } } },
    addresses: {
      type: "array",
      items: { type: "object", properties: { street: { type: "string" } } },
    },
    orders: {
      type: "array",
      items: {
        type: "object",
        properties: {
          address: { type: "object", properties: { city: { type: "string" } } },
          lines: {
            type: "array",
            items: {
              type: "object",
              properties: {
                sku: { type: "string" },
                kind: { type: "string", enum: ["book", "toy"] },
              },
            },
          },
        },
      },
    },
    warehouse: {
      type: "object",
      properties: {
        bins: {
          type: "array",
          items: { type: "object", properties: { code: { type: "string" } } },
        },
      },
    },
  },
};

const targetSchema: JSONSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    years: { type: "number" },
    shipping: {
      type: "array",
      items: { type: "object", properties: { line1: { type: "string" } } },
    },
    shipments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          city: { type: "string" },
          items: {
            type: "array",
            items: { type: "object", properties: { code: { type: "string" } } },
          },
        },
      },
    },
    entries: {
      type: "array",
      items: { type: "object", properties: { code: { type: "string" } } },
    },
    bins: {
      type: "array",
      items: { type: "object", properties: { code: { type: "string" } } },
    },
    byKind: {
      type: "object",
      additionalProperties: {
        type: "array",
        items: { type: "object", properties: { sku: { type: "string" } } },
      },
    },
  },
};

const empty: TransformDocument = { kind: "transform", version: 1 };

function pointers(document: TransformDocument, keyPath: string[]): string[] {
  return keyContext(sourceSchema, targetSchema, document, keyPath).scopeOptions.map(
    (option) => option.pointer,
  );
}

describe("target key tree", () => {
  it("follows the target schema hierarchy", () => {
    const tree = buildTargetKeyTree(targetSchema);
    const shipments = tree.find((node) => node.key === "shipments");
    expect(shipments?.kind).toBe("array");
    expect(shipments?.children.map((child) => child.key)).toEqual(["city", "items"]);
    expect(shipments?.children[1]?.children[0]?.keyPath).toEqual(["shipments", "items", "code"]);
    expect(tree.find((node) => node.key === "byKind")?.kind).toBe("dynamic");
  });

  it("lists source fields inside arrays for dragging", () => {
    const tree = buildSourceFieldTree(sourceSchema);
    const orders = tree.find((node) => node.name === "orders");
    const lines = orders?.children.find((node) => node.name === "lines");
    expect(lines?.children.map((node) => node.pointer)).toContain(
      "#/properties/orders/items/properties/lines/items/properties/sku",
    );
  });
});

describe("opened scope list", () => {
  it("is empty outside an iteration", () => {
    const context = keyContext(sourceSchema, targetSchema, empty, ["name"]);
    expect(context.iterating).toBe(false);
    expect(context.scopeOptions).toEqual([]);
  });

  it("blocks item keys until the array node has a source array", () => {
    const context = keyContext(sourceSchema, targetSchema, empty, ["shipping", "line1"]);
    expect(context.blocked).toContain("Choose the source array on shipping first");
  });

  it("offers the array items and the root object for shipping[].line1", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { shipping: { from: "#/properties/addresses" } },
    };
    expect(pointers(document, ["shipping", "line1"])).toEqual([
      "#/properties/addresses/items",
      "#",
    ]);
  });

  it("offers both array levels for nested shipments[].items[].code", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipments: {
          from: "#/properties/orders",
          keys: {
            items: { scope: "#/properties/orders/items", from: "#/properties/lines" },
          },
        },
      },
    };
    expect(pointers(document, ["shipments", "items", "code"])).toEqual([
      "#/properties/orders/items",
      "#/properties/orders/items/properties/lines/items",
      "#",
    ]);
  });

  it("offers the inner array for flatten entries[].code", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { entries: { from: "#/properties/orders" } },
    };
    const context = keyContext(sourceSchema, targetSchema, document, ["entries", "code"]);
    expect(context.scopeOptions.map((option) => option.pointer)).toEqual([
      "#/properties/orders/items",
      "#/properties/orders/items/properties/lines/items",
      "#",
    ]);
    expect(context.scopeOptions[1]?.flatten).toBe(true);
  });

  it("includes an intermediate ancestor object", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { bins: { from: "#/properties/warehouse/properties/bins" } },
    };
    expect(pointers(document, ["bins", "code"])).toEqual([
      "#/properties/warehouse/properties/bins/items",
      "#",
      "#/properties/warehouse",
    ]);
  });

  it("does not let a higher array level execute a read inside a deeper array", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { entries: { from: "#/properties/orders" } },
    };
    const context = keyContext(sourceSchema, targetSchema, document, ["entries", "code"]);
    const sku = "#/properties/orders/items/properties/lines/items/properties/sku";
    expect(executableScopes(context, sku).map((option) => option.pointer)).toEqual([
      "#/properties/orders/items/properties/lines/items",
    ]);
    const rootCity = "#/properties/address/properties/city";
    expect(executableScopes(context, rootCity).map((option) => option.pointer)).toEqual(["#"]);
  });
});

describe("source field options", () => {
  it("stops at arrays under a scope", () => {
    const fields = sourceFieldsUnderScope(sourceSchema, "#/properties/orders/items");
    expect(fields.map((field) => field.from)).toEqual([
      "",
      "#/properties/address",
      "#/properties/address/properties/city",
      "#/properties/lines",
    ]);
  });

  it("offers every root object path without a type filter, never through an array", () => {
    const fields = rootFieldOptions(sourceSchema, { type: "string" }, undefined);
    expect(fields.map((field) => field.pointer)).toEqual([
      "#/properties/username",
      "#/properties/age",
      "#/properties/address",
      "#/properties/address/properties/city",
      "#/properties/addresses",
      "#/properties/orders",
      "#/properties/warehouse",
      "#/properties/warehouse/properties/bins",
    ]);
    expect(fields.every((field) => !field.pointer.includes("/items"))).toBe(true);
  });

  it("marks root options whose type does not fit the target after its effect", () => {
    const string = { type: "string" } as JSONSchema;
    const marks = (effect?: EffectItem[]) =>
      Object.fromEntries(
        rootFieldOptions(sourceSchema, string, effect)
          .slice(0, 3)
          .map((field) => [field.pointer, field.typeMismatch?.conversions]),
      );
    expect(marks()).toEqual({
      "#/properties/username": undefined,
      "#/properties/age": ["numberToString"],
      "#/properties/address": [],
    });
    const age = rootFieldOptions(sourceSchema, string, undefined)[1];
    expect(age?.typeMismatch?.reason).toBe(
      "source and target types do not match: target expects string, source gives integer",
    );
    expect(marks([{ name: "numberToString", params: [] }])).toEqual({
      "#/properties/username": [],
      "#/properties/age": undefined,
      "#/properties/address": [],
    });
  });

  it("keeps the source array rule for a root target array", () => {
    const shipping = (targetSchema as { properties: Record<string, JSONSchema> }).properties
      .shipping as JSONSchema;
    expect(
      rootFieldOptions(sourceSchema, shipping, undefined).map((field) => field.pointer),
    ).toEqual([
      "#/properties/addresses",
      "#/properties/orders",
      "#/properties/warehouse/properties/bins",
    ]);
  });

  it("offers every field under a scope without a type filter and marks mismatches", () => {
    const fields = markedFieldOptions(
      sourceSchema,
      { type: "string" },
      undefined,
      "#/properties/orders/items",
    );
    expect(
      fields.map((field) => [field.from, field.typeLabel, field.typeMismatch?.conversions]),
    ).toEqual([
      ["", "object", []],
      ["#/properties/address", "object", []],
      ["#/properties/address/properties/city", "string", undefined],
      ["#/properties/lines", "array", []],
    ]);
  });

  it("keeps the source array rule for a target array under a scope", () => {
    const items = { type: "array", items: { type: "object" } } as JSONSchema;
    expect(
      markedFieldOptions(sourceSchema, items, undefined, "#/properties/orders/items").map(
        (field) => field.from,
      ),
    ).toEqual(["#/properties/lines"]);
  });

  it("names a root type mismatch and the conversions that fix it", () => {
    const string = { type: "string" } as JSONSchema;
    const integer = { type: "integer" } as JSONSchema;
    expect(typeMismatchHint(integer, string, undefined)).toEqual({
      reason: "source and target types do not match: target expects string, source gives integer",
      message: {
        key: "reason.typeMismatch",
        params: { expected: "string", actual: "integer" },
      },
      conversions: ["numberToString"],
    });
    expect(typeMismatchHint(integer, string, [{ name: "numberToString", params: [] }])).toBe(
      undefined,
    );
    expect(typeMismatchHint(string, { type: "number" }, undefined)?.conversions).toEqual([
      "parseNumber",
    ]);
    expect(typeMismatchHint({ type: "object" }, string, undefined)?.conversions).toEqual([]);
    expect(typeMismatchHint(string, string, undefined)).toBe(undefined);
  });

  it("offers only type-compatible fields", () => {
    const years = { type: "number" } as JSONSchema;
    const fields = compatibleFieldOptions(sourceSchema, years, undefined);
    expect(fields.map((field) => field.pointer)).toEqual(["#/properties/age"]);
    const integer = { type: "integer" } as JSONSchema;
    expect(compatibleFieldOptions(sourceSchema, integer, undefined).length).toBe(1);
    const withConversion = compatibleFieldOptions(sourceSchema, { type: "string" }, [
      { name: "numberToString", params: [] },
    ]);
    expect(withConversion.map((field) => field.pointer)).toEqual(["#/properties/age"]);
  });
});

describe("planning a mapping", () => {
  it("writes a root pointer outside an iteration", () => {
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      empty,
      ["name"],
      "#/properties/username",
    );
    expect(plan).toEqual({ ok: true, node: { from: "#/properties/username" } });
  });

  it("accepts a type mismatch outside an iteration", () => {
    expect(
      planSourceMapping(sourceSchema, targetSchema, empty, ["name"], "#/properties/age"),
    ).toEqual({ ok: true, node: { from: "#/properties/age" } });
    expect(
      planSourceMapping(sourceSchema, targetSchema, empty, ["name"], "#/properties/address"),
    ).toEqual({ ok: true, node: { from: "#/properties/address" } });
  });

  it("still needs a source array on a target array node", () => {
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      empty,
      ["shipping"],
      "#/properties/username",
    );
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.reason).toContain("source and target types do not match");
  });

  it("accepts a type mismatch inside an iteration", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { shipments: { from: "#/properties/orders", keys: {} } },
    };
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      document,
      ["shipments", "city"],
      "#/properties/orders/items/properties/address",
    );
    expect(plan).toEqual({
      ok: true,
      node: { scope: "#/properties/orders/items", from: "#/properties/address" },
    });
  });

  it("still needs a source array on an inner target array node", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { shipments: { from: "#/properties/orders", keys: {} } },
    };
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      document,
      ["shipments", "items"],
      "#/properties/orders/items/properties/address",
    );
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.reason).toContain("source and target types do not match");
  });

  it("keeps a type mismatch inside an iteration through the fit pass", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipments: {
          from: "#/properties/orders",
          keys: { city: { scope: "#/properties/orders/items", from: "#/properties/address" } },
        },
      },
    };
    const fit = fitTransformDocument(sourceSchema, targetSchema, document);
    expect(fit.cleared).toEqual([]);
    expect(fit.document).toEqual(document);
  });

  it("keeps a root type mismatch through the fit pass", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { name: { from: "#/properties/age" } },
    };
    const fit = fitTransformDocument(sourceSchema, targetSchema, document);
    expect(fit.cleared).toEqual([]);
    expect(fit.document.keys).toEqual({ name: { from: "#/properties/age" } });
  });

  it("rejects an array item field without a target array ancestor", () => {
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      empty,
      ["name"],
      "#/properties/addresses/items/properties/street",
    );
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.reason).toContain("requires a target array ancestor");
  });

  it("picks the deepest executable scope and a relative from", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { shipping: { from: "#/properties/addresses" } },
    };
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      document,
      ["shipping", "line1"],
      "#/properties/addresses/items/properties/street",
    );
    expect(plan).toEqual({
      ok: true,
      node: { scope: "#/properties/addresses/items", from: "#/properties/street" },
    });
  });

  it("uses an ancestor object scope for an outer field", () => {
    const document: TransformDocument = {
      ...empty,
      keys: { shipments: { from: "#/properties/orders", keys: {} } },
    };
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      document,
      ["shipments", "city"],
      "#/properties/address/properties/city",
    );
    expect(plan).toEqual({
      ok: true,
      node: { scope: "#", from: "#/properties/address/properties/city" },
    });
  });
});

describe("document edits and execution", () => {
  it("builds a flatten document that the executor runs", async () => {
    let document = writeNodeAt(sourceSchema, targetSchema, empty, ["entries"], {
      from: "#/properties/orders",
    });
    const plan = planSourceMapping(
      sourceSchema,
      targetSchema,
      document,
      ["entries", "code"],
      "#/properties/orders/items/properties/lines/items/properties/sku",
    );
    if (!plan.ok) throw new Error(plan.reason);
    document = writeNodeAt(sourceSchema, targetSchema, document, ["entries", "code"], plan.node);
    expect(document.keys?.entries).toEqual({
      from: "#/properties/orders",
      keys: {
        code: {
          scope: "#/properties/orders/items/properties/lines/items",
          from: "#/properties/sku",
        },
      },
    });
    const output = await applyTransform(
      { orders: [{ lines: [{ sku: "A" }, { sku: "B" }] }, { lines: [{ sku: "C" }] }] },
      document,
      { sourceSchema, targetSchema },
    );
    expect(output).toEqual({ entries: [{ code: "A" }, { code: "B" }, { code: "C" }] });
  });

  it("removes a node and keeps the array node", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: { line1: { scope: "#/properties/addresses/items", from: "#/properties/street" } },
        },
      },
    };
    const next = writeNodeAt(
      sourceSchema,
      targetSchema,
      document,
      ["shipping", "line1"],
      undefined,
    );
    expect(next.keys?.shipping).toEqual({ from: "#/properties/addresses", keys: {} });
  });

  it("switches the scope of a mapped key by clearing its from", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: { line1: { scope: "#/properties/addresses/items", from: "#/properties/street" } },
        },
      },
    };
    const next = switchScope(sourceSchema, targetSchema, document, ["shipping", "line1"], "#");
    expect(next.keys?.shipping).toEqual({ from: "#/properties/addresses", keys: {} });
    expect(fitTransformDocument(sourceSchema, targetSchema, next).cleared).toEqual([]);
  });

  it("keeps the effect and moves it to the new scope", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: {
            line1: {
              scope: "#/properties/addresses/items",
              from: "#/properties/street",
              effect: [{ name: "numberToString", params: [] }],
            },
          },
        },
      },
    };
    const next = switchScope(sourceSchema, targetSchema, document, ["shipping", "line1"], "#");
    expect(next.keys?.shipping?.keys?.line1).toEqual({
      scope: "#",
      effect: [{ name: "numberToString", params: [] }],
    });
  });

  it("drops the item keys of an inner array node when its scope switches", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipments: {
          from: "#/properties/orders",
          keys: {
            items: {
              scope: "#/properties/orders/items",
              from: "#/properties/lines",
              keys: { code: { scope: "#/properties/lines/items", from: "#/properties/sku" } },
            },
          },
        },
      },
    };
    const next = switchScope(sourceSchema, targetSchema, document, ["shipments", "items"], "#");
    expect(next.keys?.shipments).toEqual({ from: "#/properties/orders", keys: {} });
  });

  it("changes nothing when the scope stays the same", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: { line1: { scope: "#/properties/addresses/items", from: "#/properties/street" } },
        },
      },
    };
    expect(
      switchScope(
        sourceSchema,
        targetSchema,
        document,
        ["shipping", "line1"],
        "#/properties/addresses/items",
      ),
    ).toEqual(document);
  });
});

describe("fit pass after a target schema switch", () => {
  it("clears mappings that do not fit the new structure", () => {
    const document: TransformDocument = {
      ...empty,
      keys: {
        name: { from: "#/properties/username" },
        years: { from: "#/properties/age" },
        shipping: {
          from: "#/properties/addresses",
          keys: { line1: { scope: "#/properties/addresses/items", from: "#/properties/street" } },
        },
      },
    };
    const next: JSONSchema = {
      type: "object",
      properties: {
        name: { type: "string" },
        years: { type: "string" },
        shipping: { type: "string" },
      },
    };
    const result = fitTransformDocument(sourceSchema, next, document);
    expect(result.document.keys).toEqual({
      name: { from: "#/properties/username" },
      years: { from: "#/properties/age" },
    });
    expect(result.cleared.map((issue) => issue.path)).toEqual(["shipping"]);
  });
});

describe("auto-map and helpers", () => {
  it("maps the source clone onto itself and executes", async () => {
    const clone: JSONSchema = {
      type: "object",
      properties: {
        username: { type: "string" },
        addresses: sourceSchema.properties?.addresses as JSONSchema,
      },
    };
    const document = autoMapSameNames(sourceSchema, clone);
    expect(document.keys?.addresses).toEqual({
      from: "#/properties/addresses",
      keys: { street: { scope: "#/properties/addresses/items", from: "#/properties/street" } },
    });
    const output = await applyTransform(
      { username: "Ada", addresses: [{ street: "Main" }] },
      document,
      { sourceSchema, targetSchema: clone },
    );
    expect(output).toEqual({ username: "Ada", addresses: [{ street: "Main" }] });
  });

  it("offers filter only on arrays and group only on dynamic objects", () => {
    expect(allowedEffectNames("array")).toEqual(["filter"]);
    expect(allowedEffectNames("scalar")).not.toContain("filter");
    expect(allowedEffectNames("dynamic")).toEqual(["group"]);
  });

  it("lists group key choices for enum and oneOf const, typed for plain strings", () => {
    expect(groupKeyChoices({ type: "string", enum: ["book", "toy"] })).toEqual({
      mode: "choices",
      values: ["book", "toy"],
    });
    expect(
      groupKeyChoices({ oneOf: [{ const: "a", title: "A" }, { const: "b" }] } as JSONSchema),
    ).toEqual({ mode: "choices", values: ["a", "b"] });
    expect(groupKeyChoices({ type: "string" })).toEqual({ mode: "typed" });
  });

  it("runs the optional source validation hook", async () => {
    expect(await runSourceValidation({}, sourceSchema)).toEqual({
      status: "not-provided",
      issues: [],
    });
    const failed = await runSourceValidation({}, sourceSchema, async () => ({
      ok: false,
      issues: ["username is required"],
    }));
    expect(failed).toEqual({ status: "failed", issues: ["username is required"] });
  });
});
