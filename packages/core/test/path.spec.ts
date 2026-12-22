import { describe, expect, it } from "vitest";
import {
  appendItems,
  appendProperty,
  formatPath,
  pathKey,
  pathsEqual,
  propertyPath,
} from "../src/path.ts";

describe("schema paths", () => {
  it("formats property and array item paths", () => {
    expect(formatPath(propertyPath("username"))).toBe("username");
    expect(formatPath(propertyPath("user", "name"))).toBe("user.name");
    const itemField = appendProperty(appendItems(propertyPath("addresses")), "street");
    expect(formatPath(itemField)).toBe("addresses[].street");
  });

  it("compares structured paths and keys names with dots safely", () => {
    const dotted = propertyPath("a.b");
    const nested = propertyPath("a", "b");
    expect(pathsEqual(dotted, nested)).toBe(false);
    expect(pathKey(dotted)).not.toBe(pathKey(nested));
  });
});
