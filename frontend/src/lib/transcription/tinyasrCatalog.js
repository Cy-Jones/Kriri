/**
 * Pinned TinyASR catalog mirrored verbatim from:
 * - Runtime & catalog: dkaraush/tinyasr @ c2e03f26442ab2e4b9e14c3919a85eede2f86d84
 * - Models hub: TelegramMessenger/TinyASR @ 0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239
 * License: Apache License 2.0 (see /tinyasr/LICENSE and THIRD_PARTY_NOTICES.md)
 */

export const TINYASR_REPO_COMMIT = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84";
export const TINYASR_HF_COMMIT = "0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239";
export const TINYASR_CACHE_NAME = "kriri-tinyasr-v10-0b8ad96c";

export const TINYASR_DEFAULT_MODEL_BASE_URL = `https://huggingface.co/TelegramMessenger/TinyASR/resolve/${TINYASR_HF_COMMIT}/models/`;

export function getTinyAsrModelBaseUrl() {
  const override =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_TINYASR_MODEL_BASE_URL
      ? String(import.meta.env.VITE_TINYASR_MODEL_BASE_URL).trim()
      : "";
  if (!override) return TINYASR_DEFAULT_MODEL_BASE_URL;
  return override.endsWith("/") ? override : `${override}/`;
}

export const TINYASR_WASM_FILES = {
  relaxed: "/tinyasr/tinyasr-relaxed.wasm",
  standard: "/tinyasr/tinyasr.wasm",
};

export const TINYASR_AUX_FILES = {
  vad: { file: "silero_vad.onnx.gz", bytes: 1936861, label: "Silero VAD" },
  para: { file: "tinypar.tpar.gz", bytes: 714826, label: "Paragraph formatter (tinypar)" },
  lid: { file: "tinylid.bin.gz", bytes: 3877996, label: "Language detector (tinylid)" },
};

/**
 * Full official pack catalog (37 packs / 75+ languages & script/dialect variants).
 * Note: English is officially exposed only in `en-ru-uk.tzf.gz`.
 */
export const TINYASR_MODEL_PACKS = [
  { file: "en-ru-uk.tzf.gz", name: "English, Russian, Ukrainian", langs: ["en", "ru", "uk"], mb: 33.4 },
  { file: "en-es-it-pt.tzf.gz", name: "Spanish, Italian, Portuguese", langs: ["es", "it", "pt"], mb: 32.2 },
  { file: "uz.tzf.gz", name: "Uzbek", langs: ["uz-Latn", "uz-Latin-Russian", "uz-Cyrl"], mb: 34.2 },
  { file: "fa.tzf.gz", name: "Persian", langs: ["fa"], mb: 35.8 },
  { file: "en-km.tzf.gz", name: "Khmer", langs: ["km"], mb: 30.1 },
  {
    file: "ar.tzf.gz",
    name: "Arabic (standard + 11 dialects)",
    langs: [
      "ar",
      "ar-EG",
      "ar-Levantine",
      "ar-Gulf",
      "ar-IQ",
      "ar-MA",
      "ar-DZ",
      "ar-TN",
      "ar-LY",
      "ar-SD",
      "ar-YE",
      "ar-MR",
    ],
    mb: 31.3,
  },
  { file: "id-ms.tzf.gz", name: "Indonesian, Malay", langs: ["id", "ms"], mb: 31.3 },
  { file: "fr-de.tzf.gz", name: "French, German", langs: ["fr", "de"], mb: 32.3 },
  { file: "zh.tzf.gz", name: "Chinese (Simplified, Traditional)", langs: ["zh-Hans", "zh-Hant"], mb: 37.2 },
  { file: "tr-az.tzf.gz", name: "Turkish, Azerbaijani", langs: ["tr", "az"], mb: 31.3 },
  { file: "hi-mr-ur.tzf.gz", name: "Hindi, Marathi, Urdu", langs: ["hi", "hi-Deva", "mr", "mr-Deva", "ur"], mb: 31.8 },
  { file: "pl-cs-sk.tzf.gz", name: "Polish, Czech, Slovak", langs: ["pl", "cs", "sk"], mb: 31.8 },
  {
    file: "bg-sr-hr-bs-sl-mk.tzf.gz",
    name: "Bulgarian, Serbian, Croatian, Bosnian, Slovenian, Macedonian",
    langs: ["bg", "sr", "sr_latn", "hr", "bs", "sl", "mk"],
    mb: 35.8,
  },
  { file: "ko.tzf.gz", name: "Korean", langs: ["ko"], mb: 36.0 },
  { file: "vi.tzf.gz", name: "Vietnamese", langs: ["vi"], mb: 35.1 },
  {
    file: "nl-sv-no-da-is-af.tzf.gz",
    name: "Dutch, Swedish, Norwegian, Danish, Icelandic, Afrikaans",
    langs: ["nl", "sv", "no-Bokmål", "no-Nynorsk", "da", "is", "af"],
    mb: 36.5,
  },
  { file: "ja.tzf.gz", name: "Japanese (Standard, Hiragana, Katakana)", langs: ["ja", "ja-Hira", "ja-Kana"], mb: 37.0 },
  { file: "he.tzf.gz", name: "Hebrew", langs: ["he"], mb: 36.1 },
  { file: "kk-ky.tzf.gz", name: "Kazakh, Kyrgyz", langs: ["kk", "ky"], mb: 36.0 },
  { file: "th-lo.tzf.gz", name: "Thai, Lao", langs: ["th", "lo"], mb: 35.1 },
  { file: "my.tzf.gz", name: "Burmese", langs: ["my"], mb: 34.2 },
  {
    file: "gu-bn-pa-si-or-as.tzf.gz",
    name: "Gujarati, Bengali, Punjabi, Sinhala, Odia, Assamese",
    langs: ["gu", "bn", "pa", "si", "or", "as"],
    mb: 36.5,
  },
  { file: "ta-te-kn-ml.tzf.gz", name: "Tamil, Telugu, Kannada, Malayalam", langs: ["ta", "te", "kn", "ml"], mb: 37.0 },
  { file: "hu-fi-et.tzf.gz", name: "Hungarian, Finnish, Estonian", langs: ["hu", "fi", "et"], mb: 36.2 },
  { file: "ro-sq.tzf.gz", name: "Romanian, Albanian", langs: ["ro", "sq"], mb: 35.1 },
  { file: "el.tzf.gz", name: "Greek", langs: ["el"], mb: 34.2 },
  { file: "ka-hy.tzf.gz", name: "Georgian, Armenian", langs: ["ka", "hy"], mb: 35.1 },
  { file: "yue.tzf.gz", name: "Cantonese", langs: ["yue"], mb: 37.9 },
  { file: "lt-lv.tzf.gz", name: "Lithuanian, Latvian", langs: ["lt", "lv"], mb: 35.1 },
  { file: "ku.tzf.gz", name: "Kurdish (Kurmanji, Sorani)", langs: ["ku-Kurmanji", "ku-Sorani"], mb: 35.1 },
  { file: "tt-ba.tzf.gz", name: "Tatar, Bashkir", langs: ["tt", "ba"], mb: 36.0 },
  { file: "mn.tzf.gz", name: "Mongolian", langs: ["mn"], mb: 35.0 },
  { file: "tg.tzf.gz", name: "Tajik", langs: ["tg"], mb: 35.0 },
  { file: "tk.tzf.gz", name: "Turkmen", langs: ["tk"], mb: 35.0 },
  { file: "am.tzf.gz", name: "Amharic", langs: ["am"], mb: 35.0 },
  { file: "be.tzf.gz", name: "Belarusian", langs: ["be"], mb: 35.1 },
  { file: "bn.tzf.gz", name: "Bengali", langs: ["bn"], mb: 34.2 },
];

