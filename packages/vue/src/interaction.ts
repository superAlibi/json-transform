import { clonePath, type SchemaPath } from "@jse-transform/core";
import { type InjectionKey, inject, provide, reactive } from "vue";
import { useTransformStore, type VueTransformStore } from "./store.ts";

export interface MappingInteractionState {
  draggingSource: SchemaPath | null;
  pickingTarget: SchemaPath | null;
  hoverTarget: SchemaPath | null;
}

export interface MappingInteraction {
  state: MappingInteractionState;
  startDrag(source: SchemaPath): void;
  endDrag(): void;
  hover(target: SchemaPath | null): void;
  dropOnTarget(target: SchemaPath, source?: SchemaPath | null): boolean;
  startPick(target: SchemaPath): void;
  cancelPick(): void;
  pickSource(source: SchemaPath): boolean;
}

export const MappingInteractionKey: InjectionKey<MappingInteraction> = Symbol(
  "jse-transform-interaction",
);

export function createMappingInteraction(store: VueTransformStore): MappingInteraction {
  const state = reactive<MappingInteractionState>({
    draggingSource: null,
    pickingTarget: null,
    hoverTarget: null,
  });

  const map = (source: SchemaPath, target: SchemaPath): boolean => {
    store.addMapping({ source: clonePath(source), target: clonePath(target), kind: "copy" });
    state.draggingSource = null;
    state.pickingTarget = null;
    state.hoverTarget = null;
    return true;
  };

  return {
    state,
    startDrag(source) {
      state.draggingSource = clonePath(source);
      state.pickingTarget = null;
    },
    endDrag() {
      state.draggingSource = null;
      state.hoverTarget = null;
    },
    hover(target) {
      state.hoverTarget = target ? clonePath(target) : null;
    },
    dropOnTarget(target, source) {
      const from = source ?? state.draggingSource;
      if (!from) return false;
      return map(from, target);
    },
    startPick(target) {
      state.pickingTarget = clonePath(target);
      state.draggingSource = null;
    },
    cancelPick() {
      state.pickingTarget = null;
    },
    pickSource(source) {
      if (!state.pickingTarget) return false;
      return map(source, state.pickingTarget);
    },
  };
}

export function provideMappingInteraction(interaction: MappingInteraction): MappingInteraction {
  provide(MappingInteractionKey, interaction);
  return interaction;
}

export function useMappingInteraction(): MappingInteraction {
  const interaction = inject(MappingInteractionKey);
  if (!interaction) {
    throw new Error("useMappingInteraction() requires provideMappingInteraction() in an ancestor.");
  }
  return interaction;
}

export function useProvidedMappingInteraction(): MappingInteraction {
  const existing = inject(MappingInteractionKey, undefined);
  if (existing) return existing;
  return createMappingInteraction(useTransformStore());
}
