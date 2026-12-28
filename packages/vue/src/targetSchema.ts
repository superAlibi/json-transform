import {
  defaultTargetSchema,
  type FitResult,
  fitTransformDocument,
  type JSONSchema,
  type MappingIssue,
} from "@jse-transform/core";
import { type ComputedRef, computed, type Ref, ref } from "vue";
import { createTransformI18n, type TransformI18nConfig } from "./i18n.ts";
import type { VueTransformStore } from "./store.ts";

export interface TargetSchemaOption {
  id: string;
  label: string;
  schema: JSONSchema;
}

export const SOURCE_CLONE_OPTION_ID = "source-clone";
export const EDITED_OPTION_ID = "edited";

export interface TargetSchemaChange {
  from: JSONSchema;
  to: JSONSchema;
  option: TargetSchemaOption;
  /** Mappings that will be cleared because they do not fit the new schema. */
  cleared: MappingIssue[];
}

/** Return `true` to switch. May be async. */
export type ConfirmTargetSchemaChange = (change: TargetSchemaChange) => boolean | Promise<boolean>;

export interface TargetSchemaSwitchOptions {
  store: VueTransformStore;
  sourceSchema: () => JSONSchema;
  targetSchema: () => JSONSchema;
  options: () => TargetSchemaOption[];
  includeSourceClone?: () => boolean;
  confirm?: () => ConfirmTargetSchemaChange | undefined;
  /** Called after a confirmed switch; Vue hosts emit `update:targetSchema` here. */
  onChange: (schema: JSONSchema, result: FitResult, option: TargetSchemaOption) => void;
  /** Locale for the source clone label. Defaults to English. */
  i18n?: TransformI18nConfig;
}

export interface TargetSchemaSwitch {
  options: ComputedRef<TargetSchemaOption[]>;
  /** Option whose schema equals the current target schema, or `edited`. */
  selectedId: ComputedRef<string>;
  pending: Ref<TargetSchemaChange | null>;
  preview(optionId: string): TargetSchemaChange | undefined;
  switchTo(optionId: string): Promise<boolean>;
}

function sameSchema(a: JSONSchema, b: JSONSchema): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function createTargetSchemaSwitch(config: TargetSchemaSwitchOptions): TargetSchemaSwitch {
  const pending = ref<TargetSchemaChange | null>(null);
  const { t } = createTransformI18n(config.i18n);
  const options = computed<TargetSchemaOption[]>(() => {
    const list = [...config.options()];
    const includeClone = config.includeSourceClone?.() ?? true;
    if (includeClone && !list.some((option) => option.id === SOURCE_CLONE_OPTION_ID)) {
      list.unshift({
        id: SOURCE_CLONE_OPTION_ID,
        label: t("targetSchema.sourceClone"),
        schema: defaultTargetSchema(config.sourceSchema()),
      });
    }
    return list;
  });
  const selectedId = computed(() => {
    const current = config.targetSchema();
    return (
      options.value.find((option) => sameSchema(option.schema, current))?.id ?? EDITED_OPTION_ID
    );
  });

  const preview = (optionId: string): TargetSchemaChange | undefined => {
    const option = options.value.find((candidate) => candidate.id === optionId);
    if (!option) return undefined;
    const result = fitTransformDocument(
      config.sourceSchema(),
      option.schema,
      config.store.getSnapshot(),
    );
    return { from: config.targetSchema(), to: option.schema, option, cleared: result.cleared };
  };

  return {
    options,
    selectedId,
    pending,
    preview,
    async switchTo(optionId) {
      if (optionId === selectedId.value) return false;
      const change = preview(optionId);
      if (!change) return false;
      const confirm = config.confirm?.();
      pending.value = change;
      let ok = true;
      try {
        if (confirm) ok = await confirm(change);
      } finally {
        pending.value = null;
      }
      if (!ok) return false;
      const to = JSON.parse(JSON.stringify(change.to)) as JSONSchema;
      const result = fitTransformDocument(config.sourceSchema(), to, config.store.getSnapshot());
      config.store.replaceDocument(result.document);
      config.onChange(to, result, change.option);
      return true;
    },
  };
}
