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
        properties: { street: { type: "string" as const }, zip: { type: "integer" as const } },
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

  it("puts the mapping row above three columns for source JSON, document, and result", () => {
    const wrapper = mount(TransformEditor, {
      props: { sourceSchema, targetSchema, sampleSource: { username: "Ada" } },
    });
    const rows = wrapper.findAll("[data-jst-row]");
    expect(rows.map((row) => row.attributes("data-jst-row"))).toEqual(["mapping", "data"]);

    const panels = rows[0]?.findAll("[data-jst-panel]") ?? [];
    expect(panels.map((panel) => panel.attributes("data-jst-panel"))).toEqual(["source", "target"]);
    expect(rows[0]?.find("[data-jst-column]").exists()).toBe(false);

    const columns = rows[1]?.findAll("[data-jst-column]") ?? [];
    expect(columns.map((column) => column.attributes("data-jst-column"))).toEqual([
      "source",
      "document",
      "result",
    ]);
    expect(columns.map((column) => column.find(".jst-column-head h2").text())).toEqual([
      "Source JSON",
      "Transform document",
      "Transform result",
    ]);
    const sourceJson = columns[0]?.find("[data-jst-source-json]").element as HTMLTextAreaElement;
    expect(JSON.parse(sourceJson.value)).toEqual({ username: "Ada" });
    expect(columns[1]?.find("[data-jst-document]").exists()).toBe(true);
    expect(columns[2]?.find("[data-jst-preview]").exists()).toBe(true);
  });

  it("edits the source JSON, emits valid JSON, and reports invalid JSON in the result", async () => {
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        sampleSource: { username: "Ada" },
        transform: {
          kind: "transform",
          version: 1,
          keys: { name: { from: "#/properties/username" } },
        },
      },
    });
    await flushPromises();
    expect(JSON.parse(wrapper.find("[data-jst-preview-output]").text())).toEqual({ name: "Ada" });

    const input = wrapper.find("[data-jst-source-json]");
    await input.setValue('{ "username": "Grace" }');
    await flushPromises();
    expect(wrapper.emitted("update:sampleSource")?.at(-1)).toEqual([{ username: "Grace" }]);
    expect(JSON.parse(wrapper.find("[data-jst-preview-output]").text())).toEqual({ name: "Grace" });

    const emitted = wrapper.emitted("update:sampleSource")?.length;
    await input.setValue('{ "username": ');
    await flushPromises();
    expect(wrapper.emitted("update:sampleSource")?.length).toBe(emitted);
    expect(wrapper.find("[data-jst-source-json-error]").exists()).toBe(true);
    expect(wrapper.find("[data-jst-preview-source-error]").exists()).toBe(true);
    expect(wrapper.find("[data-jst-preview-output]").exists()).toBe(false);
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

  it("marks root from options whose type differs from the target key", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await wrapper.find("[data-jst-key='name'] [data-jst-from-select] button").trigger("click");
    const options = wrapper.findAll(
      "[data-jst-key='name'] [data-jst-from-select] li[role='option']",
    );
    const marks = Object.fromEntries(
      options.map((item) => [
        item.attributes("data-value"),
        item.find("[data-jst-option-badge]").exists()
          ? item.find("[data-jst-option-badge]").text()
          : null,
      ]),
    );
    expect(marks).toEqual({
      "#/properties/username": null,
      "#/properties/age": "needs conversion",
      "#/properties/profile": "no conversion fits",
      "#/properties/profile/properties/geo": "no conversion fits",
      "#/properties/profile/properties/geo/properties/lat": "needs conversion",
      "#/properties/addresses": "no conversion fits",
    });
    const age = options.find((item) => item.attributes("data-value") === "#/properties/age");
    expect(age?.attributes("data-tone")).toBe("warning");
    expect(age?.find(".jst-selectmenu-option-desc").text()).toBe("integer");
    expect(age?.attributes("title")).toContain("Convert with numberToString");
    const username = options[0];
    expect(username?.attributes("data-tone")).toBeUndefined();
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

  it("lists fields of another type inside an array, marked, and hints a conversion", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await pickOption(wrapper, "[data-jst-key='shipping'] [data-jst-from-select]", "addresses");
    const fromSelect = "[data-jst-key='shipping.line1'] [data-jst-from-select]";
    await wrapper.find(`${fromSelect} button`).trigger("click");
    const marks = Object.fromEntries(
      wrapper
        .findAll(`${fromSelect} li[role='option']`)
        .map((item) => [
          item.find(".jst-selectmenu-option-label").text(),
          item.find("[data-jst-option-badge]").exists()
            ? item.find("[data-jst-option-badge]").text()
            : null,
        ]),
    );
    expect(marks).toEqual({
      "(element)": "no conversion fits",
      street: null,
      zip: "needs conversion",
    });
    await wrapper.find(`${fromSelect} button`).trigger("click");

    await pickOption(wrapper, fromSelect, "zip");
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys.shipping.keys.line1).toEqual(
      { scope: "#/properties/addresses/items", from: "#/properties/zip" },
    );
    expect(wrapper.find("[data-jst-mapping-error]").exists()).toBe(false);
    const hint = wrapper.find("[data-jst-key-item='shipping.line1'] [data-jst-type-hint]");
    expect(hint.text()).toContain("target expects string, source gives integer");
    await hint.find("[data-jst-add-conversion='numberToString']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-jst-key-item='shipping.line1'] [data-jst-type-hint]").exists()).toBe(
      false,
    );
  });

  it("keeps the scope switchable after a from pick and clears the from on a switch", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    await pickOption(wrapper, "[data-jst-key='shipping'] [data-jst-from-select]", "addresses");
    await pickOption(wrapper, "[data-jst-key='shipping.line1'] [data-jst-from-select]", "street");
    const scopeSelect = "[data-jst-key='shipping.line1'] [data-jst-scope-select]";
    await wrapper.find(`${scopeSelect} button`).trigger("click");
    const options = wrapper.findAll(`${scopeSelect} li[role='option']`);
    expect(options.map((item) => item.attributes("data-value"))).toEqual([
      "#/properties/addresses/items",
      "#",
    ]);
    expect(options.some((item) => item.attributes("aria-disabled") === "true")).toBe(false);
    await wrapper.find(`${scopeSelect} button`).trigger("click");

    await pickOption(wrapper, scopeSelect, "(root object)");
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys).toEqual({
      shipping: { from: "#/properties/addresses", keys: {} },
    });
    const row = wrapper.find("[data-jst-key='shipping.line1']");
    expect(row.find("[data-jst-scope-select] button").text()).toContain("(root object)");
    expect(row.find("[data-jst-from-select] button").text()).toContain("Map from…");
    expect(row.find("[data-jst-scope-select] button").attributes("disabled")).toBeUndefined();
    expect(row.attributes("data-jst-mapped-from")).toBeUndefined();
    expect(wrapper.find("[data-jst-key-item='shipping.line1'] [data-jst-issue]").exists()).toBe(
      false,
    );
    expect(wrapper.find("[data-jst-mapping-error]").exists()).toBe(false);

    await pickOption(wrapper, "[data-jst-key='shipping.line1'] [data-jst-from-select]", "username");
    expect(JSON.parse(wrapper.find("[data-jst-document]").text()).keys.shipping.keys.line1).toEqual(
      { scope: "#", from: "#/properties/username" },
    );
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

  it("edits a filter as groups of condition rows and filters the result", async () => {
    const filterSource = {
      type: "object" as const,
      properties: {
        addresses: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              street: { type: "string" as const },
              label: { type: "string" as const, enum: ["home", "work"] },
              zip: { type: "integer" as const },
            },
          },
        },
      },
    };
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema: filterSource,
        targetSchema,
        sampleSource: {
          addresses: [
            { street: "A", label: "home", zip: 1 },
            { street: "B", label: "work", zip: 2 },
            { street: "C", label: "home", zip: 3 },
          ],
        },
      },
    });
    const shipping = "[data-jst-key-item='shipping']";
    await pickOption(wrapper, "[data-jst-key='shipping'] [data-jst-from-select]", "addresses");
    await pickOption(wrapper, "[data-jst-key='shipping.line1'] [data-jst-from-select]", "street");
    await wrapper.find("[data-jst-key='shipping'] [data-jst-effects-toggle]").trigger("click");
    await pickOption(wrapper, `${shipping} [data-jst-add-effect]`, "filter");
    expect(wrapper.findAll(`${shipping} [data-jst-condition]`)).toHaveLength(1);

    await pickOption(
      wrapper,
      `${shipping} [data-jst-condition-left] [data-jst-operand-from]`,
      "label",
    );
    await pickOption(wrapper, `${shipping} [data-jst-condition-value]`, "home");

    await wrapper.find(`${shipping} [data-jst-add-group]`).trigger("click");
    await flushPromises();
    expect(wrapper.findAll(`${shipping} [data-jst-filter-group]`)).toHaveLength(2);
    const lefts = wrapper.findAll(`${shipping} [data-jst-condition-left] [data-jst-operand-from]`);
    await lefts[1]?.find("button").trigger("click");
    await lefts[1]
      ?.findAll("li[role='option']")
      .find((item) => item.text().startsWith("zip"))
      ?.trigger("click");
    await flushPromises();
    const operators = wrapper.findAll(`${shipping} [data-jst-condition-operator]`);
    await operators[1]?.find("button").trigger("click");
    await operators[1]
      ?.findAll("li[role='option']")
      .find((item) => item.text().startsWith("≥"))
      ?.trigger("click");
    await flushPromises();
    await wrapper.findAll(`${shipping} [data-jst-condition-value] input`)[0]?.setValue("2");
    await flushPromises();

    const document = JSON.parse(wrapper.find("[data-jst-document]").text());
    const items = "#/properties/addresses/items";
    expect(document.keys.shipping.effect).toEqual([
      {
        name: "filter",
        body: {
          name: "and",
          params: [
            {
              name: "and",
              params: [
                { name: "eq", params: [{ scope: items, from: "#/properties/label" }, "home"] },
              ],
            },
            {
              name: "and",
              params: [{ name: "gte", params: [{ scope: items, from: "#/properties/zip" }, 2] }],
            },
          ],
        },
      },
    ]);
    await pickOption(wrapper, `${shipping} [data-jst-body-logic]`, "or");
    expect(JSON.parse(wrapper.find("[data-jst-preview-output]").text())).toEqual({
      shipping: [{ line1: "A" }, { line1: "B" }, { line1: "C" }],
    });
    await pickOption(wrapper, `${shipping} [data-jst-body-logic]`, "and");
    expect(JSON.parse(wrapper.find("[data-jst-preview-output]").text())).toEqual({
      shipping: [{ line1: "C" }],
    });

    await wrapper.findAll(`${shipping} [data-jst-remove-condition]`)[1]?.trigger("click");
    await flushPromises();
    expect(wrapper.findAll(`${shipping} [data-jst-filter-group]`)).toHaveLength(1);
    await wrapper.find(`${shipping} [data-jst-remove-condition]`).trigger("click");
    await flushPromises();
    expect(
      JSON.parse(wrapper.find("[data-jst-document]").text()).keys.shipping.effect,
    ).toBeUndefined();
  });

  it("shows a deprecated filter with a note and converts it", async () => {
    const items = "#/properties/addresses/items";
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        transform: {
          kind: "transform",
          version: 1,
          keys: {
            shipping: {
              from: "#/properties/addresses",
              effect: [
                { name: "filter", params: [{ scope: items, from: "#/properties/street" }, "A"] },
              ],
            },
          },
        },
      },
    });
    await wrapper.find("[data-jst-key='shipping'] [data-jst-effects-toggle]").trigger("click");
    const shipping = "[data-jst-key-item='shipping']";
    expect(wrapper.find(`${shipping} [data-jst-legacy-filter]`).text()).toContain("old param list");
    await wrapper.find(`${shipping} [data-jst-convert-filter]`).trigger("click");
    await flushPromises();
    expect(wrapper.find(`${shipping} [data-jst-legacy-filter]`).exists()).toBe(false);
    expect(wrapper.findAll(`${shipping} [data-jst-condition]`)).toHaveLength(1);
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
    expect(wrapper.find("[data-jst-error-code]").text()).toBe("MISSING_SOURCE_VALUE");
    expect(wrapper.find("[data-jst-error-field]").text()).toBe("#/properties/username");
    expect(wrapper.find("[data-jst-error-expected]").text()).toBe("a value for target keys.name");
  });
});

