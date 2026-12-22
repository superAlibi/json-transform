import {
  cloneTransformDocument,
  createEmptyTransformDocument,
  createMapping,
  findMappingByTarget,
  removeMappingById,
  removeMappingByTarget,
  upsertMapping,
} from "./document.ts";
import type { Mapping, SchemaPath, TransformDocument } from "./types.ts";

export type TransformStoreListener = (document: TransformDocument) => void;

export interface TransformStore {
  getSnapshot(): TransformDocument;
  subscribe(listener: TransformStoreListener): () => void;
  replaceDocument(document: TransformDocument): void;
  addMapping(input: {
    id?: string;
    source: SchemaPath;
    target: SchemaPath;
    kind?: Mapping["kind"];
  }): void;
  removeMapping(id: string): void;
  clearTarget(target: SchemaPath): void;
  getMappingForTarget(target: SchemaPath): Mapping | undefined;
}

export function createTransformStore(
  initial: TransformDocument = createEmptyTransformDocument(),
): TransformStore {
  let snapshot = cloneTransformDocument(initial);
  const listeners = new Set<TransformStoreListener>();

  const emit = () => {
    for (const listener of listeners) listener(snapshot);
  };

  const commit = (next: TransformDocument) => {
    snapshot = cloneTransformDocument(next);
    emit();
  };

  return {
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    replaceDocument(document) {
      commit(document);
    },
    addMapping(input) {
      commit(upsertMapping(snapshot, createMapping(input)));
    },
    removeMapping(id) {
      commit(removeMappingById(snapshot, id));
    },
    clearTarget(target) {
      commit(removeMappingByTarget(snapshot, target));
    },
    getMappingForTarget(target) {
      return findMappingByTarget(snapshot, target);
    },
  };
}
