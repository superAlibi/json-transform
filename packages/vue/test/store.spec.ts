import type { JSONSchema, TransformDocument } from "@jse-transform/core";
import { describe, expect, it } from "vitest";
import { nextTick, ref } from "vue";
import { createTransformEditor } from "../src/editor.ts";
import { createMappingInteraction } from "../src/interaction.ts";
import { useTransformPreview } from "../src/preview.ts";
import { createVueTransformStore } from "../src/store.ts";
import { createTargetSchemaSwitch } from "../src/targetSchema.ts";

const sourceSchema: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string" },
    age: { type: "integer" },
    addresses: {
      type: "array",
      items: { type: "object", properties: { street: { type: "string" } } },
    },
  },
};

const targetSchema: JSONSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    shipping: {
      type: "array",
      items: { type: "object", properties: { line1: { type: "string" } } },
    },
  },
};

function setup(document?: TransformDocument) {
  const store = createVueTransformStore(document);
  const editor = createTransformEditor({
    store,
    sourceSchema: () => sourceSchema,
    targetSchema: () => targetSchema,
  });
  return { store, editor, interaction: createMappingInteraction(editor) };
}

async function settle() {
  for (let index = 0; index < 5; index += 1) {
    await nextTick();
    await Promise.resolve();
  }
}

describe("vue transform store", () => {
  it("holds a keys document", () => {
    const store = createVueTransformStore({
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/username" } },
    });
    expect(store.document.value.keys?.name?.from).toBe("#/properties/username");
  });
});

describe("drag and pick interaction", () => {
  it("writes a compatible drop onto the target key", () => {
    const { store, interaction } = setup();
    interaction.startDrag("#/properties/username");
    expect(interaction.canDrop(["name"])).toBe(true);
    expect(interaction.dropOnTarget(["name"])).toBe(true);
    expect(store.document.value.keys?.name).toEqual({ from: "#/properties/username" });
  });

  it("offers and writes a root field whose type differs from the target key", () => {
    const { store, editor, interaction } = setup();
    expect(editor.fieldOptions(["name"]).map((option) => option.pointer)).toEqual([
      "#/properties/username",
      "#/properties/age",
      "#/properties/addresses",
    ]);
    interaction.startPick(["name"]);
    expect(interaction.pickSource("#/properties/age")).toBe(true);
    expect(store.document.value.keys?.name).toEqual({ from: "#/properties/age" });
  });

  it("marks root field options whose type differs, and updates the marks with the effect", () => {
    const { editor } = setup();
    const marks = () =>
      editor.fieldOptions(["name"]).map((option) => option.typeMismatch?.conversions);
    expect(marks()).toEqual([undefined, ["numberToString"], []]);
    editor.map(["name"], "#/properties/age");
    editor.addEffect(["name"], "numberToString");
    expect(marks()).toEqual([[], undefined, []]);
  });

  it("rejects a non-array pick on a target array with the reason", () => {
    const { store, interaction } = setup();
    interaction.startPick(["shipping"]);
    expect(interaction.pickSource("#/properties/username")).toBe(false);
    expect(interaction.state.lastRejection).toContain("source and target types do not match");
    expect(store.document.value.keys).toBeUndefined();
  });

  it("renders the last rejection in the editor locale and follows a locale switch", () => {
    const locale = ref("en");
    const store = createVueTransformStore();
    const editor = createTransformEditor({
      store,
      sourceSchema: () => sourceSchema,
      targetSchema: () => targetSchema,
      i18n: () => ({ locale: locale.value }),
    });
    const interaction = createMappingInteraction(editor);
    interaction.startPick(["shipping"]);
    expect(interaction.pickSource("#/properties/username")).toBe(false);
    expect(interaction.state.lastRejectionMessage?.key).toBe("reason.withMapping");
    expect(editor.lastRejection.value).toContain("source and target types do not match");
    locale.value = "zh-CN";
    expect(editor.lastRejection.value).toContain("源类型与目标类型不一致");
    expect(interaction.state.lastRejection).toContain("源类型与目标类型不一致");
  });

  it("maps an array item field with the opened scope", () => {
    const { store, editor } = setup();
    expect(editor.map(["shipping"], "#/properties/addresses")).toBe(true);
    expect(
      editor.map(["shipping", "line1"], "#/properties/addresses/items/properties/street"),
    ).toBe(true);
    expect(store.document.value.keys?.shipping?.keys?.line1).toEqual({
      scope: "#/properties/addresses/items",
      from: "#/properties/street",
    });
    expect(editor.mappedPointer(["shipping", "line1"])).toBe(
      "#/properties/addresses/items/properties/street",
    );
  });

  it("reorders effects", () => {
    const { store, editor } = setup();
    editor.map(["name"], "#/properties/username");
    editor.addEffect(["name"], "upperCase");
    editor.addEffect(["name"], "lowerCase");
    editor.moveEffect(["name"], 1, 0);
    expect(store.document.value.keys?.name?.effect?.map((item) => item.name)).toEqual([
      "lowerCase",
      "upperCase",
    ]);
  });

  it("adds a body-form filter, edits its body, and removes it with its last group", () => {
    const { store, editor } = setup();
    editor.map(["shipping"], "#/properties/addresses");
    editor.addEffect(["shipping"], "filter");
    const street = { scope: "#/properties/addresses/items", from: "#/properties/street" };
    expect(store.document.value.keys?.shipping?.effect).toEqual([
      {
        name: "filter",
        body: {
          name: "and",
          params: [{ name: "and", params: [{ name: "eq", params: [street, ""] }] }],
        },
      },
    ]);
    const body = {
      name: "or" as const,
      params: [{ name: "and" as const, params: [{ name: "neq" as const, params: [street, "x"] }] }],
    };
    editor.setFilterBody(["shipping"], 0, body);
    editor.setEffectParams(["shipping"], 0, ["ignored"]);
    expect(store.document.value.keys?.shipping?.effect).toEqual([{ name: "filter", body }]);
    editor.setFilterBody(["shipping"], 0, undefined);
    expect(store.document.value.keys?.shipping?.effect).toBeUndefined();
  });

  it("converts a deprecated source-and-constant filter", () => {
    const street = { scope: "#/properties/addresses/items", from: "#/properties/street" };
    const { store, editor } = setup({
      kind: "transform",
      version: 1,
      keys: {
        shipping: {
          from: "#/properties/addresses",
          effect: [{ name: "filter", params: [street, "A"] }],
        },
      },
    });
    expect(editor.convertLegacyFilter(["shipping"], 0)).toBe(true);
    expect(store.document.value.keys?.shipping?.effect).toEqual([
      {
        name: "filter",
        body: {
          name: "and",
          params: [{ name: "and", params: [{ name: "eq", params: [street, "A"] }] }],
        },
      },
    ]);
    expect(editor.convertLegacyFilter(["shipping"], 0)).toBe(false);
  });
});