export const DEFAULT_PACK_FILE = "en-ru-uk.tzf.gz";
export const DEFAULT_LANGUAGE = "en";

export const LANGUAGE_LABELS = {
  en: "English",
  ru: "Русский",
  uk: "Українська",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  uz: "Oʻzbekcha",
  fa: "فارسی",
  km: "ខ្មែរ",
  ar: "العربية",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  fr: "Français",
  de: "Deutsch",
  zh: "中文",
  tr: "Türkçe",
  az: "Azərbaycan dili",
  hi: "हिन्दी",
  mr: "मराठी",
  ur: "اردو",
  pl: "Polski",
  cs: "Čeština",
  sk: "Slovenčina",
  bg: "Български",
  sr: "Српски",
  sr_latn: "Srpski (Latinica)",
  hr: "Hrvatski",
  bs: "Bosanski",
  sl: "Slovenščina",
  mk: "Македонски",
  gu: "ગુજરાતી",
  bn: "বাংলা",
  pa: "ਪੰਜਾਬੀ",
  si: "සිංහල",
  or: "ଓଡ଼ିଆ",
  as: "অসমীয়া",
  ta: "தமிழ்",
  te: "తెలుగు",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  hu: "Magyar",
  fi: "Suomi",
  et: "Eesti",
  ro: "Română",
  sq: "Shqip",
  el: "Ελληνικά",
  ka: "ქართული",
  hy: "Հայերեն",
  yue: "廣東話",
  lt: "Lietuvių",
  lv: "Latviešu",
  ku: "Kurdî",
  kmr: "Kurmancî",
  ckb: "کوردیی ناوەندی",
  tt: "Татарча",
  ba: "Башҡортса",
  mn: "Монгол",
  tg: "Тоҷикӣ",
  tk: "Türkmençe",
  am: "አማርኛ",
  be: "Беларуская",
};

/**
 * Maps tinylid output labels to the exact hosted pack filename.
 * Matches TinyASR's official MODEL_OF routing.
 */
