/**
 * Hybrid message translation helpers:
 * 1. Instant local detection (scripts + Latin stop-words; skips code blocks, URLs, keys).
 * 2. Chrome Built-in Translator API on-device ($0, 0 tokens, private).
 * 3. Seamless fallback to backend OpenRouter endpoint with PostgreSQL metadata cache.
 */

const SCRIPT_CHECKS = [
  { re: /[\u0400-\u04FF]/g, code: "ru", label: "Русский", detect: (s) => (/[іїєґІЇЄҐ]/.test(s) ? { code: "uk", label: "Українська" } : { code: "ru", label: "Русский" }) },
  { re: /[\u0600-\u06FF]/g, code: "ar", label: "العربية" },
  { re: /[\u0590-\u05FF]/g, code: "he", label: "עברית" },
  { re: /[\u0370-\u03FF]/g, code: "el", label: "Ελληνικά" },
  { re: /[\u0900-\u097F]/g, code: "hi", label: "हिन्दी" },
  { re: /[\u0980-\u09FF]/g, code: "bn", label: "বাংলা" },
  { re: /[\u0B80-\u0BFF]/g, code: "ta", label: "தமிழ்" },
  { re: /[\u0C00-\u0C7F]/g, code: "te", label: "తెలుగు" },
  { re: /[\u0C80-\u0CFF]/g, code: "kn", label: "ಕನ್ನಡ" },
  { re: /[\u0D00-\u0D7F]/g, code: "ml", label: "മലയാളം" },
  { re: /[\u0A80-\u0AFF]/g, code: "gu", label: "ગુજરાતી" },
  { re: /[\u0A00-\u0A7F]/g, code: "pa", label: "ਪੰਜਾਬੀ" },
  { re: /[\u0E00-\u0E7F]/g, code: "th", label: "ไทย" },
  { re: /[\u0E80-\u0EFF]/g, code: "lo", label: "ລາວ" },
  { re: /[\u1780-\u17FF]/g, code: "km", label: "ខ្មែរ" },
  { re: /[\u1000-\u109F]/g, code: "my", label: "မြန်မာ" },
  { re: /[\u10A0-\u10FF]/g, code: "ka", label: "ქართული" },
  { re: /[\u0530-\u058F]/g, code: "hy", label: "Հայերեն" },
  { re: /[\u1200-\u137F]/g, code: "am", label: "አማርኛ" },
  { re: /[\uAC00-\uD7AF\u1100-\u11FF]/g, code: "ko", label: "한국어" },
  { re: /[\u3040-\u30FF]/g, code: "ja", label: "日本語" },
  { re: /[\u4E00-\u9FFF]/g, code: "zh", label: "中文" },
];

const ENGLISH_STOPWORDS = new Set([
  "the", "and", "with", "that", "this", "from", "have", "your", "their", "would",
  "could", "should", "about", "there", "which", "please", "project", "tasks",
  "workspace", "overdue", "issues", "across", "today", "between", "because",
]);

