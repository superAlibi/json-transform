import {
  autoMapSameNames,
  buildSourceFieldTree,
  buildTargetKeyTree,
  compatibleFieldOptions,
  createEffectItem,
  type EffectItem,
  type EffectName,
  type EffectParam,
  fitTransformDocument,
  type JSONSchema,
  type KeyContext,
  type KeyPath,
  keyContext,
  type MappingIssue,
  moveItem,
  nodeAt,
  type PlanResult,
  planSourceMapping,
  rootFieldOptions,
  type SourceFieldNode,
  type SourceFieldOption,
  setArrayMode,
  sourcePointerOf,
  sourceSchemaAt,
  switchScope,
  type TargetKeyNode,
  type TransformDocument,
  type TransformNode,
  type TypeMismatchHint,
  typeMismatchHint,
  updateEffect,
  writeNodeAt,
} from "@jse-transform/core";
import {
  type ComputedRef,
  computed,
  type InjectionKey,
  inject,
  provide,
  type Ref,
  ref,
  type ShallowRef,
} from "vue";
import type { VueTransformStore } from "./store.ts";

export const TransformEditorKey: InjectionKey<TransformEditor> = Symbol("jse-transform-editor");

export function provideTransformEditor(editor: TransformEditor): TransformEditor {
  provide(TransformEditorKey, editor);
  return editor;
}

export function useTransformEditor(): TransformEditor {
  const editor = inject(TransformEditorKey);
  if (!editor) {
    throw new Error("useTransformEditor() requires provideTransformEditor() in an ancestor.");
  }
  return editor;
}

export interface TransformEditorOptions {
  store: VueTransformStore;
  sourceSchema: () => JSONSchema;
  targetSchema: () => JSONSchema;
}

export interface TransformEditor {
  document: ShallowRef<TransformDocument>;
  sourceTree: ComputedRef<SourceFieldNode[]>;
  targetTree: ComputedRef<TargetKeyNode[]>;
  /** Mappings that do not fit the current schemas, keyed by key path label. */
  issues: ComputedRef<Map<string, MappingIssue>>;
  lastRejection: Ref<string | null>;
  sourceSchema(): JSONSchema;
  targetSchema(): JSONSchema;
  node(keyPath: KeyPath): TransformNode | undefined;
  context(keyPath: KeyPath, interior?: boolean): KeyContext;
  /** Absolute source pointer the key reads, if mapped. */
  mappedPointer(keyPath: KeyPath): string | undefined;
  fieldOptions(keyPath: KeyPath, scope?: string): SourceFieldOption[];
  /** Type mismatch of a mapped key outside an iteration, with the conversions that would fix it. */
  typeMismatch(keyPath: KeyPath): TypeMismatchHint | undefined;
  plan(keyPath: KeyPath, pointer: string, preferredScope?: string): PlanResult;
  map(keyPath: KeyPath, pointer: string, preferredScope?: string): boolean;
  clear(keyPath: KeyPath): void;
  /** Move a key inside an iteration to another scope, dropping its `from`. */
  switchScope(keyPath: KeyPath, scope: string): void;
  setArrayMode(keyPath: KeyPath, mode: "copy" | "keys"): void;
  addEffect(keyPath: KeyPath, name: EffectName): void;
  removeEffect(keyPath: KeyPath, index: number): void;
  moveEffect(keyPath: KeyPath, from: number, to: number): void;
  setEffectParams(keyPath: KeyPath, index: number, params: EffectParam[]): void;
  declareKeys(): void;
  resetToCopy(): void;
  autoMap(): void;
  clearStale(): void;
  dismissRejection(): void;
}