export const TINYLID_MODEL_MAP = {
  en: "en-ru-uk.tzf.gz",
  ru: "en-ru-uk.tzf.gz",
  uk: "en-ru-uk.tzf.gz",
  es: "en-es-it-pt.tzf.gz",
  it: "en-es-it-pt.tzf.gz",
  pt: "en-es-it-pt.tzf.gz",
  uz: "uz.tzf.gz",
  fa: "fa.tzf.gz",
  km: "en-km.tzf.gz",
  id: "id-ms.tzf.gz",
  ms: "id-ms.tzf.gz",
  fr: "fr-de.tzf.gz",
  de: "fr-de.tzf.gz",
  zh: "zh.tzf.gz",
  tr: "tr-az.tzf.gz",
  az: "tr-az.tzf.gz",
  hi: "hi-mr-ur.tzf.gz",
  mr: "hi-mr-ur.tzf.gz",
  ur: "hi-mr-ur.tzf.gz",
  pl: "pl-cs-sk.tzf.gz",
  cs: "pl-cs-sk.tzf.gz",
  sk: "pl-cs-sk.tzf.gz",
  bg: "bg-sr-hr-bs-sl-mk.tzf.gz",
  sr: "bg-sr-hr-bs-sl-mk.tzf.gz",
  hr: "bg-sr-hr-bs-sl-mk.tzf.gz",
  bs: "bg-sr-hr-bs-sl-mk.tzf.gz",
  sl: "bg-sr-hr-bs-sl-mk.tzf.gz",
  mk: "bg-sr-hr-bs-sl-mk.tzf.gz",
  ko: "ko.tzf.gz",
  vi: "vi.tzf.gz",
  nl: "nl-sv-no-da-is-af.tzf.gz",
  sv: "nl-sv-no-da-is-af.tzf.gz",
  no: "nl-sv-no-da-is-af.tzf.gz",
  nn: "nl-sv-no-da-is-af.tzf.gz",
  da: "nl-sv-no-da-is-af.tzf.gz",
  is: "nl-sv-no-da-is-af.tzf.gz",
  af: "nl-sv-no-da-is-af.tzf.gz",
  ja: "ja.tzf.gz",
  he: "he.tzf.gz",
  kk: "kk-ky.tzf.gz",
  ky: "kk-ky.tzf.gz",
  gu: "gu-bn-pa-si-or-as.tzf.gz",
  bn: "gu-bn-pa-si-or-as.tzf.gz",
  pa: "gu-bn-pa-si-or-as.tzf.gz",
  si: "gu-bn-pa-si-or-as.tzf.gz",
  or: "gu-bn-pa-si-or-as.tzf.gz",
  as: "gu-bn-pa-si-or-as.tzf.gz",
  ta: "ta-te-kn-ml.tzf.gz",
  te: "ta-te-kn-ml.tzf.gz",
  kn: "ta-te-kn-ml.tzf.gz",
  ml: "ta-te-kn-ml.tzf.gz",
  hu: "hu-fi-et.tzf.gz",
  fi: "hu-fi-et.tzf.gz",
  et: "hu-fi-et.tzf.gz",
  ro: "ro-sq.tzf.gz",
  sq: "ro-sq.tzf.gz",
  el: "el.tzf.gz",
  ka: "ka-hy.tzf.gz",
  hy: "ka-hy.tzf.gz",
  lt: "lt-lv.tzf.gz",
  lv: "lt-lv.tzf.gz",
  kmr: "ku.tzf.gz",
  ckb: "ku.tzf.gz",
  ku: "ku.tzf.gz",
  tt: "tt-ba.tzf.gz",
  ba: "tt-ba.tzf.gz",
  mn: "mn.tzf.gz",
  tg: "tg.tzf.gz",
  tk: "tk.tzf.gz",
};

export const TINYLID_CODE_ALIASES = {
  nn: "no-Nynorsk",
  kmr: "ku-Kurmanji",
  ckb: "ku-Sorani",
};

/** Threshold schedule from TinyASR demo: [speechSeconds, minProbability]. */
export const TINYLID_SCHEDULE = [
  [1, 0.85],
  [2, 0.75],
  [5, 0.6],
  [10, 0.6],
  [20, 0.6],
];

export const TINYLID_STOP_MIN_PROB = 0.4;

export function getPackByFile(file) {
  return TINYASR_MODEL_PACKS.find((p) => p.file === file) || TINYASR_MODEL_PACKS[0];
}

export function getLanguageBase(tag) {
  return String(tag || "").split("-")[0].toLowerCase();
}

export function getLanguageLabel(tag) {
  if (!tag) return "";
  const base = getLanguageBase(tag);
  const parts = String(tag).split("-").slice(1);
  const name =
    LANGUAGE_LABELS[tag] ||
    LANGUAGE_LABELS[base] ||
    (() => {
      try {
        return new Intl.DisplayNames(["en"], { type: "language" }).of(base) || base;
      } catch {
        return base;
      }
    })();
  if (!parts.length) return name;
  return `${name} (${parts.join(", ")})`;
}

export function resolveLidLanguageCode(packFile, lidLabel) {
  const pack = getPackByFile(packFile);
  const mapped = TINYLID_CODE_ALIASES[lidLabel] || lidLabel;
  if (pack.langs.includes(mapped)) return mapped;
  const base = getLanguageBase(mapped);
  return pack.langs.find((l) => getLanguageBase(l) === base) || pack.langs[0];
}

export function getModelUrl(filename) {
  return `${getTinyAsrModelBaseUrl()}${filename}`;
}
