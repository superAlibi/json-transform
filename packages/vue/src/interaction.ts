import { type KeyPath, keyPathId, type LocalizedMessage } from "@jse-transform/core";
import { computed, type InjectionKey, inject, provide, reactive } from "vue";
import type { TransformEditor } from "./editor.ts";

export interface MappingInteractionState {
  /** Absolute source pointer being dragged. */
  draggingSource: string | null;
  /** Target key waiting for a source pick. */
  pickingTarget: KeyPath | null;
  hoverTarget: string | null;
  /** The last refused drop or pick, in the editor's current locale. */
  readonly lastRejection: string | null;
  lastRejectionMessage: LocalizedMessage | null;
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
  const rejection = reactive<{ message: LocalizedMessage | null }>({ message: null });
  const state = reactive({
    draggingSource: null,
    pickingTarget: null,
    hoverTarget: null,
    lastRejection: computed(() => (rejection.message ? editor.t(rejection.message) : null)),
    lastRejectionMessage: computed({
      get: () => rejection.message,
      set: (value: LocalizedMessage | null) => {
        rejection.message = value;
      },
    }),
    rejectionCount: 0,
  }) as MappingInteractionState;

  const apply = (keyPath: KeyPath, pointer: string): boolean => {
    const ok = editor.map(keyPath, pointer);
    state.lastRejectionMessage = ok ? null : editor.lastRejectionMessage.value;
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
