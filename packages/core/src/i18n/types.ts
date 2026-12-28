import type { en } from "./en.ts";

/** Stable key of the built-in catalog. */
export type MessageKey = keyof typeof en;

/** A complete catalog for one locale. */
export type Translation = Record<MessageKey, string>;

/** Partial overlay used to override or extend a catalog. */
export type MessageOverrides = Partial<Translation>;

/** Opaque locale id such as `"en"` or `"zh-CN"`. Matching is exact. */
export type LocaleCode = string;

export interface I18nConfig {
  /** Defaults to `DEFAULT_LOCALE`. */
  locale?: LocaleCode;
  /** Shallow-merged on top of the resolved locale catalog. */
  messages?: MessageOverrides;
}

export type MessageParamValue = string | number | LocalizedMessage;

export type MessageParams = Record<string, MessageParamValue>;

/** A reason kept as a key and params, so each UI renders it in its own locale. */
export interface LocalizedMessage {
  key: MessageKey;
  params?: MessageParams;
}

export type Translator = (key: MessageKey | LocalizedMessage, params?: MessageParams) => string;
