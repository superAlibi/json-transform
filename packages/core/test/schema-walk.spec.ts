import { describe, expect, it } from "vitest";
import { appendItems, appendProperty, propertyPath } from "../src/path.ts";
import { buildSchemaTree, listMappablePaths, validatePath } from "../src/schemaWalk.ts";
import type { JSONSchema } from "../src/types.ts";

const schema: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string", title: "Username" },
    addresses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          street: { type: "string" },
          city: { type: "string" },
        },
      },
    },
  },
};

describe("path validation", () => {
  it("resolves object properties and array item fields", () => {
    expect(validatePath(schema, propertyPath("username")).ok).toBe(true);
    const street = appendProperty(appendItems(propertyPath("addresses")), "street");
    const result = validatePath(schema, street);
    expect(result.ok).toBe(true);
    expect(result.schema).toEqual({ type: "string" });
  });

  it("rejects a UI-style path that omits the items segment", () => {
    expect(validatePath(schema, propertyPath("addresses", "street")).ok).toBe(false);
  });

  it("lists mappable object and array-item fields", () => {
    const paths = listMappablePaths(schema).map((path) => JSON.stringify(path));
    expect(paths).toContain(JSON.stringify(propertyPath("username")));
    expect(paths).toContain(
      JSON.stringify(appendProperty(appendItems(propertyPath("addresses")), "street")),
    );
    const tree = buildSchemaTree(schema);
    expect(tree.map((node) => node.name)).toEqual(["username", "addresses"]);
    expect(tree[1]?.children.map((node) => node.name)).toEqual(["street", "city"]);
  });
});
