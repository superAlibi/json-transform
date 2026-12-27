import { describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import { createEmptyTransformDocument, parseTransformDocument } from "../src/document.ts";
import { TransformError } from "../src/error.ts";
import type { JSONSchema, TransformDocument, TransformNode } from "../src/types.ts";
import { validateDocument } from "../src/validate.ts";

const personSource: JSONSchema = {
  type: "object",
  required: ["username"],
  properties: {
    username: { type: "string" },
    email: { type: "string" },
    addresses: {
      type: "array",
      items: {
        type: "object",
        properties: { street: { type: "string" } },
      },
    },
  },
};

const personTarget: JSONSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string" },
    shipping: {
      type: "array",
      items: {
        type: "object",
        properties: { line1: { type: "string" } },
      },
    },
  },
};

const nestedSource: JSONSchema = {
  type: "object",
  properties: {
    orders: {
      type: "array",
      items: {
        type: "object",
        properties: {
          lines: {
            type: "array",
            items: {
              type: "object",
              properties: { sku: { type: "string" }, kind: { type: "string" } },
            },
          },
        },
      },
    },
    address: {
      type: "object",
      properties: { city: { type: "string" } },
    },
  },
};

const nestedTarget: JSONSchema = {
  type: "object",
  properties: {
    shipments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: { code: { type: "string" } },
            },
          },
          city: { type: "string" },
        },
      },
    },
    entries: {
      type: "array",
      items: {
        type: "object",
        properties: { code: { type: "string" } },
      },
    },
  },
};

describe("transform document", () => {
  it("parses a keys document and rejects unknown node keys", () => {
    const document = parseTransformDocument({
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/username" } },
    });
    expect(document.keys?.name?.from).toBe("#/properties/username");
    expect(() =>
      parseTransformDocument({
        kind: "transform",
        version: 1,
        keys: { name: { from: "#/properties/username", transform: "nope" } },
      }),
    ).toThrow(TransformError);
  });

  it("marks a missing source pointer invalid", () => {
    const document: TransformDocument = {
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/missing" } },
    };
    expect(validateDocument(personSource, personTarget, document).ok).toBe(false);
  });
});

