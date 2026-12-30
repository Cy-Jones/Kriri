import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import {
  DEFAULT_LANGUAGE,
  DEFAULT_PACK_FILE,
  TINYASR_MODEL_PACKS,
  TINYLID_MODEL_MAP,
  getModelUrl,
  resolveLidLanguageCode,
} from "../src/lib/transcription/tinyasrCatalog.js";
import { gunzipIfNeeded } from "../src/lib/transcription/tinyasrCache.js";
import {
  CHUNK_SAMPLES,
  createResamplerState,
  processPcmBlock,
} from "../src/lib/transcription/resamplePcm.js";
import {
  extractSpeechFrames,
  formatTinyAsrWords,
  mergeTranscriptIntoDraft,
} from "../src/lib/transcription/formatTranscript.js";
import {
  detectTranscriptionCapability,
  supportsWasmSimd,
} from "../src/lib/transcription/webSpeechFallback.js";

test("TinyASR catalog Integrity: default en uses en-ru-uk and all tinylid mappings exist", () => {
  assert.equal(DEFAULT_PACK_FILE, "en-ru-uk.tzf.gz");
  assert.equal(DEFAULT_LANGUAGE, "en");
  assert.ok(TINYASR_MODEL_PACKS.length >= 37);

  const fileSet = new Set(TINYASR_MODEL_PACKS.map((p) => p.file));
  for (const pack of TINYASR_MODEL_PACKS) {
    assert.ok(pack.file.endsWith(".tzf.gz"), `Expected .tzf.gz suffix for ${pack.file}`);
    assert.ok(pack.langs.length > 0, `Expected non-empty langs for ${pack.file}`);
  }

  for (const [lidCode, targetFile] of Object.entries(TINYLID_MODEL_MAP)) {
    assert.ok(fileSet.has(targetFile), `TINYLID_MODEL_MAP[${lidCode}] -> ${targetFile} missing`);
  }

  assert.equal(resolveLidLanguageCode("ku.tzf.gz", "kmr"), "ku-Kurmanji");
  assert.equal(resolveLidLanguageCode("nl-sv-no-da-is-af.tzf.gz", "nn"), "no-Nynorsk");
  assert.ok(getModelUrl("en-ru-uk.tzf.gz").includes("0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239"));
});

test("Resampler converts 48 kHz and 44.1 kHz mono PCM into exact 640-sample 16 kHz chunks", () => {
  for (const rate of [48000, 44100]) {
    const state = createResamplerState(rate, 16000);
    const input = new Float32Array(rate); // 1 second
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin((2 * Math.PI * 440 * i) / rate) * 0.5;
    }
    const produced = [];
    let lastRms = 0;
    for (let off = 0; off < input.length; off += 128) {
      const res = processPcmBlock(state, input.subarray(off, Math.min(off + 128, input.length)));
      produced.push(...res.chunks);
      lastRms = res.rms;
    }
    assert.ok(lastRms > 0.25 && lastRms < 0.45, `Unexpected RMS ${lastRms} for ${rate} Hz`);
    for (const chunk of produced) {
      assert.equal(chunk.length, CHUNK_SAMPLES);
    }
    const totalOut = produced.length * CHUNK_SAMPLES;
    assert.ok(totalOut >= 15360 && totalOut <= 16000, `Unexpected resampled count ${totalOut} for ${rate} Hz`);
  }
});

test("gunzipIfNeeded decompresses gzip buffers and passes raw buffers through", async () => {
  const payload = new TextEncoder().encode("tinyasr-model-check-12345");
  const compressed = gzipSync(payload);
  const unpacked = await gunzipIfNeeded(
    compressed.buffer.slice(compressed.byteOffset, compressed.byteOffset + compressed.byteLength),
  );
  assert.equal(new TextDecoder().decode(unpacked), "tinyasr-model-check-12345");

  const plainCopy = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
  const untouched = await gunzipIfNeeded(plainCopy);
  assert.equal(new TextDecoder().decode(untouched), "tinyasr-model-check-12345");
});

