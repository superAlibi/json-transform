import type { TransformErrorCode } from "./errorCodes.ts";
import { createTranslator, translateEnglish } from "./i18n/resolve.ts";
import type { I18nConfig, MessageParams } from "./i18n/types.ts";

export interface TransformErrorDetail {
  code: TransformErrorCode;
  params?: MessageParams;
}

export class TransformError extends Error {
  /** Stable code; `undefined` only for errors built by hand without one. */
  readonly code: TransformErrorCode | undefined;
  readonly params: MessageParams;
  /** English reason, filled from `error.<code>` and `params`. */
  readonly reason: string;
  readonly field: string;
  readonly expected: string;

  constructor(reason: string, field: string, expected: string, detail?: TransformErrorDetail) {
    super(`${reason}: field ${field}; expected ${expected}`);
    this.name = "TransformError";
    this.code = detail?.code;
    this.params = detail?.params ?? {};
    this.reason = reason;
    this.field = field;
    this.expected = expected;
  }
}

export function fail(
  code: TransformErrorCode,
  field: string,
  expected: string,
  params?: MessageParams,
): never {
  const reason = translateEnglish(`error.${code}`, params);
  throw new TransformError(reason, field, expected, { code, params });
}

/** The error's reason in the configured locale. Other errors return their message. */
export function translateTransformError(error: unknown, config?: I18nConfig): string {
  if (error instanceof TransformError) {
    if (!error.code) return error.reason;
    return createTranslator(config)(`error.${error.code}`, error.params);
  }
  return error instanceof Error ? error.message : String(error);
}
