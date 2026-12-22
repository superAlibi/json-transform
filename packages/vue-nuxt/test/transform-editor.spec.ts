import { propertyPath } from "@jse-transform/core";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import TransformEditor from "../src/components/TransformEditor.vue";

const sourceSchema = {
  type: "object" as const,
  properties: {
    username: { type: "string" as const, title: "Username" },
    email: { type: "string" as const },
  },
};

const targetSchema = {
  type: "object" as const,
  properties: {
    name: { type: "string" as const, title: "Full name" },
    contactEmail: { type: "string" as const },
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
});
