import test from "node:test";
import assert from "node:assert/strict";
import {
  detectLikelyLanguage,
  isPersistedMessageId,
  translateMessageHybrid,
} from "../src/lib/translation/messageTranslator.js";

test("detectLikelyLanguage identifies non-English replies without flagging English", () => {
  const ru = detectLikelyLanguage(
    "Привет, Анна! Рад познакомиться. Меня зовут KRIRI AI — я точный помощник по проектам для командной работы в рабочей области Software Development (ID: 10).",
  );
  assert.equal(ru.isEnglish, false);
  assert.equal(ru.code, "ru");

  const uk = detectLikelyLanguage(
    "Привіт! Я допоможу керувати проєктами та завданнями у вашій робочій області.",
  );
  assert.equal(uk.isEnglish, false);
  assert.equal(uk.code, "uk");

  const es = detectLikelyLanguage(
    "Hola. Soy KRIRI AI, tu asistente de proyectos para el espacio de trabajo Software Development (ID: 10). ¿En qué puedo ayudarte hoy con tus proyectos o tareas?",
  );
  assert.equal(es.isEnglish, false);
  assert.equal(es.code, "es");

  const en = detectLikelyLanguage(
    "Overdue Task Volume: 153 tasks across the workspace have passed their due dates. Critical overdue items include #1038 — Sanitize PII and Clerk session tokens from Sentry error breadcrumbs.",
  );
  assert.equal(en.isEnglish, true);
  assert.equal(en.code, "en");

  const enWithCode = detectLikelyLanguage(
    "Please review `KRI-DK-8` in the workspace today.\n```js\nconst hola = 'mundo'; // para tareas\n```",
  );
  assert.equal(enWithCode.isEnglish, true);
});

test("isPersistedMessageId accepts positive integers only", () => {
  assert.equal(isPersistedMessageId(42), true);
  assert.equal(isPersistedMessageId("108"), true);
  assert.equal(isPersistedMessageId("temp-123"), false);
  assert.equal(isPersistedMessageId(0), false);
  assert.equal(isPersistedMessageId(-5), false);
  assert.equal(isPersistedMessageId(null), false);
});

test("translateMessageHybrid uses cached DB translation immediately without network calls", async () => {
  let called = false;
  const result = await translateMessageHybrid({
    messageId: 99,
    content: "Привет!",
    sourceLang: "ru",
    existingTranslation: { text: "Hello!", sourceLang: "ru", provider: "db" },
    apiPost: async () => {
      called = true;
      return {};
    },
  });
  assert.equal(called, false);
  assert.equal(result.cached, true);
  assert.equal(result.text, "Hello!");
});

test("translateMessageHybrid falls back to backend endpoint when browser Translator is absent", async () => {
  let seen = null;
  const result = await translateMessageHybrid({
    messageId: 123,
    content: "Hola. Soy KRIRI AI.",
    sourceLang: "es",
    apiPost: async (url, body) => {
      seen = { url, body };
      return { text: "Hello. I am KRIRI AI.", sourceLang: "es", provider: "openrouter", cached: false };
    },
  });
  assert.equal(seen.url, "/ai/messages/123/translate");
  assert.equal(seen.body.targetLang, "en");
  assert.equal(result.text, "Hello. I am KRIRI AI.");
  assert.equal(result.provider, "openrouter");
});
