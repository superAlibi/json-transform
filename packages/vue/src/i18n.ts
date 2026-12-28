import {
  DEFAULT_LOCALE,
  type I18nConfig,
  type LocaleCode,
  resolveMessages,
  type Translation,
  type Translator,
  translateWith,
} from "@jse-transform/core";
import { type ComputedRef, computed, type InjectionKey, inject, provide } from "vue";

export interface TransformI18n {
  config: ComputedRef<I18nConfig>;
  locale: ComputedRef<LocaleCode>;
  messages: ComputedRef<Translation>;
  /** Reactive: reading it in a render or computed tracks the locale. */
  t: Translator;
}

export type TransformI18nConfig = () => I18nConfig | undefined;

export const TransformI18nKey: InjectionKey<TransformI18n> = Symbol("jse-transform-i18n");

/**
 * Resolve a locale config into a reactive translator. When `config` returns
 * `undefined`, the `parent` config is used, else English. Register custom
 * locales with `registerLocale` before the first resolve.
 */
export function createTransformI18n(
  config?: TransformI18nConfig,
  parent?: TransformI18n | null,
): TransformI18n {
  const resolved = computed<I18nConfig>(() => config?.() ?? parent?.config.value ?? {});
  const messages = computed(() => resolveMessages(resolved.value));
  const translator = computed(() => translateWith(messages.value));
  return {
    config: resolved,
    locale: computed(() => resolved.value.locale ?? DEFAULT_LOCALE),
    messages,
    t: (key, params) => translator.value(key, params),
  };
}

/** Provide a locale to the subtree. A getter returning `undefined` follows the ancestor. */
export function provideTransformI18n(config?: TransformI18nConfig): TransformI18n {
  const i18n = createTransformI18n(config, inject(TransformI18nKey, null));
  provide(TransformI18nKey, i18n);
  return i18n;
}

let english: TransformI18n | undefined;

/** The nearest provided locale, or English. */
export function useTransformI18n(): TransformI18n {
  const provided = inject(TransformI18nKey, null);
  if (provided) return provided;
  english ??= createTransformI18n();
  return english;
}
