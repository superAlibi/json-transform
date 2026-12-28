import { afterEach, describe, expect, it } from "vitest";
import { applyTransform } from "../src/apply.ts";
import { keyContext, planSourceMapping, scopeLabel, typeMismatchHint } from "../src/editor.ts";
import { TransformError, translateTransformError } from "../src/error.ts";
import { TRANSFORM_ERROR_CODES } from "../src/errorCodes.ts";
import { en } from "../src/i18n/en.ts";
import {
  createTranslator,
  DEFAULT_LOCALE,
  listRegisteredLocales,
  registerLocale,
  resetLocaleRegistry,
  resolveMessages,
} from "../src/i18n/resolve.ts";
import { zhCN } from "../src/i18n/zhCN.ts";
import type { JSONSchema } from "../src/types.ts";

afterEach(() => resetLocaleRegistry());

const source: JSONSchema = {
  type: "object",
  properties: {
    username: { type: "string" },
    age: { type: "integer" },
    orders: { type: "array", items: { type: "object", properties: { id: { type: "string" } } } },
  },
};

const target: JSONSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string" },
    lines: { type: "array", items: { type: "object", properties: { code: { type: "string" } } } },
  },
};

async function failure(run: () => Promise<unknown>): Promise<TransformError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof TransformError) return error;
    throw error;
  }
  throw new Error("expected a TransformError");
}

describe("catalogs", () => {
  it("registers en, zh-CN and zh, and defaults to English", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(listRegisteredLocales().sort()).toEqual(["en", "zh", "zh-CN"]);
    expect(resolveMessages()["editor.autoMap"]).toBe("Auto-map same names");
    expect(resolveMessages({ locale: "zh-CN" })["editor.autoMap"]).toBe("自动映射同名字段");
    expect(resolveMessages({ locale: "zh" })).toEqual(resolveMessages({ locale: "zh-CN" }));
  });

  it("gives every built-in catalog the same keys, including every error code", () => {
    expect(Object.keys(zhCN).sort()).toEqual(Object.keys(en).sort());
    for (const code of TRANSFORM_ERROR_CODES) {
      expect(en[`error.${code}`]).toBeTypeOf("string");
      expect(zhCN[`error.${code}`]).toBeTypeOf("string");
    }
  });

  it("merges English, the registered locale, then overrides", () => {
    registerLocale("ja", { "editor.autoMap": "同名フィールドを自動マップ" });
    const ja = resolveMessages({ locale: "ja", messages: { "editor.title": "変換" } });
    expect(ja["editor.autoMap"]).toBe("同名フィールドを自動マップ");
    expect(ja["editor.title"]).toBe("変換");
    expect(ja["editor.targetKeys"]).toBe("Target keys");
    expect(resolveMessages({ locale: "unknown" })["editor.title"]).toBe(en["editor.title"]);
  });

  it("fills params, translates nested messages, and keeps unknown keys and missing params", () => {
    const t = createTranslator({ locale: "zh-CN" });
    expect(t("key.mappedKeys", { count: 3 })).toBe("已映射 3 个 key");
    expect(
      t("reason.withMapping", {
        reason: { key: "reason.typeMismatch", params: { expected: "string", actual: "integer" } },
        source: "age",
        key: "name",
      }),
    ).toBe("源类型与目标类型不一致：目标需要 string，源提供 integer（age → name）");
    expect(t("key.mappedKeys")).toBe("已映射 {count} 个 key");
    expect(t("missing.key" as never)).toBe("missing.key");
  });
});

describe("editor messages", () => {
  it("keeps the English reason and adds a message for each locale", () => {
    const hint = typeMismatchHint({ type: "integer" }, { type: "string" }, undefined);
    expect(hint?.reason).toBe(createTranslator()(hint!.message));
    expect(createTranslator({ locale: "zh-CN" })(hint!.message)).toBe(
      "源类型与目标类型不一致：目标需要 string，源提供 integer",
    );

    const document = { kind: "transform", version: 1, keys: {} } as const;
    const blocked = keyContext(source, target, document, ["lines", "code"]);
    expect(blocked.blocked).toBe("Choose the source array on lines first");
    expect(createTranslator({ locale: "zh-CN" })(blocked.blockedMessage!)).toBe(
      "请先在 lines 上选择源数组",
    );

    const plan = planSourceMapping(
      source,
      target,
      document,
      ["name"],
      "#/properties/orders/items/properties/id",
    );
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.reason).toBe(createTranslator()(plan.message));
  });

  it("translates the fixed words of scope labels", () => {
    const t = createTranslator({ locale: "zh-CN" });
    expect(scopeLabel("#")).toBe("(root object)");
    expect(scopeLabel("#", t)).toBe("（根对象）");
    expect(scopeLabel("#/properties/orders/items", t)).toBe("orders[] 元素");
  });
});

describe("TransformError codes", () => {
  it("carries a stable code and params, and keeps reason, field and expected", async () => {
    const error = await failure(() =>
      applyTransform(
        { age: 3 },
        { kind: "transform", version: 1, keys: { name: { from: "#/properties/username" } } },
        { sourceSchema: source, targetSchema: target },
      ),
    );
    expect(error.code).toBe("MISSING_SOURCE_VALUE");
    expect(error.reason).toBe("Missing source value");
    expect(error.field).toBe("#/properties/username");
    expect(error.expected).toBe("a value for target keys.name");
    expect(translateTransformError(error, { locale: "zh-CN" })).toBe("缺少源数据值");
    expect(translateTransformError(error)).toBe(error.reason);
  });

  it("builds parametrised reasons from the code and its params", async () => {
    const error = await failure(() =>
      applyTransform(
        { age: 3 },
        {
          kind: "transform",
          version: 1,
          keys: { name: { from: "#/properties/age", effect: [{ name: "upperCase", params: [] }] } },
        },
        { sourceSchema: source, targetSchema: target },
      ),
    );
    expect(error.code).toBe("EFFECT_REQUIRES_STRING");
    expect(error.params).toEqual({ name: "upperCase" });
    expect(error.reason).toBe("upperCase requires a string");
    expect(translateTransformError(error, { locale: "zh-CN" })).toBe("upperCase 需要字符串");
  });

  it("codes document parse errors", async () => {
    const error = await failure(() =>
      applyTransform({}, { kind: "transform", version: 2 }, { sourceSchema: source }),
    );
    expect(error.code).toBe("UNSUPPORTED_DOCUMENT_VERSION");
    expect(error.reason).toBe("Unsupported transform document version");
  });

  it("returns the reason of a hand-built error and the message of other errors", () => {
    expect(
      translateTransformError(new TransformError("Custom", "f", "e"), { locale: "zh-CN" }),
    ).toBe("Custom");
    expect(translateTransformError(new Error("boom"))).toBe("boom");
  });
});