export function createTransformEditor(options: TransformEditorOptions): TransformEditor {
  const { store } = options;
  const document = store.document;
  const lastRejection = ref<string | null>(null);

  const sourceTree = computed(() => buildSourceFieldTree(options.sourceSchema()));
  const targetTree = computed(() => buildTargetKeyTree(options.targetSchema()));
  const fit = computed(() =>
    fitTransformDocument(options.sourceSchema(), options.targetSchema(), document.value),
  );
  const issues = computed(() => new Map(fit.value.cleared.map((issue) => [issue.path, issue])));

  const commit = (next: TransformDocument) => store.replaceDocument(next);
  const context = (keyPath: KeyPath, interior = false) =>
    keyContext(options.sourceSchema(), options.targetSchema(), document.value, keyPath, {
      interior,
    });

  const plan = (keyPath: KeyPath, pointer: string, preferredScope?: string) =>
    planSourceMapping(
      options.sourceSchema(),
      options.targetSchema(),
      document.value,
      keyPath,
      pointer,
      preferredScope,
    );

  const editEffect = (keyPath: KeyPath, update: (effect: EffectItem[]) => EffectItem[]) => {
    commit(updateEffect(document.value, keyPath, update));
  };

  return {
    document,
    sourceTree,
    targetTree,
    issues,
    lastRejection,
    sourceSchema: options.sourceSchema,
    targetSchema: options.targetSchema,
    node: (keyPath) => nodeAt(document.value, keyPath),
    context,
    mappedPointer(keyPath) {
      const node = nodeAt(document.value, keyPath);
      if (!node || node.from === undefined) return undefined;
      return sourcePointerOf(node, context(keyPath).iterating);
    },
    fieldOptions(keyPath, scope) {
      const ctx = context(keyPath);
      if (ctx.blocked || !ctx.targetSchema) return [];
      const effect = nodeAt(document.value, keyPath)?.effect;
      if (!ctx.iterating) return rootFieldOptions(options.sourceSchema(), ctx.targetSchema, effect);
      if (!scope) return [];
      return compatibleFieldOptions(options.sourceSchema(), ctx.targetSchema, effect, scope);
    },
    typeMismatch(keyPath) {
      const ctx = context(keyPath);
      const node = nodeAt(document.value, keyPath);
      if (ctx.blocked || ctx.iterating || !ctx.targetSchema || !node || node.keys) return undefined;
      if (node.from === undefined) return undefined;
      const sourceNode = sourceSchemaAt(options.sourceSchema(), node.from);
      if (!sourceNode) return undefined;
      return typeMismatchHint(sourceNode, ctx.targetSchema, node.effect);
    },
    plan,
    map(keyPath, pointer, preferredScope) {
      const result = plan(keyPath, pointer, preferredScope);
      if (!result.ok) {
        lastRejection.value = result.reason;
        return false;
      }
      lastRejection.value = null;
      commit(
        writeNodeAt(
          options.sourceSchema(),
          options.targetSchema(),
          document.value,
          keyPath,
          result.node,
        ),
      );
      return true;
    },
    clear(keyPath) {
      commit(
        writeNodeAt(
          options.sourceSchema(),
          options.targetSchema(),
          document.value,
          keyPath,
          undefined,
        ),
      );
    },
    switchScope(keyPath, scope) {
      commit(
        switchScope(options.sourceSchema(), options.targetSchema(), document.value, keyPath, scope),
      );
    },
    setArrayMode(keyPath, mode) {
      commit(setArrayMode(document.value, keyPath, mode));
    },
    addEffect(keyPath, name) {
      if (!nodeAt(document.value, keyPath)) {
        const ctx = context(keyPath);
        if (ctx.blocked) {
          lastRejection.value = ctx.blocked;
          return;
        }
        const node: TransformNode = { effect: [createEffectItem(name)] };
        if (ctx.iterating && ctx.defaultScope) node.scope = ctx.defaultScope;
        commit(
          writeNodeAt(
            options.sourceSchema(),
            options.targetSchema(),
            document.value,
            keyPath,
            node,
          ),
        );
        return;
      }
      editEffect(keyPath, (effect) => [...effect, createEffectItem(name)]);
    },
    removeEffect(keyPath, index) {
      editEffect(keyPath, (effect) => effect.filter((_, position) => position !== index));
    },
    moveEffect(keyPath, from, to) {
      editEffect(keyPath, (effect) => moveItem(effect, from, to));
    },
    setEffectParams(keyPath, index, params) {
      editEffect(keyPath, (effect) =>
        effect.map((item, position) => (position === index ? { ...item, params } : item)),
      );
    },
    declareKeys() {
      commit({ ...document.value, keys: document.value.keys ?? {} });
    },
    resetToCopy() {
      commit({ kind: document.value.kind, version: document.value.version });
    },
    autoMap() {
      commit(autoMapSameNames(options.sourceSchema(), options.targetSchema()));
    },
    clearStale() {
      commit(fit.value.document);
    },
    dismissRejection() {
      lastRejection.value = null;
    },
  };
}
