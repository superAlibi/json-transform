import { en } from "./en.ts";
import type {
  I18nConfig,
  LocaleCode,
  LocalizedMessage,
  MessageKey,
  MessageOverrides,
  MessageParams,
  Translation,
  Translator,
} from "./types.ts";
import { zhCN } from "./zhCN.ts";

export const DEFAULT_LOCALE: LocaleCode = "en";

const registry = new Map<LocaleCode, Translation>();

function seedBuiltins(): void {
  registry.set("en", { ...en });
  registry.set("zh-CN", { ...zhCN });
  registry.set("zh", { ...zhCN });
}

seedBuiltins();

/**
 * Register or extend a locale catalog. A locale seen for the first time
 * starts from English, so a partial catalog still resolves every key.
 */
export function registerLocale(locale: LocaleCode, messages: Translation | MessageOverrides): void {
  const base = registry.get(locale) ?? en;
  registry.set(locale, { ...base, ...stripUndefined(messages) });
}

export function listRegisteredLocales(): LocaleCode[] {
  return [...registry.keys()];
}

/** English → registered locale (or English when unknown) → `config.messages`. */
export function resolveMessages(config?: I18nConfig): Translation {
  const catalog = registry.get(config?.locale ?? DEFAULT_LOCALE) ?? en;
  return { ...en, ...catalog, ...stripUndefined(config?.messages ?? {}) };
}

/** Fill `{param}` placeholders. A missing param keeps its placeholder. */
export function formatMessage(
  template: string,
  params: MessageParams | undefined,
  translate: Translator,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === "object" ? translate(value) : String(value);
  });
}

/** Translate with a resolved catalog. Unknown keys return the key. */
export function translateWith(catalog: Translation): Translator {
  const translate: Translator = (key, params) => {
    const message: LocalizedMessage = typeof key === "object" ? key : { key, params };
    const template = catalog[message.key as MessageKey] ?? String(message.key);
    return formatMessage(template, message.params, translate);
  };
  return translate;
}

export function createTranslator(config?: I18nConfig): Translator {
  return translateWith(resolveMessages(config));
}

/** Built-in English, unaffected by `registerLocale("en", …)`. Used for the stable English reasons. */
export const translateEnglish: Translator = translateWith(en);

/** Test helper: reset the registry to the built-in catalogs. */
export function resetLocaleRegistry(): void {
  registry.clear();
  seedBuiltins();
}

function stripUndefined(messages: MessageOverrides): MessageOverrides {
  const out: MessageOverrides = {};
  for (const [key, value] of Object.entries(messages)) {
    if (typeof value === "string") out[key as MessageKey] = value;
  }
  return out;
}
