import { describe, expect, it } from "vitest";
import { createMappingInteraction } from "../src/interaction.ts";
import { createVueTransformStore } from "../src/store.ts";

describe("vue transform store", () => {
  it("holds a keys document", () => {
    const store = createVueTransformStore({
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/username" } },
    });
    expect(store.document.value.keys?.name?.from).toBe("#/properties/username");
  });

  it("does not write keys from drag or pick in this stage", () => {
    const store = createVueTransformStore();
    const interaction = createMappingInteraction(store);
    interaction.startDrag([]);
    expect(interaction.dropOnTarget([])).toBe(false);
    expect(store.document.value.keys).toBeUndefined();
    expect(interaction.state.lastRejection).toContain("not in this stage");
  });
});
