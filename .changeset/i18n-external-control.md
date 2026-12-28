---
"@jse-transform/core": minor
"@jse-transform/vue": minor
"@jse-transform/vue-nuxt": minor
---

Add host-controlled i18n with built-in English (default) and Simplified Chinese, without an i18n framework or new runtime dependency.

- `@jse-transform/core` exports `en`, `zhCN`, `registerLocale`, `resolveMessages`, `createTranslator`, and `formatMessage`. Editor rejection reasons, type-mismatch hints, and clear reasons keep their English `reason` and add a `message` (key and params). `pointerLabel`, `relativeLabel`, and `scopeLabel` take an optional translator.
- `TransformError` gains a stable `code` and `params`; `reason`, `field`, and `expected` stay. `reason` is built from the English message for the code. `translateTransformError(error, { locale })` returns the translated reason.
- `@jse-transform/vue` adds `provideTransformI18n` and `useTransformI18n`. `createTransformEditor` and `createTargetSchemaSwitch` accept `i18n`. `editor.lastRejection` is now a computed ref that follows the locale, with the raw `lastRejectionMessage` alongside it. Preview errors expose `code` and `params`.
- `@jse-transform/vue-nuxt` `TransformEditor` accepts `locale` and `messages`, translates all of its labels and hints, shows the error code in the preview, and passes the locale to the schema structure editor.
