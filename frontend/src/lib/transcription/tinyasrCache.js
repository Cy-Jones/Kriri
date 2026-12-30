import { TINYASR_CACHE_NAME } from "./tinyasrCatalog.js";

/**
 * Decompresses gzip-compressed model bytes if magic header `0x1f 0x8b` is present.
 * Leaves plain buffers untouched (e.g. when a CDN already decoded Content-Encoding: gzip).
 */
export async function gunzipIfNeeded(buffer) {
  if (!buffer) return buffer;
  const bytes = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return buffer;
  }
  if (typeof DecompressionStream !== "function") {
    throw new Error("This browser does not support DecompressionStream('gzip').");
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

/**
 * Fetches a binary asset with Cache Storage persistence and streaming byte progress.
 * Returns `{ buffer, bytes, fromCache }` without uploading any user data.
 */
export async function fetchWithCacheAndProgress(
  url,
  { cacheName = TINYASR_CACHE_NAME, expectedBytes = 0, onProgress, signal } = {},
) {
  const canCache = typeof caches !== "undefined" && typeof caches.open === "function";
  let cache = null;
  if (canCache) {
    try {
      cache = await caches.open(cacheName);
      const cached = await cache.match(url);
      if (cached) {
        const buffer = await cached.arrayBuffer();
        onProgress?.({ loadedBytes: buffer.byteLength, totalBytes: buffer.byteLength, fromCache: true });
        return { buffer, bytes: buffer.byteLength, fromCache: true };
      }
    } catch {
      cache = null;
    }
  }

  const response = await fetch(url, { signal, credentials: "omit", mode: "cors" });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status} ${response.statusText}`);
  }

  const contentLength = Number(response.headers.get("content-length")) || expectedBytes || 0;
  let buffer;

  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks = [];
    let loadedBytes = 0;
    onProgress?.({ loadedBytes: 0, totalBytes: contentLength, fromCache: false });
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loadedBytes += value.byteLength;
      onProgress?.({ loadedBytes, totalBytes: contentLength || loadedBytes, fromCache: false });
    }
    const merged = new Uint8Array(loadedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onProgress?.({ loadedBytes: buffer.byteLength, totalBytes: buffer.byteLength, fromCache: false });
  }

  if (cache) {
    try {
      await cache.put(
        url,
        new Response(buffer.slice(0), {
          headers: {
            "Content-Type": response.headers.get("content-type") || "application/octet-stream",
            "Content-Length": String(buffer.byteLength),
          },
        }),
      );
    } catch {
      // Cache quota exceeded or private browsing mode: continue using in-memory buffer
    }
  }

  return { buffer, bytes: buffer.byteLength, fromCache: false };
}

export async function getTinyAsrCacheSummary(cacheName = TINYASR_CACHE_NAME) {
  if (typeof caches === "undefined" || typeof caches.open !== "function") {
    return { supported: false, entries: [], totalBytes: 0 };
  }
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    const entries = [];
    let totalBytes = 0;
    for (const req of keys) {
      const res = await cache.match(req);
      let bytes = Number(res?.headers.get("content-length")) || 0;
      if (!bytes && res) {
        const ab = await res.arrayBuffer();
        bytes = ab.byteLength;
      }
      totalBytes += bytes;
      entries.push({
        url: req.url,
        name: req.url.split("/").pop() || req.url,
        bytes,
      });
    }
    return { supported: true, entries, totalBytes };
  } catch {
    return { supported: false, entries: [], totalBytes: 0 };
  }
}

export async function clearTinyAsrCache(cacheName = TINYASR_CACHE_NAME) {
  if (typeof caches === "undefined" || typeof caches.delete !== "function") {
    return false;
  }
  return caches.delete(cacheName);
}