test("formatTinyAsrWords and mergeTranscriptIntoDraft preserve join tokens, paragraphs, and mentions", () => {
  const formatted = formatTinyAsrWords([
    { text: "Hello" },
    { text: "world." },
    { text: "\n\n", join: true },
    { text: "Next" },
    { text: "line" },
    { text: "!", join: true },
  ]);
  assert.equal(formatted, "Hello world.\n\nNext line!");

  const baseWithMention = "/plan [@Cyrus Jones](member:1)";
  assert.equal(
    mergeTranscriptIntoDraft(baseWithMention, "Check the Q4 launch timeline."),
    "/plan [@Cyrus Jones](member:1) Check the Q4 launch timeline.",
  );
  assert.equal(mergeTranscriptIntoDraft("", "  Hello  "), "Hello");
  assert.equal(mergeTranscriptIntoDraft("Keep this", ""), "Keep this");
});

test("extractSpeechFrames filters silence and keeps voiced frames", () => {
  const silence = new Float32Array(16000); // 1s silence
  const voice = new Float32Array(16000);
  for (let i = 0; i < voice.length; i++) {
    voice[i] = Math.sin((2 * Math.PI * 220 * i) / 16000) * 0.25;
  }
  const { pcm, speechSec } = extractSpeechFrames([silence, voice, silence]);
  assert.ok(speechSec >= 0.9 && speechSec <= 1.6, `Expected voiced window around 1s, got ${speechSec}`);
  assert.ok(pcm.length > 0 && pcm.length < 48000);
});

test("Capability fallback chain degrades cleanly from TinyASR -> Web Speech -> none", () => {
  assert.equal(typeof supportsWasmSimd(), "boolean");
  assert.equal(detectTranscriptionCapability({ forceMode: "none", win: {} }), "none");
  assert.equal(
    detectTranscriptionCapability({
      forceMode: "webspeech",
      win: { SpeechRecognition: function MockSR() {} },
    }),
    "webspeech",
  );
  assert.equal(
    detectTranscriptionCapability({ forceMode: "webspeech", win: {} }),
    "none",
  );
  assert.equal(
    detectTranscriptionCapability({
      forceMode: "auto",
      win: { SpeechRecognition: function MockSR() {} },
    }),
    "webspeech",
  );
  assert.equal(detectTranscriptionCapability({ forceMode: "auto", win: {} }), "none");
});

test("Apache 2.0 LICENSE and upstream attributions are present in repo", () => {
  const root = path.resolve(import.meta.dirname, "../..");
  const license = fs.readFileSync(path.join(root, "frontend/public/tinyasr/LICENSE"), "utf8");
  const notices = fs.readFileSync(path.join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
  const attr = fs.readFileSync(path.join(root, "frontend/public/tinyasr/ATTRIBUTION.txt"), "utf8");

  assert.ok(license.includes("Apache License"));
  assert.ok(license.includes("Version 2.0"));
  assert.ok(!license.includes("GNU GENERAL PUBLIC LICENSE"));
  assert.ok(notices.includes("c2e03f26442ab2e4b9e14c3919a85eede2f86d84"));
  assert.ok(notices.includes("YODAS v3"));
  assert.ok(notices.includes("Silero VAD"));
  assert.ok(notices.includes("kotib.ai"));
  assert.ok(attr.includes("0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239"));
});

test("Agent voice wiring stays lazy, private (no analytics), and never auto-sends", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const promptInput = fs.readFileSync(path.join(root, "src/components/ai/KririPromptInput.jsx"), "utf8");
  const micBtn = fs.readFileSync(path.join(root, "src/components/ai/VoiceDictationButton.jsx"), "utf8");
  const langMenu = fs.readFileSync(path.join(root, "src/components/ai/VoiceLanguageMenu.jsx"), "utf8");
  const hook = fs.readFileSync(path.join(root, "src/hooks/useOnDeviceTranscription.js"), "utf8");

  assert.ok(promptInput.includes('lazy(() => import("./VoiceDictationButton"))'));
  assert.ok(promptInput.includes('lazy(() => import("./VoiceLanguageMenu"))'));
  assert.ok(!micBtn.includes("onSubmit"), "VoiceDictationButton must never auto-submit");
  for (const [name, src] of [
    ["VoiceDictationButton.jsx", micBtn],
    ["VoiceLanguageMenu.jsx", langMenu],
    ["useOnDeviceTranscription.js", hook],
  ]) {
    assert.ok(!/posthog|trackAsync|trackEvent/i.test(src), `${name} must not emit analytics on audio/transcripts`);
  }
});