const LATIN_LANGS = [
  {
    code: "es",
    label: "Español",
    words: new Set(["hola", "soy", "puedo", "ayudarte", "espacio", "trabajo", "proyectos", "tareas", "hoy", "tienes", "para", "con", "pero", "como", "está", "están", "las", "los", "una", "tu", "mi", "qué", "cómo", "gracias", "también", "fechas", "límite", "participo", "conversaciones", "simulo", "función", "gestionar"]),
  },
  {
    code: "fr",
    label: "Français",
    words: new Set(["bonjour", "suis", "votre", "vous", "nous", "avec", "pour", "dans", "mais", "comment", "merci", "tâches", "projets", "espace", "travail", "pouvez", "cette", "sont", "être", "avoir", "une", "les", "des", "pas", "plus", "aider", "aujourd"]),
  },
  {
    code: "de",
    label: "Deutsch",
    words: new Set(["hallo", "ich", "kann", "ihnen", "deine", "ihre", "nicht", "und", "für", "mit", "eine", "einen", "einem", "oder", "aber", "auch", "wie", "sind", "wird", "aufgaben", "projekte", "arbeitsbereich", "heute", "danke", "helfen", "bitte"]),
  },
  {
    code: "pt",
    label: "Português",
    words: new Set(["olá", "sou", "posso", "ajudar", "você", "espaço", "trabalho", "projetos", "tarefas", "hoje", "para", "com", "mas", "como", "está", "estão", "não", "uma", "seus", "suas", "obrigado", "obrigada", "também", "prazos", "gerenciar"]),
  },
  {
    code: "it",
    label: "Italiano",
    words: new Set(["ciao", "sono", "posso", "aiutarti", "spazio", "lavoro", "progetti", "attività", "oggi", "per", "con", "non", "una", "degli", "delle", "come", "grazie", "anche", "scadenze", "gestire", "tuoi", "tue"]),
  },
  {
    code: "nl",
    label: "Nederlands",
    words: new Set(["hallo", "kan", "jouw", "voor", "met", "niet", "een", "het", "van", "zijn", "hoe", "bedankt", "taken", "projecten", "werkruimte", "vandaag", "helpen", "maar", "ook"]),
  },
  {
    code: "tr",
    label: "Türkçe",
    words: new Set(["merhaba", "nasıl", "yardımcı", "olabilirim", "proje", "görevler", "bugün", "için", "ile", "veya", "ama", "teşekkürler", "çalışma", "alanı", "değil", "olarak", "lütfen"]),
  },
  {
    code: "pl",
    label: "Polski",
    words: new Set(["cześć", "jestem", "mogę", "pomóc", "zadania", "projekty", "dzisiaj", "dla", "oraz", "ale", "jak", "dziękuję", "przestrzeń", "robocza", "nie", "jest", "proszę"]),
  },
  {
    code: "id",
    label: "Bahasa Indonesia",
    words: new Set(["halo", "saya", "bisa", "membantu", "anda", "proyek", "tugas", "hari", "ini", "untuk", "dengan", "yang", "tidak", "atau", "terima", "kasih", "ruang", "kerja"]),
  },
  {
    code: "vi",
    label: "Tiếng Việt",
    words: new Set(["xin", "chào", "tôi", "có", "thể", "giúp", "bạn", "dự", "án", "công", "việc", "hôm", "nay", "cho", "với", "không", "cảm", "ơn"]),
  },
  {
    code: "ro",
    label: "Română",
    words: new Set(["salut", "sunt", "pot", "ajuta", "proiecte", "sarcini", "astăzi", "pentru", "care", "este", "dar", "mulțumesc", "spațiu", "lucru"]),
  },
];

function stripCodeAndNoise(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b[A-Z]{2,}-[A-Z0-9-]+\b/g, " ")
    .replace(/#\d+\b/g, " ");
}

/**
 * Lightweight local language check for deciding whether to show "Show in English".
 * Never triggers on normal English replies (even with isolated foreign names).
 */
export function detectLikelyLanguage(text) {
  const cleaned = stripCodeAndNoise(text).trim();
  if (cleaned.length < 12) return { code: "en", label: "English", isEnglish: true };

  // Check non-Latin scripts first (highest precision)
  const letters = cleaned.match(/\p{L}/gu) || [];
  const totalLetters = Math.max(1, letters.length);
  for (const script of SCRIPT_CHECKS) {
    const matches = cleaned.match(script.re) || [];
    if (matches.length >= 4 && matches.length / totalLetters >= 0.15) {
      const resolved = script.detect ? script.detect(cleaned) : { code: script.code, label: script.label };
      return { ...resolved, isEnglish: false };
    }
  }

  // Latin-script stop-word heuristic
  const tokens = cleaned.toLowerCase().match(/[\p{L}']+/gu) || [];
  if (tokens.length < 4) return { code: "en", label: "English", isEnglish: true };

  const uniqueTokens = new Set(tokens);
  let enHits = 0;
  for (const t of uniqueTokens) {
    if (ENGLISH_STOPWORDS.has(t)) enHits++;
  }

  let best = null;
  for (const lang of LATIN_LANGS) {
    let hits = 0;
    for (const t of uniqueTokens) {
      if (lang.words.has(t)) hits++;
    }
    if (hits >= 2 && (!best || hits > best.hits)) {
      best = { code: lang.code, label: lang.label, hits };
    }
  }

  if (!best) return { code: "en", label: "English", isEnglish: true };
  if (enHits >= best.hits && best.hits < 4) {
    return { code: "en", label: "English", isEnglish: true };
  }
  return { code: best.code, label: best.label, isEnglish: false };
}

export function isPersistedMessageId(id) {
  if (typeof id === "number") return Number.isInteger(id) && id > 0;
  if (typeof id === "string") return /^\d+$/.test(id.trim());
  return false;
}

export function isBrowserTranslatorSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.Translator?.create || window.ai?.translator?.create);
}

/**
 * Translate text on-device using Chrome's Built-in Translator API, preserving
 * fenced code blocks and basic markdown line prefixes verbatim.
 * Returns null if unsupported, unavailable, or rejected.
 */
