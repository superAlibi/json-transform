export { en } from "./en.ts";
export {
  createTranslator,
  DEFAULT_LOCALE,
  formatMessage,
  listRegisteredLocales,
  registerLocale,
  resetLocaleRegistry,
  resolveMessages,
  translateEnglish,
  translateWith,
} from "./resolve.ts";
export type {
  I18nConfig,
  LocaleCode,
  LocalizedMessage,
  MessageKey,
  MessageOverrides,
  MessageParams,
  MessageParamValue,
  Translation,
  Translator,
} from "./types.ts";
export { zhCN } from "./zhCN.ts";
