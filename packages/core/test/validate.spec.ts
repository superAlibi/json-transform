import { describe, expect, it } from "vitest";
import type { JSONSchema } from "../src/types.ts";
import { FILTER_ONLY_ON_ARRAY_NODE, validateDocument } from "../src/validate.ts";

const sourceSchema: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string" },
    addresses: {
      type: "array",
      items: {
        type: "object",
        properties: { street: { type: "string" } },
      },
    },
  },
};

const targetSchema: JSONSchema = {
  type: "object",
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

describe("document validation", () => {
  it("accepts a keys document whose pointers resolve", () => {
    const result = validateDocument(sourceSchema, targetSchema, {
      kind: "transform",
      version: 1,
      keys: {
        name: { from: "#/properties/username" },
        shipping: {
          from: "#/properties/addresses",
          keys: {
            line1: { scope: "#/properties/addresses/items", from: "#/properties/street" },
          },
        },
      },
    });
    expect(result.ok).toBe(true);
  });

  it("rejects filter on an atomic key inside an iteration", () => {
    const result = validateDocument(sourceSchema, targetSchema, {
      kind: "transform",
      version: 1,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          keys: {
            line1: {
              scope: "#/properties/addresses/items",
              from: "#/properties/street",
              effect: [
                {
                  name: "filter",
                  params: [{ scope: "#/properties/addresses/items", from: "#/properties/street" }],
                },
              ],
            },
          },
        },
      },
    });
    expect(result.ok).toBe(false);
    expect(result.issues.join(" ")).toContain(FILTER_ONLY_ON_ARRAY_NODE);
  });
});