export async function translateMarkdownWithBrowser(
  text,
  sourceLang,
  targetLang = "en",
  onStatus,
) {
  if (!isBrowserTranslatorSupported() || !text) return null;

  const factory = window.Translator || window.ai?.translator;
  if (!factory?.create) return null;

  let resolvedSource = sourceLang && sourceLang !== "en" ? sourceLang : null;
  if (!resolvedSource && typeof window.LanguageDetector?.create === "function") {
    try {
      const detector = await window.LanguageDetector.create();
      const sample = stripCodeAndNoise(text).slice(0, 600);
      const results = await detector.detect(sample);
      const top = results?.[0];
      if (top?.detectedLanguage && top.confidence >= 0.45) {
        resolvedSource = top.detectedLanguage;
      }
      detector.destroy?.();
    } catch {
      resolvedSource = null;
    }
  }

  if (!resolvedSource || resolvedSource === targetLang) return null;

  // Check availability before creating instance
  try {
    if (typeof factory.availability === "function") {
      const avail = await factory.availability({
        sourceLanguage: resolvedSource,
        targetLanguage: targetLang,
      });
      if (avail === "unavailable") return null;
      if (avail === "downloadable" || avail === "downloading") {
        onStatus?.("Downloading translator…");
      }
    } else if (typeof factory.capabilities === "function") {
      const caps = await factory.capabilities();
      if (caps?.languagePairAvailable?.(resolvedSource, targetLang) === "no") {
        return null;
      }
    }
  } catch {
    return null;
  }

  let translator = null;
  try {
    translator = await factory.create({
      sourceLanguage: resolvedSource,
      targetLanguage: targetLang,
      monitor(m) {
        m?.addEventListener?.("downloadprogress", (e) => {
          if (typeof e.loaded === "number" && e.loaded > 0 && e.loaded < 1) {
            onStatus?.(`Downloading translator ${Math.round(e.loaded * 100)}%…`);
          }
        });
      },
    });
    if (translator?.ready) await translator.ready;

    onStatus?.("Translating…");
    const segments = String(text).split(/(```[\s\S]*?```)/g);
    const out = [];

    for (const seg of segments) {
      if (!seg) continue;
      if (seg.startsWith("```")) {
        out.push(seg);
        continue;
      }
      const lines = seg.split("\n");
      const translatedLines = [];
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || /^\|?[-:\s|]+\|?$/.test(trimmed)) {
          translatedLines.push(line);
          continue;
        }
        const prefixMatch = line.match(/^(\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s+))(.*)$/);
        const prefix = prefixMatch ? prefixMatch[1] : "";
        const body = prefixMatch ? prefixMatch[2] : line;
        if (!body.trim()) {
          translatedLines.push(line);
          continue;
        }
        const translatedBody = await translator.translate(body);
        translatedLines.push(`${prefix}${translatedBody}`);
      }
      out.push(translatedLines.join("\n"));
    }

    const joined = out.join("").trim();
    return joined ? { text: joined, sourceLang: resolvedSource, provider: "on-device" } : null;
  } catch {
    return null;
  } finally {
    translator?.destroy?.();
  }
}

/**
 * Full hybrid translation flow:
 * 1) Return cached entry immediately (0 calls)
 * 2) Try Chrome Built-in Translator API on-device ($0, 0 tokens); persist to DB cache
 * 3) Fall back to backend OpenRouter endpoint (cached in PostgreSQL)
 */
export async function translateMessageHybrid({
  messageId,
  content,
  sourceLang,
  targetLang = "en",
  existingTranslation,
  apiPost,
  onStatus,
}) {
  if (existingTranslation?.text) {
    return {
      text: existingTranslation.text,
      sourceLang: existingTranslation.sourceLang || sourceLang,
      provider: existingTranslation.provider || "db",
      cached: true,
    };
  }

  // Try free on-device Chrome Translator first
  onStatus?.("Translating…");
  const local = await translateMarkdownWithBrowser(content, sourceLang, targetLang, onStatus);
  if (local?.text) {
    if (isPersistedMessageId(messageId) && typeof apiPost === "function") {
      // Best-effort DB cache write so reloads & other browsers skip re-translating
      apiPost(`/ai/messages/${messageId}/translate`, {
        targetLang,
        cachedText: local.text,
        sourceLang: local.sourceLang || sourceLang,
      }).catch(() => {});
    }
    return { ...local, cached: false };
  }

  // Fallback to backend OpenRouter + PostgreSQL metadata cache
  if (!isPersistedMessageId(messageId) || typeof apiPost !== "function") {
    throw new Error("Save or reload this conversation to translate in this browser.");
  }

  onStatus?.("Translating…");
  const res = await apiPost(`/ai/messages/${messageId}/translate`, {
    targetLang,
    sourceLang: sourceLang || undefined,
  });

  if (!res?.text) {
    throw new Error(res?.error || "Translation failed. Please try again.");
  }

  return {
    text: res.text,
    sourceLang: res.sourceLang || sourceLang,
    provider: res.provider || "openrouter",
    cached: Boolean(res.cached),
  };
}
