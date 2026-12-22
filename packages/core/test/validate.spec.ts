import { describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import { createEmptyTransformDocument, createMapping, upsertMapping } from "../src/document.ts";
import { appendItems, appendProperty, propertyPath } from "../src/path.ts";
import type { JSONSchema } from "../src/types.ts";
import {
  SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY,
  validateDocument,
  validateMapping,
} from "../src/validate.ts";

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

const sourceArrayField = appendProperty(appendItems(propertyPath("addresses")), "street");
const targetArrayField = appendProperty(appendItems(propertyPath("shipping")), "line1");

describe("array mapping validation", () => {
  it("accepts a source array item field mapped onto a target field under an array", () => {
    const mapping = createMapping({
      source: sourceArrayField,
      target: targetArrayField,
    });
    const result = validateMapping(sourceSchema, targetSchema, mapping);
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("rejects a source array item field mapped onto a target field with no array ancestor", () => {
    const mapping = createMapping({
      source: sourceArrayField,
      target: propertyPath("name"),
    });
    const result = validateMapping(sourceSchema, targetSchema, mapping);
    expect(result.ok).toBe(false);
    expect(result.issues).toContain(SOURCE_ARRAY_FIELD_NEEDS_TARGET_ARRAY);

    const document = upsertMapping(createEmptyTransformDocument(), mapping);
    expect(validateDocument(sourceSchema, targetSchema, document).ok).toBe(false);
    expect(applyTransform({ addresses: [{ street: "1 Main" }] }, document)).toEqual({});
  });

  it("keeps whole-array to whole-array mappings valid", () => {
    const mapping = createMapping({
      source: propertyPath("addresses"),
      target: propertyPath("shipping"),
    });
    const result = validateMapping(sourceSchema, targetSchema, mapping);
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);

    const document = upsertMapping(createEmptyTransformDocument(), mapping);
    expect(validateDocument(sourceSchema, targetSchema, document).ok).toBe(true);
    expect(
      applyTransform({ addresses: [{ street: "1 Main" }, { street: "2 Side" }] }, document),
    ).toEqual({
      shipping: [{ street: "1 Main" }, { street: "2 Side" }],
    });
  });
});
