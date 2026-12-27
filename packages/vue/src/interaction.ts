import { type KeyPath, keyPathId } from "@jse-transform/core";
import { type InjectionKey, inject, provide, reactive } from "vue";
import type { TransformEditor } from "./editor.ts";

export interface MappingInteractionState {
  /** Absolute source pointer being dragged. */
  draggingSource: string | null;
  /** Target key waiting for a source pick. */
  pickingTarget: KeyPath | null;
  hoverTarget: string | null;
  lastRejection: string | null;
  rejectionCount: number;
}

export interface MappingInteraction {
  state: MappingInteractionState;
  startDrag(pointer: string): void;
  endDrag(): void;
  hover(keyPath: KeyPath | null): void;
  /** Whether dropping the dragged (or given) source onto the key would be accepted. */
  canDrop(keyPath: KeyPath, pointer?: string | null): boolean;
  dropOnTarget(keyPath: KeyPath, pointer?: string | null): boolean;
  startPick(keyPath: KeyPath): void;
  cancelPick(): void;
  pickSource(pointer: string): boolean;
}

export const MappingInteractionKey: InjectionKey<MappingInteraction> = Symbol(
  "jse-transform-interaction",
);

export const DRAG_MIME = "application/x-jse-transform-pointer";

export function createMappingInteraction(editor: TransformEditor): MappingInteraction {
  const state = reactive<MappingInteractionState>({
    draggingSource: null,
    pickingTarget: null,
    hoverTarget: null,
    lastRejection: null,
    rejectionCount: 0,
  });

  const apply = (keyPath: KeyPath, pointer: string): boolean => {
    const ok = editor.map(keyPath, pointer);
    state.lastRejection = ok ? null : editor.lastRejection.value;
    if (!ok) state.rejectionCount += 1;
    return ok;
  };

  return {
    state,
    startDrag(pointer) {
      state.draggingSource = pointer;
      state.pickingTarget = null;
    },
    endDrag() {
      state.draggingSource = null;
      state.hoverTarget = null;
    },
    hover(keyPath) {
      state.hoverTarget = keyPath ? keyPathId(keyPath) : null;
    },
    canDrop(keyPath, pointer) {
      const source = pointer ?? state.draggingSource;
      return source ? editor.plan(keyPath, source).ok : false;
    },
    dropOnTarget(keyPath, pointer) {
      const source = pointer ?? state.draggingSource;
      state.draggingSource = null;
      state.hoverTarget = null;
      if (!source) return false;
      return apply(keyPath, source);
    },
    startPick(keyPath) {
      state.pickingTarget = [...keyPath];
      state.draggingSource = null;
    },
    cancelPick() {
      state.pickingTarget = null;
    },
    pickSource(pointer) {
      const target = state.pickingTarget;
      if (!target) return false;
      const ok = apply(target, pointer);
      if (ok) state.pickingTarget = null;
      return ok;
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
