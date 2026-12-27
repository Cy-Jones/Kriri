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

// Matches Version 2 Pricing allowance (250 MB per user), overridable via USER_STORAGE_QUOTA_MB.
const DEFAULT_USER_STORAGE_QUOTA_BYTES = 250 * 1024 * 1024;

function getUserStorageQuotaBytes() {
  const raw = process.env.USER_STORAGE_QUOTA_MB;
  if (raw !== undefined && raw !== "") {
    const mb = Number(raw);
    if (Number.isFinite(mb) && mb > 0) {
      return Math.floor(mb * 1024 * 1024);
    }
  }
  return DEFAULT_USER_STORAGE_QUOTA_BYTES;
}

function estimateDataUrlBytes(value) {
  if (!value || typeof value !== "string") return 0;
  const match = value.match(/^data:[^;,]+;base64,(.+)$/i);
  if (!match) return 0;
  const payload = match[1].replace(/\s+/g, "");
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

async function getUserStorageUsageBytes(db, userId) {
  if (!userId && userId !== 0) return 0;
  const userIdText = String(userId);

  const [resRows, logoRows] = await Promise.all([
    db.query(
      `SELECT COALESCE(SUM(
         CASE
           WHEN (elem->>'size_bytes') ~ '^[0-9]+$' THEN (elem->>'size_bytes')::bigint
           ELSE 0
         END
       ), 0)::bigint AS used_bytes,
       ARRAY_REMOVE(ARRAY_AGG(
         CASE
           WHEN (elem->>'size_bytes') IS NULL AND (elem->>'url') LIKE 'data:%'
             THEN elem->>'url'
           ELSE NULL
         END
       ), NULL) AS legacy_data_urls
       FROM projects p
       JOIN workspaces w ON w.id = p.workspace_id
       CROSS JOIN LATERAL jsonb_array_elements(
         CASE WHEN jsonb_typeof(p.resources) = 'array' THEN p.resources ELSE '[]'::jsonb END
       ) AS elem
       WHERE elem->>'kind' = 'file'
         AND (
           elem->>'uploaded_by' = $1
           OR (elem->>'uploaded_by' IS NULL AND w.owner_id::text = $1)
         )`,
      [userIdText],
    ),
    db.query(
      `SELECT logo_url FROM workspaces WHERE owner_id::text = $1 AND logo_url LIKE 'data:%'`,
      [userIdText],
    ),
  ]);

  let total = Number(resRows.rows?.[0]?.used_bytes || 0);
  const legacyUrls = resRows.rows?.[0]?.legacy_data_urls;
  if (Array.isArray(legacyUrls)) {
    for (const url of legacyUrls) total += estimateDataUrlBytes(url);
  }
  for (const row of logoRows.rows || []) {
    total += estimateDataUrlBytes(row.logo_url);
  }
  return total;
}

async function checkUserStorageQuota(
  db,
  { userId, incomingBytes = 0, replacedBytes = 0 },
) {
  const quotaBytes = getUserStorageQuotaBytes();
  const usedBytes = await getUserStorageUsageBytes(db, userId);
  const effectiveUsed = Math.max(0, usedBytes - Math.max(0, replacedBytes));
  const nextBytes = effectiveUsed + Math.max(0, incomingBytes);
  return {
    allowed: nextBytes <= quotaBytes,
    usedBytes,
    effectiveUsed,
    quotaBytes,
    incomingBytes: Math.max(0, incomingBytes),
    nextBytes,
    remainingBytes: Math.max(0, quotaBytes - effectiveUsed),
  };
}

function buildQuotaExceededPayload(quota) {
  const quotaMb = Math.round((quota.quotaBytes / (1024 * 1024)) * 10) / 10;
  return {
    error: `Storage limit reached (${quotaMb} MB per user). Delete unused files to free up space.`,
    code: "STORAGE_QUOTA_EXCEEDED",
    used_bytes: quota.usedBytes,
    quota_bytes: quota.quotaBytes,
    incoming_bytes: quota.incomingBytes,
  };
}

module.exports = {
  isStorageConfigured,
  uploadBuffer,
  deleteObject,
  extractKeyFromPublicUrl,
  DEFAULT_USER_STORAGE_QUOTA_BYTES,
  getUserStorageQuotaBytes,
  estimateDataUrlBytes,
  getUserStorageUsageBytes,
  checkUserStorageQuota,
  buildQuotaExceededPayload,
};
