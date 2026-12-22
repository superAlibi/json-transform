import { clonePath, pathsEqual } from "./path.ts";
import {
  type Mapping,
  type MappingKind,
  TRANSFORM_DOCUMENT_VERSION,
  type TransformDocument,
} from "./types.ts";

let mappingSeq = 0;

export function createMappingId(): string {
  mappingSeq += 1;
  return `map_${mappingSeq}`;
}

export function createEmptyTransformDocument(): TransformDocument {
  return { version: TRANSFORM_DOCUMENT_VERSION, mappings: [] };
}

export function cloneTransformDocument(document: TransformDocument): TransformDocument {
  return {
    version: TRANSFORM_DOCUMENT_VERSION,
    mappings: document.mappings.map((mapping) => ({
      id: mapping.id,
      source: clonePath(mapping.source),
      target: clonePath(mapping.target),
      kind: mapping.kind,
    })),
  };
}

export function createMapping(input: {
  id?: string;
  source: Mapping["source"];
  target: Mapping["target"];
  kind?: MappingKind;
}): Mapping {
  return {
    id: input.id ?? createMappingId(),
    source: clonePath(input.source),
    target: clonePath(input.target),
    kind: input.kind ?? "copy",
  };
}

/**
 * Insert or replace the inbound mapping for `mapping.target`.
 * Fan-out is allowed: the same source may already map to other targets.
 */
export function upsertMapping(document: TransformDocument, mapping: Mapping): TransformDocument {
  const next = cloneTransformDocument(document);
  next.mappings = next.mappings.filter((existing) => !pathsEqual(existing.target, mapping.target));
  next.mappings.push(createMapping(mapping));
  return next;
}

export function removeMappingById(document: TransformDocument, id: string): TransformDocument {
  const next = cloneTransformDocument(document);
  next.mappings = next.mappings.filter((mapping) => mapping.id !== id);
  return next;
}

export function removeMappingByTarget(
  document: TransformDocument,
  target: Mapping["target"],
): TransformDocument {
  const next = cloneTransformDocument(document);
  next.mappings = next.mappings.filter((mapping) => !pathsEqual(mapping.target, target));
  return next;
}

export function findMappingByTarget(
  document: TransformDocument,
  target: Mapping["target"],
): Mapping | undefined {
  return document.mappings.find((mapping) => pathsEqual(mapping.target, target));
}

export function findMappingsBySource(
  document: TransformDocument,
  source: Mapping["source"],
): Mapping[] {
  return document.mappings.filter((mapping) => pathsEqual(mapping.source, source));
}
