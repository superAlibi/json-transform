import {
  applyTransform,
  type JSONSchema,
  type MessageParams,
  type SourceValidationStatus,
  type TransformDocument,
  TransformError,
  type TransformErrorCode,
  type ValidateSourceHook,
} from "@jse-transform/core";
import { type Ref, ref, watch } from "vue";

export interface TransformPreviewError {
  /** Stable code of a `TransformError`; absent for other errors. */
  code?: TransformErrorCode;
  params?: MessageParams;
  /** English reason. Translate `code` + `params` with the `error.<code>` catalog key. */
  reason: string;
  field: string;
  expected: string;
  message: string;
}

export interface TransformPreviewState {
  status: "idle" | "running" | "ok" | "error";
  output?: unknown;
  error?: TransformPreviewError;
  /** Whether the caller's validation hook ran. Without a hook the source is not validated. */
  validation: SourceValidationStatus;
}

export interface TransformPreviewOptions {
  source: () => unknown;
  document: () => TransformDocument;
  sourceSchema: () => JSONSchema;
  targetSchema: () => JSONSchema;
  validateSource?: () => ValidateSourceHook | undefined;
}

function toPreviewError(error: unknown): TransformPreviewError {
  if (error instanceof TransformError) {
    return {
      ...(error.code ? { code: error.code, params: error.params } : {}),
      reason: error.reason,
      field: error.field,
      expected: error.expected,
      message: error.message,
    };
  }
  const message = error instanceof Error ? error.message : String(error);
  return { reason: message, field: "", expected: "", message };
}

/**
 * Run the executor whenever the sample source, document, or schemas change.
 * The optional validation hook is forwarded to the executor unchanged.
 */
export function useTransformPreview(options: TransformPreviewOptions): Ref<TransformPreviewState> {
  const state = ref<TransformPreviewState>({ status: "idle", validation: "not-provided" });
  let run = 0;

  watch(
    () =>
      [
        options.source(),
        options.document(),
        options.sourceSchema(),
        options.targetSchema(),
        options.validateSource?.(),
      ] as const,
    async ([source, document, sourceSchema, targetSchema, validateSource]) => {
      const current = ++run;
      if (source === undefined) {
        state.value = { status: "idle", validation: "not-provided" };
        return;
      }
      state.value = { ...state.value, status: "running" };
      let passedHook = false;
      const hook = validateSource
        ? async (value: unknown, schema: JSONSchema) => {
            const result = await validateSource(value, schema);
            passedHook = Boolean(result?.ok);
            return result;
          }
        : undefined;
      try {
        const output = await applyTransform(source, document, {
          sourceSchema,
          targetSchema,
          validateSource: hook,
        });
        if (current !== run) return;
        state.value = {
          status: "ok",
          output,
          validation: hook ? "passed" : "not-provided",
        };
      } catch (error) {
        if (current !== run) return;
        const previewError = toPreviewError(error);
        const validation = !hook
          ? "not-provided"
          : previewError.code === "SOURCE_VALIDATION_FAILED"
            ? "failed"
            : previewError.code === "SOURCE_HOOK_INVALID_RESULT"
              ? "invalid-result"
              : passedHook
                ? "passed"
                : "not-provided";
        state.value = { status: "error", error: previewError, validation };
      }
    },
    { immediate: true, deep: true },
  );

  return state;
}
