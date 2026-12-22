import { propertyPath } from "@jse-transform/core";
import { describe, expect, it } from "vitest";
import { createMappingInteraction } from "../src/interaction.ts";
import { createVueTransformStore } from "../src/store.ts";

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
});
