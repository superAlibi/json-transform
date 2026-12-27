import type { JSONSchema } from "@jse-editor/core";
import type { ValidateSourceHook } from "./types.ts";

export type SourceValidationStatus = "not-provided" | "passed" | "failed" | "invalid-result";

export interface SourceValidationOutcome {
  status: SourceValidationStatus;
  issues: string[];
}

/**
 * Run the caller's optional source validation hook. This package ships no
 * validator: without a hook the source is not validated and not refused.
 */
export async function runSourceValidation(
  source: unknown,
  schema: JSONSchema,
  hook?: ValidateSourceHook,
): Promise<SourceValidationOutcome> {
  if (!hook) return { status: "not-provided", issues: [] };
  const result = await hook(source, schema);
  if (!result || typeof result !== "object" || typeof result.ok !== "boolean") {
    return { status: "invalid-result", issues: [] };
  }
  if (!result.ok) return { status: "failed", issues: result.issues ?? [] };
  return { status: "passed", issues: [] };
}
