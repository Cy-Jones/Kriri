const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");

let cachedClient = null;
let cachedEndpoint = null;

function getR2Config() {
  const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "").trim();
  const publicBaseUrl = (process.env.R2_PUBLIC_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "");

  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

function isStorageConfigured() {
  const { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl } =
    getR2Config();
  return Boolean(
    accountId && accessKeyId && secretAccessKey && bucket && publicBaseUrl,
  );
}

function getClient() {
  const { accountId, accessKeyId, secretAccessKey } = getR2Config();
  const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
  if (!cachedClient || cachedEndpoint !== endpoint) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });
    cachedEndpoint = endpoint;
  }
  return cachedClient;
}

function validateKey(key) {
  if (!key || typeof key !== "string") {
    throw new Error("Storage key must be a non-empty string");
  }
  if (key.startsWith("/") || key.includes("..")) {
    throw new Error("Invalid storage key");
  }
}

async function uploadBuffer({ key, buffer, contentType, cacheControl, contentDisposition }) {
  validateKey(key);
  const { bucket, publicBaseUrl } = getR2Config();
  if (!isStorageConfigured()) {
    throw new Error("Cloudflare R2 storage is not configured");
  }

  const client = getClient();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ...(cacheControl ? { CacheControl: cacheControl } : {}),
      ...(contentDisposition ? { ContentDisposition: contentDisposition } : {}),
    }),
  );

  return `${publicBaseUrl}/${key}`;
}

async function deleteObject(key) {
  try {
    validateKey(key);
    if (!isStorageConfigured()) return;
    const { bucket } = getR2Config();
    const client = getClient();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
  } catch (err) {
    console.warn("[Storage] Best-effort delete failed:", err.message);
  }
}

function extractKeyFromPublicUrl(url) {
  if (!url || typeof url !== "string") return null;
  const { publicBaseUrl } = getR2Config();
  if (!publicBaseUrl) return null;
  const prefix = `${publicBaseUrl}/`;
  if (!url.startsWith(prefix)) return null;
  const key = url.slice(prefix.length).split("?")[0];
  if (!key || key.startsWith("/") || key.includes("..")) return null;
  return key;
}

module.exports = {
  isStorageConfigured,
  uploadBuffer,
  deleteObject,
  extractKeyFromPublicUrl,
};