describe("TransformEditor locale", () => {
  it("renders labels, placeholders and the type-mismatch hint in zh-CN", async () => {
    const wrapper = mount(TransformEditor, {
      props: { sourceSchema, targetSchema, locale: "zh-CN" },
    });
    expect(wrapper.find("[data-jst-panel='target'] h2").text()).toBe("目标 key");
    expect(wrapper.find("[data-jst-auto-map]").text()).toBe("自动映射同名字段");
    expect(wrapper.find("[data-jst-key='name'] [data-jst-from-select] button").text()).toContain(
      "映射自…",
    );
    await wrapper.find("[data-jst-key='name'] [data-jst-from-select] button").trigger("click");
    const age = wrapper
      .findAll("[data-jst-key='name'] [data-jst-from-select] li[role='option']")
      .find((item) => item.text().startsWith("age"));
    expect(age?.find("[data-jst-option-badge]").text()).toBe("需要转换");
    await age?.trigger("click");
    await flushPromises();
    const hint = wrapper.find("[data-jst-key-item='name'] [data-jst-type-hint]").text();
    expect(hint).toContain("类型不同。");
    expect(hint).toContain("源类型与目标类型不一致：目标需要 string，源提供 integer");
    expect(hint).toContain("添加一个 effect 转换");
  });

  it("translates the preview error reason and keeps the code", async () => {
    const wrapper = mount(TransformEditor, {
      props: {
        sourceSchema,
        targetSchema,
        locale: "zh-CN",
        sampleSource: {},
        transform: {
          kind: "transform",
          version: 1,
          keys: { name: { from: "#/properties/username" } },
        },
      },
    });
    await flushPromises();
    expect(wrapper.find("[data-jst-error-reason]").text()).toBe("缺少源数据值");
    expect(wrapper.find("[data-jst-error-code]").text()).toBe("MISSING_SOURCE_VALUE");
  });

  it("switches language when the locale prop changes and applies message overrides", async () => {
    const wrapper = mount(TransformEditor, { props: { sourceSchema, targetSchema } });
    expect(wrapper.find("[data-jst-auto-map]").text()).toBe("Auto-map same names");
    await wrapper.setProps({ locale: "zh-CN", messages: { "editor.autoMap": "一键映射" } });
    expect(wrapper.find("[data-jst-auto-map]").text()).toBe("一键映射");
    expect(wrapper.find("[data-jst-panel='source'] h2").text()).toBe("源字段");
  });
});
