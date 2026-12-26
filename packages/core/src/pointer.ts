import { fail } from "./error.ts";
import { appendItems, appendProperty } from "./path.ts";
import type { SchemaPath } from "./types.ts";

export function unescapePointerToken(token: string): string {
  return token.replaceAll("~1", "/").replaceAll("~0", "~");
}

export function escapePointerToken(token: string): string {
  return token.replaceAll("~", "~0").replaceAll("/", "~1");
}

export function isJsonFormsPointer(value: string): boolean {
  return value === "#" || value.startsWith("#/");
}

export function parseJsonFormsPointer(pointer: string, field: string): SchemaPath {
  if (pointer === "#") return [];
  if (!pointer.startsWith("#/")) {
    fail("Invalid JSON Forms pointer", field, 'a pointer starting with "#"');
  }
  const tokens = pointer.slice(2).split("/");
  const path: SchemaPath = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined || token.length === 0) {
      fail("Invalid JSON Forms pointer", field, "non-empty pointer tokens");
    }
    if (token === "properties") {
      const name = tokens[index + 1];
      if (name === undefined || name.length === 0) {
        fail("Invalid JSON Forms pointer", field, "properties/<field name>");
      }
      path.push({ kind: "property", name: unescapePointerToken(name) });
      index += 1;
      continue;
    }
    if (token === "items") {
      path.push({ kind: "items" });
      continue;
    }
    if (/^\d+$/.test(token)) {
      fail("Pointer must not contain an instance index", field, "properties/<name> or items");
    }
    fail("Invalid JSON Forms pointer", field, "properties/<name> or items");
  }
  return path;
}

export function formatJsonFormsPointer(path: SchemaPath): string {
  if (path.length === 0) return "#";
  let out = "#";
  for (const segment of path) {
    if (segment.kind === "property") {
      out += `/properties/${escapePointerToken(segment.name)}`;
    } else {
      out += "/items";
    }
  }
  return out;
}

export function pointerStartsWith(pointer: string, prefix: string): boolean {
  if (prefix === "#") return pointer === "#" || pointer.startsWith("#/");
  return pointer === prefix || pointer.startsWith(`${prefix}/`);
}

/**
 * Concatenate a scoped `from` onto `scope` by dropping the leading `#/`.
 * Empty `from` reads the scope node itself.
 */
export function concatScopeAndFrom(scope: string, from: string, field: string): string {
  if (!isJsonFormsPointer(scope)) {
    fail("Invalid scope pointer", field, 'a JSON Forms pointer starting with "#"');
  }
  if (from === "") return scope;
  if (from === "#") {
    fail(
      "Scoped from must not be #",
      field,
      'an empty string or a JSON Forms pointer starting with "#/"',
    );
  }
  if (!from.startsWith("#/")) {
    fail("Scoped from must use JSON Forms pointer syntax", field, 'a pointer starting with "#/"');
  }
  const suffix = from.slice(2);
  const joined = scope === "#" ? `#/${suffix}` : `${scope}/${suffix}`;
  if (!pointerStartsWith(joined, scope === "#" ? "#" : scope)) {
    fail("Concatenated from is not under scope", field, `a node under ${scope}`);
  }
  return joined;
}

export function itemsPointerForArray(arrayPointer: string): string {
  return arrayPointer === "#" ? "#/items" : `${arrayPointer}/items`;
}

export function parentPointer(pointer: string): string | undefined {
  if (pointer === "#") return undefined;
  const cut = pointer.lastIndexOf("/");
  if (cut <= 1) return "#";
  return pointer.slice(0, cut);
}

export function propertyPointer(parent: string, name: string): string {
  const token = escapePointerToken(name);
  return parent === "#" ? `#/properties/${token}` : `${parent}/properties/${token}`;
}

export function appendPointerSegment(path: SchemaPath, pointerPath: SchemaPath): SchemaPath {
  return [...path, ...pointerPath];
}

export function pathFromPointer(pointer: string, field: string): SchemaPath {
  return parseJsonFormsPointer(pointer, field);
}

export function childPropertyPath(path: SchemaPath, name: string): SchemaPath {
  return appendProperty(path, name);
}

export function childItemsPath(path: SchemaPath): SchemaPath {
  return appendItems(path);
}