describe("target schema switch", () => {
  it("asks for confirmation and clears mappings that no longer fit", async () => {
    const { store, editor } = setup();
    editor.map(["name"], "#/properties/username");
    editor.map(["shipping"], "#/properties/addresses");
    let current: JSONSchema = targetSchema;
    let asked = 0;
    const flat: JSONSchema = {
      type: "object",
      properties: { name: { type: "string" } },
    };
    const switcher = createTargetSchemaSwitch({
      store,
      sourceSchema: () => sourceSchema,
      targetSchema: () => current,
      options: () => [
        { id: "original", label: "Original", schema: targetSchema },
        { id: "flat", label: "Flat", schema: flat },
      ],
      confirm: () => (change) => {
        asked += 1;
        expect(change.cleared.map((issue) => issue.path)).toEqual(["shipping"]);
        return asked > 1;
      },
      onChange: (schema) => {
        current = schema;
      },
    });
    expect(switcher.selectedId.value).toBe("original");
    expect(switcher.options.value[0]?.id).toBe("source-clone");
    expect(await switcher.switchTo("flat")).toBe(false);
    expect(store.document.value.keys?.shipping).toBeDefined();
    expect(await switcher.switchTo("flat")).toBe(true);
    expect(current).toEqual(flat);
    expect(store.document.value.keys).toEqual({ name: { from: "#/properties/username" } });
  });
});

describe("preview", () => {
  it("runs without a validation hook and surfaces missing values", async () => {
    const { store } = setup({
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/username" } },
    });
    const state = useTransformPreview({
      source: () => ({}),
      document: () => store.document.value,
      sourceSchema: () => sourceSchema,
      targetSchema: () => targetSchema,
    });
    await settle();
    expect(state.value.status).toBe("error");
    expect(state.value.validation).toBe("not-provided");
    expect(state.value.error?.reason).toBe("Missing source value");
    expect(state.value.error?.code).toBe("MISSING_SOURCE_VALUE");
    expect(state.value.error?.field).toBe("#/properties/username");
  });

  it("stops when an async validation hook fails", async () => {
    const { store } = setup();
    const state = useTransformPreview({
      source: () => ({ username: 1 }),
      document: () => store.document.value,
      sourceSchema: () => sourceSchema,
      targetSchema: () => targetSchema,
      validateSource: () => async () => ({ ok: false, issues: ["username must be a string"] }),
    });
    await settle();
    expect(state.value.status).toBe("error");
    expect(state.value.validation).toBe("failed");
    expect(state.value.error?.code).toBe("SOURCE_VALIDATION_FAILED");
    expect(state.value.error?.expected).toBe("username must be a string");
  });
});

describe("target schema switch locale", () => {
  it("labels the source clone in the configured locale", () => {
    const locale = ref("en");
    const switcher = createTargetSchemaSwitch({
      store: createVueTransformStore(),
      sourceSchema: () => sourceSchema,
      targetSchema: () => targetSchema,
      options: () => [],
      onChange: () => {},
      i18n: () => ({ locale: locale.value }),
    });
    expect(switcher.options.value[0]?.label).toBe("Clone of source schema");
    locale.value = "zh-CN";
    expect(switcher.options.value[0]?.label).toBe("源 schema 的副本");
  });
});
