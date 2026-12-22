import {
  clonePath,
  createMapping,
  formatPath,
  type JSONSchema,
  type SchemaPath,
  SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH,
  schemaNodeType,
  validateMapping,
  validatePath,
} from "@jse-transform/core";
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

function typeMismatchMessage(
  sourceSchema: JSONSchema,
  targetSchema: JSONSchema,
  source: SchemaPath,
  target: SchemaPath,
): string {
  const sourceResolved = validatePath(sourceSchema, source).schema;
  const targetResolved = validatePath(targetSchema, target).schema;
  const sourceType = (sourceResolved ? schemaNodeType(sourceResolved) : undefined) ?? "unknown";
  const targetType = (targetResolved ? schemaNodeType(targetResolved) : undefined) ?? "unknown";
  return `Types do not match: ${formatPath(source)} is ${sourceType}, ${formatPath(target)} is ${targetType}`;
}

export function createMappingInteraction(
  store: VueTransformStore,
  options: MappingInteractionOptions = {},
): MappingInteraction {
  const state = reactive<MappingInteractionState>({
    draggingSource: null,
    pickingTarget: null,
    hoverTarget: null,
    lastRejection: null,
    rejectionCount: 0,
  });

  const rejectTypeMismatch = (message: string): false => {
    state.lastRejection = message;
    state.rejectionCount += 1;
    state.draggingSource = null;
    state.pickingTarget = null;
    state.hoverTarget = null;
    return false;
  };

  const map = (source: SchemaPath, target: SchemaPath): boolean => {
    const schemas = options.getSchemas?.();
    if (schemas) {
      const mapping = createMapping({ source, target, kind: "copy" });
      const result = validateMapping(schemas.sourceSchema, schemas.targetSchema, mapping);
      if (result.issues.includes(SOURCE_AND_TARGET_TYPES_DO_NOT_MATCH)) {
        return rejectTypeMismatch(
          typeMismatchMessage(schemas.sourceSchema, schemas.targetSchema, source, target),
        );
      }
    }

    store.addMapping({ source: clonePath(source), target: clonePath(target), kind: "copy" });
    state.draggingSource = null;
    state.pickingTarget = null;
    state.hoverTarget = null;
    state.lastRejection = null;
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
