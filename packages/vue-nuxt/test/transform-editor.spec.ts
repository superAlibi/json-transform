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
  it("renders source and target trees", async () => {
    const wrapper = mount(TransformEditor, {
      props: { sourceSchema, targetSchema },
    });

    expect(wrapper.find("[data-jst-tree='source']").text()).toContain("username");
    expect(wrapper.find("[data-jst-tree='target']").text()).toContain("name");
    expect(wrapper.find("[data-jst-mapping-list]").exists()).toBe(true);
    expect(wrapper.find("[data-jst-schema-editor]").exists()).toBe(false);
    expect(wrapper.find("[data-jst-theme='nuxt-ui']").exists()).toBe(true);
  });
});
