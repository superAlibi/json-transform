import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import TransformEditor from "../src/components/TransformEditor.vue";

const sourceSchema = {
  type: "object" as const,
  properties: {
    username: { type: "string" as const, title: "Username" },
    age: { type: "integer" as const, title: "Age" },
    profile: {
      type: "object" as const,
      properties: {
        geo: {
          type: "object" as const,
          properties: { lat: { type: "number" as const } },
        },
      },
    },
    addresses: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: { street: { type: "string" as const } },
      },
    },
  },
};

const targetSchema = {
  type: "object" as const,
  properties: {
    name: { type: "string" as const, title: "Full name" },
    shipping: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: { line1: { type: "string" as const } },
      },
    },
  },
};

const flatSchema = {
  type: "object" as const,
  properties: { name: { type: "string" as const } },
};

async function pickOption(wrapper: ReturnType<typeof mount>, selector: string, label: string) {
  await wrapper.find(`${selector} button`).trigger("click");
  const option = wrapper
    .findAll(`${selector} li[role='option']`)
    .find((item) => item.text().startsWith(label));
  if (!option) throw new Error(`No option ${label} in ${selector}`);
  await option.trigger("click");
  await flushPromises();
}

describe("TransformEditor", () => {
  it("renders the source tree and target keys that follow the target schema", () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    expect(wrapper.find("[data-jst-tree='source']").text()).toContain("username");
    expect(wrapper.find("[data-jst-key='name']").exists()).toBe(true);
    expect(wrapper.find("[data-jst-key='shipping.line1']").exists()).toBe(true);
    expect(wrapper.find("[data-jst-schema-editor]").exists()).toBe(false);
    expect(wrapper.find("[data-jst-theme='nuxt-ui']").exists()).toBe(true);
  });

  it("lays out original structure, transform document, and transform result as three columns", () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    const columns = wrapper.findAll("[data-jst-column]");
    expect(columns.map((column) => column.attributes("data-jst-column"))).toEqual([
      "structure",
      "document",
      "result",
    ]);
    expect(columns.map((column) => column.find(".jst-column-head h2").text())).toEqual([
      "Original structure",
      "Transform document",
      "Transform result",
    ]);
    expect(columns[0]?.find("[data-jst-panel='source']").exists()).toBe(true);
    expect(columns[0]?.find("[data-jst-panel='target']").exists()).toBe(true);
    expect(columns[1]?.find("[data-jst-document]").exists()).toBe(true);
    expect(columns[2]?.find("[data-jst-preview]").exists()).toBe(true);
  });

  it("defaults the target schema to a clone of the source schema", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema } });
    await flushPromises();
    expect(wrapper.emitted("update:targetSchema")?.[0]?.[0]).toEqual(sourceSchema);
    expect(wrapper.find("[data-jst-key='username']").exists()).toBe(true);
  });

  it("offers every root object path without a type filter and writes the picked mapping", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await wrapper.find("[data-jst-key='name'] [data-jst-from-select] button").trigger("click");
    const labels = wrapper
      .findAll("[data-jst-key='name'] [data-jst-from-select] li[role='option']")
      .map((item) => item.attributes("data-value"));
    expect(labels).toEqual([
      "#/properties/username",
      "#/properties/age",
      "#/properties/profile",
      "#/properties/profile/properties/geo",
      "#/properties/profile/properties/geo/properties/lat",
      "#/properties/addresses",
    ]);
    await wrapper
      .find("[data-jst-key='name'] [data-jst-from-select] li[role='option']")
      .trigger("click");
    await flushPromises();
    const emitted = wrapper.emitted("update:transform") ?? [];
    expect(emitted[emitted.length - 1]?.[0]).toEqual({
      kind: "transform",
      version: 1,
      keys: { name: { from: "#/properties/username" } },
    });
    expect(wrapper.find("[data-jst-key='name']").attributes("data-jst-mapped-from")).toBe(
      "username",
    );
  });

  it("maps a deep root field whose type differs from the target key", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await pickOption(wrapper, "[data-jst-key='name'] [data-jst-from-select]", "profile.geo.lat");
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys).toEqual({
      name: { from: "#/properties/profile/properties/geo/properties/lat" },
    });
    expect(wrapper.find("[data-jst-mapping-error]").exists()).toBe(false);
    expect(wrapper.find("[data-jst-key-item='name'] [data-jst-type-hint]").text()).toContain(
      "target expects string, source gives number",
    );
  });

  it("hints an effect conversion for a root type mismatch and clears it once added", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await pickOption(wrapper, "[data-jst-key='name'] [data-jst-from-select]", "age");
    const hint = wrapper.find("[data-jst-key-item='name'] [data-jst-type-hint]");
    expect(hint.text()).toContain("Add an effect conversion");
    expect(
      hint
        .findAll("[data-jst-add-conversion]")
        .map((button) => button.attributes("data-jst-add-conversion")),
    ).toEqual(["numberToString"]);
    await hint.find("[data-jst-add-conversion='numberToString']").trigger("click");
    await flushPromises();
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys.name).toEqual({
      from: "#/properties/age",
      effect: [{ name: "numberToString", params: [] }],
    });
    expect(wrapper.find("[data-jst-key-item='name'] [data-jst-type-hint]").exists()).toBe(false);
  });

  it("picks scope and from inside an array", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await pickOption(wrapper, "[data-jst-key='shipping'] [data-jst-from-select]", "addresses");
    await pickOption(wrapper, "[data-jst-key='shipping.line1'] [data-jst-from-select]", "street");
    const document = JSON.parse(wrapper.find("[data-jst-document]").text());
    expect(document.keys.shipping.keys.line1).toEqual({
      scope: "#/properties/addresses/items",
      from: "#/properties/street",
    });
  });

  it("confirms before switching the target schema and clears mappings that no longer fit", async () => {
    const asked: string[][] = [];
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        targetSchemaOptions: [
          { id: "shipping", label: "Shipping", schema: targetSchema },
          { id: "flat", label: "Flat", schema: flatSchema },
        ],
        transform: {
          kind: "transform",
          version: 1,
          keys: {
            name: { from: "#/properties/username" },
            shipping: { from: "#/properties/addresses" },
          },
        },
        confirmTargetSchemaChange: async (change) => {
          asked.push(change.cleared.map((issue) => issue.path));
          return true;
        },
      },
    });
    await pickOption(wrapper, "[data-jst-target-schema-select]", "Flat");
    expect(asked).toEqual([["shipping"]]);
    expect(wrapper.emitted("update:targetSchema")?.at(-1)?.[0]).toEqual(flatSchema);
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys).toEqual({
      name: { from: "#/properties/username" },
    });
  });

  it("shows the built-in confirmation dialog and keeps the schema on cancel", async () => {
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        targetSchemaOptions: [
          { id: "shipping", label: "Shipping", schema: targetSchema },
          { id: "flat", label: "Flat", schema: flatSchema },
        ],
      },
    });
    await pickOption(wrapper, "[data-jst-target-schema-select]", "Flat");
    expect(wrapper.find("[data-jst-confirm-switch]").exists()).toBe(true);
    await wrapper.find("[data-jst-confirm-cancel]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-jst-confirm-switch]").exists()).toBe(false);
    expect(wrapper.find("[data-jst-key='shipping']").exists()).toBe(true);
  });

  it("surfaces executor errors in the preview", async () => {
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        sampleSource: {},
        transform: {
          kind: "transform",
          version: 1,
          keys: { name: { from: "#/properties/username" } },
        },
      },
    });
    await flushPromises();
    expect(wrapper.find("[data-jst-error-reason]").text()).toBe("Missing source value");
    expect(wrapper.find("[data-jst-error-field]").text()).toBe("#/properties/username");
    expect(wrapper.find("[data-jst-error-expected]").text()).toBe("a value for target keys.name");
  });
});
