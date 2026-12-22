import {
  createEmptyTransformDocument,
  createTransformStore,
  type Mapping,
  type SchemaPath,
  type TransformDocument,
  type TransformStore,
} from "@jse-transform/core";
import { type InjectionKey, inject, provide, type ShallowRef, shallowRef } from "vue";

export interface VueTransformStore extends TransformStore {
  readonly document: ShallowRef<TransformDocument>;
}

export const TransformStoreKey: InjectionKey<VueTransformStore> = Symbol("jse-transform-store");

export function createVueTransformStore(
  initial: TransformDocument = createEmptyTransformDocument(),
): VueTransformStore {
  const inner = createTransformStore(initial);
  const document = shallowRef(inner.getSnapshot());
  inner.subscribe((next) => {
    document.value = next;
  });

  return {
    document,
    getSnapshot: () => inner.getSnapshot(),
    subscribe: (listener) => inner.subscribe(listener),
    replaceDocument: (next) => inner.replaceDocument(next),
    addMapping: (input) => inner.addMapping(input),
    removeMapping: (id) => inner.removeMapping(id),
    clearTarget: (target) => inner.clearTarget(target),
    getMappingForTarget: (target: SchemaPath): Mapping | undefined =>
      inner.getMappingForTarget(target),
  };
}

export function provideTransformStore(store: VueTransformStore): VueTransformStore {
  provide(TransformStoreKey, store);
  return store;
}

export function useTransformStore(): VueTransformStore {
  const store = inject(TransformStoreKey);
  if (!store) {
    throw new Error("useTransformStore() requires provideTransformStore() in an ancestor.");
  }
  return store;
}

export function useOptionalTransformStore(): VueTransformStore | undefined {
  return inject(TransformStoreKey, undefined);
}
