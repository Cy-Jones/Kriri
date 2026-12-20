const crypto = require("crypto");

const ENC_PREFIX = "enc:v1:";

function isEncryptedValue(value) {
  return typeof value === "string" && value.startsWith(ENC_PREFIX);
}

function parseEncryptionKey() {
  const raw = (process.env.AI_KEY_ENCRYPTION_KEY || "").trim();
  if (!raw) return null;

  // Support 64-char hex or base64 encoding of 32 bytes
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const buf = Buffer.from(raw, "base64");
  if (buf.length === 32) {
    return buf;
  }
  throw new Error(
    "AI_KEY_ENCRYPTION_KEY must be a 32-byte key encoded as base64 or 64-char hex",
  );
}

function encryptSecret(plaintext) {
  if (!plaintext || typeof plaintext !== "string") return null;
  const key = parseEncryptionKey();
  if (!key) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AI_KEY_ENCRYPTION_KEY is required in production to store custom API keys",
      );
    }
    console.warn(
      "[AI Key] AI_KEY_ENCRYPTION_KEY not set — storing custom API key in plaintext (local dev only).",
    );
    return plaintext;
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString("base64")}:${authTag.toString("base64")}:${ciphertext.toString("base64")}`;
}

function decryptSecret(stored) {
  if (!stored || typeof stored !== "string") return null;

  if (!isEncryptedValue(stored)) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[AI Key] Unencrypted custom API key found in production; treating as invalid until re-entered.",
      );
      return null;
    }
    return stored;
  }

  const key = parseEncryptionKey();
  if (!key) {
    console.warn(
      "[AI Key] AI_KEY_ENCRYPTION_KEY is missing; cannot decrypt stored custom API key.",
    );
    return null;
  }

  const payload = stored.slice(ENC_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    console.warn("[AI Key] Malformed encrypted API key payload.");
    return null;
  }

  try {
    const [ivB64, tagB64, ctB64] = parts;
    const iv = Buffer.from(ivB64, "base64");
    const authTag = Buffer.from(tagB64, "base64");
    const ciphertext = Buffer.from(ctB64, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch (err) {
    console.warn("[AI Key] Failed to decrypt stored custom API key:", err.message);
    return null;
  }
}

function maskSecret(plaintext) {
  if (!plaintext || typeof plaintext !== "string" || plaintext.length <= 5) {
    return null;
  }
  return `${plaintext.slice(0, 7)}••••••••${plaintext.slice(-4)}`;
}

module.exports = {
  ENC_PREFIX,
  isEncryptedValue,
  encryptSecret,
  decryptSecret,
  maskSecret,
};
