import { propertyPath } from "@jse-transform/core";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import TransformEditor from "../src/components/TransformEditor.vue";

const sourceSchema = {
  type: "object" as const,
  properties: {
    username: { type: "string" as const, title: "Username" },
    email: { type: "string" as const },
    age: { type: "integer" as const, title: "Age" },
  },
};

const targetSchema = {
  type: "object" as const,
  properties: {
    name: { type: "string" as const, title: "Full name" },
    contactEmail: { type: "string" as const },
    years: { type: "integer" as const, title: "Years" },
  },
};

describe("TransformEditor", () => {
  it("renders source and target trees and maps by picking a source field", async () => {
    const wrapper = mount(TransformEditor, {
      props: { sourceSchema, targetSchema },
    });

    expect(wrapper.find("[data-jst-tree='source']").text()).toContain("username");
    expect(wrapper.find("[data-jst-tree='target']").text()).toContain("name");
    expect(wrapper.find("[data-jst-mapping-list]").exists()).toBe(true);
    expect(wrapper.find("[data-jst-schema-editor]").exists()).toBe(false);
    expect(wrapper.find("[data-jst-theme='nuxt-ui']").exists()).toBe(true);
    expect(wrapper.find("[data-jst-role='nuxtui-select']").exists()).toBe(true);

    const pick = wrapper.find("[data-jst-pick='name']");
    await pick.setValue(JSON.stringify(propertyPath("username")));

    expect(wrapper.find("[data-jst-path='name']").attributes("data-jst-mapped-from")).toBe(
      "username",
    );
    expect(wrapper.find("[data-jst-mapping-list]").text()).toContain("username");
    expect(wrapper.find("[data-jst-mapping-list]").text()).toContain("name");
  });

  it("refuses a pick or drop when the source and target types do not match", async () => {
    const wrapper = mount(TransformEditor, {
      props: { sourceSchema, targetSchema },
    });

    const pick = wrapper.find("[data-jst-pick='name']");
    await pick.setValue(JSON.stringify(propertyPath("age")));

    expect(
      wrapper.find("[data-jst-path='name']").attributes("data-jst-mapped-from"),
    ).toBeUndefined();
    expect(wrapper.find("[data-jst-mapping-error]").text()).toContain("Types do not match");
    expect(wrapper.find("[data-jst-mapping-list]").text()).not.toContain("age");

    const sourceAge = wrapper.find("[data-jst-side='source'][data-jst-path='age']");
    const targetName = wrapper.find("[data-jst-side='target'][data-jst-path='name']");
    await sourceAge.trigger("dragstart");
    await targetName.trigger("drop");

    expect(
      wrapper.find("[data-jst-path='name']").attributes("data-jst-mapped-from"),
    ).toBeUndefined();
    expect(wrapper.find("[data-jst-mapping-error]").text()).toContain("Types do not match");
  });
});
