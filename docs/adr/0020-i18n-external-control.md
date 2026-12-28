# ADR-0020: i18n is controlled by the host; executor errors carry stable codes

## Status

Accepted

Follows json-schema-editor ADR-0004 (i18n external control). Keeps ADR-0010 (the executor error names a reason, a field and an expected value) and adds a stable code to it.

## Context

Every string in the editor and executor was hard-coded English: the vue-nuxt labels, the editor's rejection and type-mismatch reasons, and the executor's `TransformError.reason`, part of which was built by string concatenation (`${name} requires a string`). Hosts could neither show the editor in another language nor translate a failed run. The user decided to follow json-schema-editor: the host controls the text through a locale and message overrides, the core resolves them with pure functions, and no i18n framework or runtime dependency is added. English stays the default and Simplified Chinese ships built in.

## Decision

1. `@jse-transform/core` MUST export the catalog type `Translation`, `MessageKey`, `MessageOverrides`, `MessageParams`, `LocalizedMessage`, `I18nConfig { locale?, messages? }`, `LocaleCode` and `DEFAULT_LOCALE = "en"`, and the pure functions `registerLocale`, `resolveMessages`, `createTranslator` and `listRegisteredLocales`, with the merge order and placeholder rules of json-schema-editor ADR-0004: English → registered locale → `messages`; `{param}` placeholders; a missing param keeps its placeholder; an unknown key returns the key. Locale matching is exact. No plural rules, ICU syntax, async loading or locale detection.
2. Built-in catalogs MUST be `en` (default) and `zh-CN`. `zh` MUST be registered as the same Simplified Chinese catalog, because `@jse-editor/*` names that locale `zh`.
3. `TransformError` MUST carry a stable `code` (one of the exported `TRANSFORM_ERROR_CODES`) and `params`. `reason` MUST be the English catalog entry `error.<code>` filled with `params`, so it reads as before. `field`, `expected` and `message` keep their meaning. Hosts translate an error with `translateTransformError(error, config)`. A code MUST NOT be renamed or removed without a breaking change; new codes MAY be added. `expected` stays an untranslated technical hint (a type, a pointer or a short English phrase).
4. Editor reasons (`KeyContext.blocked`, a rejected `PlanResult`, `MappingIssue`, `TypeMismatchHint`, `sourceFitsTarget`) MUST keep their English string and MUST also carry `message: LocalizedMessage` (a key and params, where a param may itself be a `LocalizedMessage`), so a UI can render them in its locale. The label helpers `pointerLabel`, `relativeLabel` and `scopeLabel` MUST accept an optional translator for their fixed words such as "(root object)".
5. `@jse-transform/vue` MUST offer `provideTransformI18n` / `useTransformI18n` (English when nothing is provided) and accept an `i18n` getter on `createTransformEditor` and `createTargetSchemaSwitch`. Text the composables produce, such as `lastRejection` and the source clone option label, MUST follow the current locale. `useTransformPreview` MUST expose the error `code` and `params` so a UI translates the reason itself.
6. `TransformEditor` in `@jse-transform/vue-nuxt` MUST accept `locale` and `messages` props. The root MUST resolve and provide them to its subtree, overriding an ancestor provide, and every vue-nuxt label, placeholder, hint and preview error MUST come from the catalog. The root MUST pass the locale to the `@jse-editor/vue-nuxt` schema structure editor, mapping `zh-CN` to `zh`.
7. Not translated: JSON Schema type names, effect function names, schema titles and keys, user data, `expected`, and the issue strings of `validateDocument`.

## Consequences

- Hosts switch languages by changing one prop; partial overrides need no new locale.
- Tests that assert English text keep passing because `reason` and the English labels are unchanged.
- The preview shows the error code next to the translated reason, so a reported code is the same in every language.
- Adding a UI string now means adding a catalog key to both built-in catalogs.