describe("applyTransform", () => {
  it("copies only declared keys", async () => {
    const output = await applyTransform(
      { username: "Ada", email: "ada@example.com" },
      {
        kind: "transform",
        version: 1,
        keys: { name: { from: "#/properties/username" } },
      },
      { sourceSchema: personSource, targetSchema: personTarget },
    );
    expect(output).toEqual({ name: "Ada" });
  });

  it("copies the source when keys are omitted", async () => {
    const source = { username: "Ada", email: "ada@example.com" };
    const output = await applyTransform(source, createEmptyTransformDocument(), {
      sourceSchema: {
        type: "object",
        properties: { username: { type: "string" }, email: { type: "string" } },
      },
    });
    expect(output).toEqual(source);
  });

  it("maps one array level with scope concatenation", async () => {
    const output = await applyTransform(
      { username: "Ada", addresses: [{ street: "1 Main" }, { street: "2 Side" }] },
      {
        kind: "transform",
        version: 1,
        keys: {
          name: { from: "#/properties/username" },
          shipping: {
            from: "#/properties/addresses",
            keys: {
              line1: {
                scope: "#/properties/addresses/items",
                from: "#/properties/street",
              },
            },
          },
        },
      },
      { sourceSchema: personSource, targetSchema: personTarget },
    );
    expect(output).toEqual({
      name: "Ada",
      shipping: [{ line1: "1 Main" }, { line1: "2 Side" }],
    });
  });

  it("maps nested arrays two levels to two levels", async () => {
    const output = await applyTransform(
      {
        orders: [{ lines: [{ sku: "A1" }, { sku: "B2" }] }, { lines: [{ sku: "C3" }] }],
      },
      {
        kind: "transform",
        version: 1,
        keys: {
          shipments: {
            from: "#/properties/orders",
            keys: {
              items: {
                scope: "#/properties/orders/items",
                from: "#/properties/lines",
                keys: {
                  code: {
                    scope: "#/properties/orders/items/properties/lines/items",
                    from: "#/properties/sku",
                  },
                },
              },
            },
          },
        },
      },
      { sourceSchema: nestedSource, targetSchema: nestedTarget },
    );
    expect(output).toEqual({
      shipments: [{ items: [{ code: "A1" }, { code: "B2" }] }, { items: [{ code: "C3" }] }],
    });
  });

  it("flattens a deeper source array onto a shallower target array", async () => {
    const output = await applyTransform(
      {
        orders: [{ lines: [{ sku: "A1" }, { sku: "B2" }] }, { lines: [{ sku: "C3" }] }],
      },
      {
        kind: "transform",
        version: 1,
        keys: {
          entries: {
            from: "#/properties/orders",
            keys: {
              code: {
                scope: "#/properties/orders/items/properties/lines/items",
                from: "#/properties/sku",
              },
            },
          },
        },
      },
      { sourceSchema: nestedSource, targetSchema: nestedTarget },
    );
    expect(output).toEqual({
      entries: [{ code: "A1" }, { code: "B2" }, { code: "C3" }],
    });
  });

  it("reads an ancestor object from inside an array", async () => {
    const output = await applyTransform(
      {
        address: { city: "London" },
        orders: [{ lines: [{ sku: "A1" }] }],
      },
      {
        kind: "transform",
        version: 1,
        keys: {
          shipments: {
            from: "#/properties/orders",
            keys: {
              city: {
                scope: "#",
                from: "#/properties/address/properties/city",
              },
            },
          },
        },
      },
      { sourceSchema: nestedSource, targetSchema: nestedTarget },
    );
    expect(output).toEqual({ shipments: [{ city: "London" }] });
  });

  it("fails when a required source field is missing and names the field", async () => {
    await expect(
      applyTransform(
        { email: "ada@example.com" },
        {
          kind: "transform",
          version: 1,
          keys: { name: { from: "#/properties/username" } },
        },
        { sourceSchema: personSource, targetSchema: personTarget },
      ),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof TransformError &&
        error.field.includes("username") &&
        error.message.includes("username")
      );
    });
  });

  it("fails when a source array is missing or empty", async () => {
    const document: TransformDocument = {
      kind: "transform",
      version: 1,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: {
            line1: { scope: "#/properties/addresses/items", from: "#/properties/street" },
          },
        },
      },
    };
    const options = { sourceSchema: personSource, targetSchema: personTarget };
    await expect(applyTransform({ username: "Ada" }, document, options)).rejects.toThrow(
      /Missing optional source array/,
    );
    await expect(
      applyTransform({ username: "Ada", addresses: [] }, document, options),
    ).rejects.toThrow(/Source array is empty/);
  });

  it("rejects filter on an atomic key inside an iteration", async () => {
    await expect(
      applyTransform(
        { username: "Ada", addresses: [{ street: "1 Main" }] },
        {
          kind: "transform",
          version: 1,
          keys: {
            name: { from: "#/properties/username" },
            shipping: {
              from: "#/properties/addresses",
              keys: {
                line1: {
                  scope: "#/properties/addresses/items",
                  from: "#/properties/street",
                  effect: [
                    {
                      name: "filter",
                      params: [
                        { scope: "#/properties/addresses/items", from: "#/properties/street" },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
        { sourceSchema: personSource, targetSchema: personTarget },
      ),
    ).rejects.toThrow(/atomic key inside an iteration cannot use the filter effect/);
  });

  it("filters an array node itself", async () => {
    const output = await applyTransform(
      {
        orders: [{ lines: [{ sku: "A1", kind: "book" }] }, { lines: [{ sku: "B2", kind: "toy" }] }],
      },
      {
        kind: "transform",
        version: 1,
        keys: {
          entries: {
            from: "#/properties/orders",
            effect: [
              {
                name: "filter",
                params: [{ scope: "#/properties/orders/items", from: "" }],
              },
            ],
            keys: {
              code: {
                scope: "#/properties/orders/items/properties/lines/items",
                from: "#/properties/sku",
              },
            },
          },
        },
      },
      { sourceSchema: nestedSource, targetSchema: nestedTarget },
    );
    expect(output).toEqual({ entries: [{ code: "A1" }, { code: "B2" }] });
  });

  it("fails when a comparison result would need to reach a later filter", async () => {
    await expect(
      applyTransform(
        { orders: [{ lines: [{ sku: "A1", kind: "book" }] }] },
        {
          kind: "transform",
          version: 1,
          keys: {
            entries: {
              from: "#/properties/orders",
              effect: [
                {
                  name: "eq",
                  params: [{ scope: "#/properties/orders/items", from: "" }, "book"],
                },
                {
                  name: "filter",
                  params: [{ scope: "#/properties/orders/items", from: "" }],
                },
              ],
            },
          },
        },
        { sourceSchema: nestedSource, targetSchema: nestedTarget },
      ),
    ).rejects.toThrow(/comparison-to-filter handoff|comparison result to a later filter/);
  });

  it("runs scalar effect conversions", async () => {
    const output = await applyTransform(
      { username: "Ada" },
      {
        kind: "transform",
        version: 1,
        keys: {
          name: {
            from: "#/properties/username",
            effect: [{ name: "upperCase", params: [] }],
          },
        },
      },
      { sourceSchema: personSource, targetSchema: personTarget },
    );
    expect(output).toEqual({ name: "ADA" });
  });

  it("checks the type after effect conversions, and the source type without them", async () => {
    const sourceSchema: JSONSchema = {
      type: "object",
      properties: { age: { type: "integer" }, code: { type: "string" } },
    };
    const targetSchema: JSONSchema = {
      type: "object",
      properties: { label: { type: "string" } },
    };
    const run = (label: TransformNode) =>
      applyTransform(
        { age: 36, code: "7" },
        { kind: "transform", version: 1, keys: { label } },
        { sourceSchema, targetSchema },
      );
    await expect(run({ from: "#/properties/age" })).rejects.toThrow(
      /Source and target types do not match/,
    );
    await expect(
      run({ from: "#/properties/age", effect: [{ name: "numberToString", params: [] }] }),
    ).resolves.toEqual({ label: "36" });
    await expect(
      run({ from: "#/properties/code", effect: [{ name: "parseNumber", params: [] }] }),
    ).rejects.toThrow(/Transformed value type does not match target schema/);
  });

  it("requires a source validation hook to return a result", async () => {
    await expect(
      applyTransform(
        { username: "Ada" },
        { kind: "transform", version: 1, keys: { name: { from: "#/properties/username" } } },
        {
          sourceSchema: personSource,
          targetSchema: personTarget,
          validateSource: () => undefined as never,
        },
      ),
    ).rejects.toThrow(/must return a result/);

    const output = await applyTransform(
      { username: "Ada" },
      { kind: "transform", version: 1, keys: { name: { from: "#/properties/username" } } },
      {
        sourceSchema: personSource,
        targetSchema: personTarget,
        validateSource: async () => ({ ok: true }),
      },
    );
    expect(output).toEqual({ name: "Ada" });
  });
});
