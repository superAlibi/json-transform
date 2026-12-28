import {
  autoMapSameNames,
  buildSourceFieldTree,
  buildTargetKeyTree,
  createEffectItem,
  createFilterEffect,
  type EffectItem,
  type EffectName,
  type EffectParam,
  type FilterBody,
  fitTransformDocument,
  isFilterEffect,
  type JSONSchema,
  type KeyContext,
  type KeyPath,
  keyContext,
  type LocalizedMessage,
  legacyFilterToBody,
  type MappingIssue,
  markedFieldOptions,
  moveItem,
  nodeAt,
  type PlanResult,
  planSourceMapping,
  type SourceFieldNode,
  type SourceFieldOption,
  setArrayMode,
  sourcePointerOf,
  sourceSchemaAt,
  switchScope,
  type TargetKeyNode,
  type TransformDocument,
  type TransformNode,
  type Translator,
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
import { createTransformI18n, type TransformI18nConfig } from "./i18n.ts";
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
  /** Locale for `lastRejection`. Defaults to English. */
  i18n?: TransformI18nConfig;
}

export interface TransformEditor {
  document: ShallowRef<TransformDocument>;
  sourceTree: ComputedRef<SourceFieldNode[]>;
  targetTree: ComputedRef<TargetKeyNode[]>;
  /** Mappings that do not fit the current schemas, keyed by key path label. */
  issues: ComputedRef<Map<string, MappingIssue>>;
  /** Why the last map or effect add was refused, in the current locale. */
  lastRejection: ComputedRef<string | null>;
  lastRejectionMessage: Ref<LocalizedMessage | null>;
  /** Translator of the editor's locale. */
  t: Translator;
  sourceSchema(): JSONSchema;
  targetSchema(): JSONSchema;
  node(keyPath: KeyPath): TransformNode | undefined;
  context(keyPath: KeyPath, interior?: boolean): KeyContext;
  /** Absolute source pointer the key reads, if mapped. */
  mappedPointer(keyPath: KeyPath): string | undefined;
  fieldOptions(keyPath: KeyPath, scope?: string): SourceFieldOption[];
  /** Type mismatch of a mapped key, with the conversions that would fix it. */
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
  /** Ignored on a body-form filter; use `setFilterBody`. */
  setEffectParams(keyPath: KeyPath, index: number, params: EffectParam[]): void;
  /** Replace a filter's body; `undefined` removes the filter. */
  setFilterBody(keyPath: KeyPath, index: number, body: FilterBody | undefined): void;
  /** Turn a deprecated `[source, constant]` filter into an `eq` condition. */
  convertLegacyFilter(keyPath: KeyPath, index: number): boolean;
  declareKeys(): void;
  resetToCopy(): void;
  autoMap(): void;
  clearStale(): void;
  dismissRejection(): void;
}

export function createTransformEditor(options: TransformEditorOptions): TransformEditor {
  const { store } = options;
  const document = store.document;
  const { t } = createTransformI18n(options.i18n);
  const lastRejectionMessage = ref<LocalizedMessage | null>(null);
  const lastRejection = computed(() =>
    lastRejectionMessage.value ? t(lastRejectionMessage.value) : null,
  );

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
    lastRejectionMessage,
    t,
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
      if (ctx.iterating && !scope) return [];
      return markedFieldOptions(
        options.sourceSchema(),
        ctx.targetSchema,
        effect,
        ctx.iterating ? scope : undefined,
      );
    },
    typeMismatch(keyPath) {
      const ctx = context(keyPath);
      const node = nodeAt(document.value, keyPath);
      if (ctx.blocked || !ctx.targetSchema || !node || node.keys) return undefined;
      const pointer = sourcePointerOf(node, ctx.iterating);
      if (!pointer) return undefined;
      const sourceNode = sourceSchemaAt(options.sourceSchema(), pointer);
      if (!sourceNode) return undefined;
      return typeMismatchHint(sourceNode, ctx.targetSchema, node.effect);
    },
    plan,
    map(keyPath, pointer, preferredScope) {
      const result = plan(keyPath, pointer, preferredScope);
      if (!result.ok) {
        lastRejectionMessage.value = result.message;
        return false;
      }
      lastRejectionMessage.value = null;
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
      let item: EffectItem = createEffectItem(name);
      if (name === "filter") {
        const ctx = context(keyPath, true);
        const filter = createFilterEffect(options.sourceSchema(), ctx);
        if (!filter) {
          lastRejectionMessage.value = ctx.blockedMessage ?? { key: "filter.noField" };
          return;
        }
        item = filter;
      }
      if (!nodeAt(document.value, keyPath)) {
        const ctx = context(keyPath);
        if (ctx.blockedMessage) {
          lastRejectionMessage.value = ctx.blockedMessage;
          return;
        }
        const node: TransformNode = { effect: [item] };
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
      editEffect(keyPath, (effect) => [...effect, item]);
    },
    removeEffect(keyPath, index) {
      editEffect(keyPath, (effect) => effect.filter((_, position) => position !== index));
    },
    moveEffect(keyPath, from, to) {
      editEffect(keyPath, (effect) => moveItem(effect, from, to));
    },
    setEffectParams(keyPath, index, params) {
      editEffect(keyPath, (effect) =>
        effect.map((item, position) =>
          position === index && !isFilterEffect(item) ? { ...item, params } : item,
        ),
      );
    },
    setFilterBody(keyPath, index, body) {
      editEffect(keyPath, (effect) =>
        body
          ? effect.map((item, position) =>
              position === index ? { name: "filter" as const, body } : item,
            )
          : effect.filter((_, position) => position !== index),
      );
    },
    convertLegacyFilter(keyPath, index) {
      const item = nodeAt(document.value, keyPath)?.effect?.[index];
      if (!item || item.name !== "filter" || isFilterEffect(item)) return false;
      const body = legacyFilterToBody(item.params);
      if (!body) return false;
      editEffect(keyPath, (effect) =>
        effect.map((current, position) =>
          position === index ? { name: "filter" as const, body } : current,
        ),
      );
      return true;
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
      lastRejectionMessage.value = null;
    },
  };
}
