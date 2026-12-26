import { cloneTransformDocument, createEmptyTransformDocument } from "./document.ts";
import type { TransformDocument } from "./types.ts";

export type TransformStoreListener = (document: TransformDocument) => void;

export interface TransformStore {
  getSnapshot(): TransformDocument;
  subscribe(listener: TransformStoreListener): () => void;
  replaceDocument(document: TransformDocument): void;
}

export function createTransformStore(
  initial: TransformDocument = createEmptyTransformDocument(),
): TransformStore {
  let snapshot = cloneTransformDocument(initial);
  const listeners = new Set<TransformStoreListener>();

  const emit = () => {
    for (const listener of listeners) listener(snapshot);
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
      snapshot = cloneTransformDocument(document);
      emit();
    },
  };
}
