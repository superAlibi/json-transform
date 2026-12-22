import type { SchemaPath, SchemaPathSegment } from "./types.ts";

export function propertySegment(name: string): SchemaPathSegment {
  return { kind: "property", name };
}

export function itemsSegment(): SchemaPathSegment {
  return { kind: "items" };
}

export function propertyPath(...names: string[]): SchemaPath {
  return names.map((name) => propertySegment(name));
}

/** Stable key for maps and DOM ids. Uses JSON so property names may contain dots or NULs. */
export function pathKey(path: SchemaPath): string {
  return JSON.stringify(path);
}

export function pathsEqual(a: SchemaPath, b: SchemaPath): boolean {
  if (a.length !== b.length) return false;
  return a.every((segment, index) => {
    const other = b[index];
    if (!other || segment.kind !== other.kind) return false;
    if (segment.kind === "property" && other.kind === "property") {
      return segment.name === other.name;
    }
    return true;
  });
}

export function clonePath(path: SchemaPath): SchemaPath {
  return path.map((segment) =>
    segment.kind === "property" ? { kind: "property", name: segment.name } : { kind: "items" },
  );
}

export function formatPath(path: SchemaPath): string {
  if (path.length === 0) return "(root)";
  let out = "";
  for (const segment of path) {
    if (segment.kind === "property") {
      out += out.length === 0 ? segment.name : `.${segment.name}`;
    } else {
      out += "[]";
    }
  }
  return out;
}

export function appendProperty(path: SchemaPath, name: string): SchemaPath {
  return [...clonePath(path), propertySegment(name)];
}

export function appendItems(path: SchemaPath): SchemaPath {
  return [...clonePath(path), itemsSegment()];
}

export function countItemsSegments(path: SchemaPath): number {
  return path.filter((segment) => segment.kind === "items").length;
}

export function isPropertySegment(
  segment: SchemaPathSegment,
): segment is { kind: "property"; name: string } {
  return segment.kind === "property";
}
