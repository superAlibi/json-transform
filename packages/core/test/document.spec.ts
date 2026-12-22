import { describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import {
  createEmptyTransformDocument,
  createMapping,
  findMappingsBySource,
  upsertMapping,
} from "../src/document.ts";
import { appendItems, appendProperty, propertyPath } from "../src/path.ts";
import { createTransformStore } from "../src/store.ts";
import type { JSONSchema } from "../src/types.ts";
import { validateDocument } from "../src/validate.ts";

const sourceSchema: JSONSchema = {
  type: "object",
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

const targetSchema: JSONSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    displayName: { type: "string" },
    contactEmail: { type: "string" },
    shipping: {
      type: "array",
      items: {
        type: "object",
        properties: { line1: { type: "string" } },
      },
    },
  },
};

describe("transform document", () => {
  it("keeps one inbound mapping per target and allows fan-out", () => {
    let document = createEmptyTransformDocument();
    document = upsertMapping(
      document,
      createMapping({ source: propertyPath("username"), target: propertyPath("name") }),
    );
    document = upsertMapping(
      document,
      createMapping({ source: propertyPath("email"), target: propertyPath("name") }),
    );
    document = upsertMapping(
      document,
      createMapping({ source: propertyPath("username"), target: propertyPath("displayName") }),
    );

    expect(document.mappings).toHaveLength(2);
    expect(
      document.mappings.find(
        (mapping) => mapping.target[0]?.kind === "property" && mapping.target[0].name === "name",
      )?.source,
    ).toEqual(propertyPath("email"));
    expect(findMappingsBySource(document, propertyPath("username"))).toHaveLength(1);
  });

  it("marks mappings invalid after a field disappears", () => {
    const document = upsertMapping(
      createEmptyTransformDocument(),
      createMapping({ source: propertyPath("username"), target: propertyPath("name") }),
    );
    const nextSource: JSONSchema = { type: "object", properties: { email: { type: "string" } } };
    expect(validateDocument(sourceSchema, targetSchema, document).ok).toBe(true);
    expect(validateDocument(nextSource, targetSchema, document).ok).toBe(false);
  });
});

describe("applyTransform", () => {
  it("copies object properties and array item fields", () => {
    const store = createTransformStore();
    store.addMapping({ source: propertyPath("username"), target: propertyPath("name") });
    store.addMapping({ source: propertyPath("email"), target: propertyPath("contactEmail") });
    store.addMapping({
      source: appendProperty(appendItems(propertyPath("addresses")), "street"),
      target: appendProperty(appendItems(propertyPath("shipping")), "line1"),
    });

    const output = applyTransform(
      {
        username: "Ada",
        email: "ada@example.com",
        addresses: [{ street: "1 Main" }, { street: "2 Side" }],
      },
      store.getSnapshot(),
    );

    expect(output).toEqual({
      name: "Ada",
      contactEmail: "ada@example.com",
      shipping: [{ line1: "1 Main" }, { line1: "2 Side" }],
    });
  });
});
