import { clonePath, type JSONSchema, type SchemaPath } from "@jse-transform/core";
import { type InjectionKey, inject, provide, reactive } from "vue";
import { useTransformStore, type VueTransformStore } from "./store.ts";

export interface MappingInteractionState {
  draggingSource: SchemaPath | null;
  pickingTarget: SchemaPath | null;
  hoverTarget: SchemaPath | null;
  lastRejection: string | null;
  rejectionCount: number;
}

export interface MappingInteractionSchemas {
  sourceSchema: JSONSchema;
  targetSchema: JSONSchema;
}

export interface MappingInteractionOptions {
  getSchemas?: () => MappingInteractionSchemas;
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

const DEFERRED =
  "Vue drag and pick for the keys document are not in this stage; the executor runs the document.";

export function createMappingInteraction(
  _store: VueTransformStore,
  _options: MappingInteractionOptions = {},
): MappingInteraction {
  const state = reactive<MappingInteractionState>({
    draggingSource: null,
    pickingTarget: null,
    hoverTarget: null,
    lastRejection: null,
    rejectionCount: 0,
  });

  const refuse = (): false => {
    state.lastRejection = DEFERRED;
    state.rejectionCount += 1;
    state.draggingSource = null;
    state.pickingTarget = null;
    state.hoverTarget = null;
    return false;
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
    dropOnTarget() {
      return refuse();
    },
    startPick(target) {
      state.pickingTarget = clonePath(target);
      state.draggingSource = null;
    },
    cancelPick() {
      state.pickingTarget = null;
    },
    pickSource() {
      if (!state.pickingTarget) return false;
      return refuse();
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
