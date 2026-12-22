import { type JSONSchema, propertyPath } from "@jse-transform/core";
import { describe, expect, it } from "vitest";
import { createMappingInteraction } from "../src/interaction.ts";
import { createVueTransformStore } from "../src/store.ts";

const sourceSchema: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string" },
    age: { type: "integer" },
  },
};

const targetSchema: JSONSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    displayName: { type: "string" },
    years: { type: "integer" },
  },
};

describe("vue transform store", () => {
  it("maps a dropped or picked source onto a target", () => {
    const store = createVueTransformStore();
    const interaction = createMappingInteraction(store);

    interaction.startDrag(propertyPath("username"));
    expect(interaction.dropOnTarget(propertyPath("name"))).toBe(true);
    expect(store.document.value.mappings).toHaveLength(1);

    interaction.startPick(propertyPath("displayName"));
    expect(interaction.pickSource(propertyPath("username"))).toBe(true);
    expect(store.document.value.mappings).toHaveLength(2);
  });

  it("refuses a drop or pick when source and target types do not match", () => {
    const store = createVueTransformStore();
    const interaction = createMappingInteraction(store, {
      getSchemas: () => ({ sourceSchema, targetSchema }),
    });

    interaction.startDrag(propertyPath("age"));
    expect(interaction.dropOnTarget(propertyPath("name"))).toBe(false);
    expect(store.document.value.mappings).toHaveLength(0);
    expect(interaction.state.lastRejection).toContain("Types do not match");

    interaction.startPick(propertyPath("name"));
    expect(interaction.pickSource(propertyPath("age"))).toBe(false);
    expect(store.document.value.mappings).toHaveLength(0);
    expect(interaction.state.lastRejection).toContain("integer");
    expect(interaction.state.lastRejection).toContain("string");

    interaction.startPick(propertyPath("years"));
    expect(interaction.pickSource(propertyPath("age"))).toBe(true);
    expect(store.document.value.mappings).toHaveLength(1);
    expect(interaction.state.lastRejection).toBeNull();
  });
});
