const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const storage = require("../src/services/storage.service");
const projectController = require("../src/controllers/project.controller");
const workspaceController = require("../src/controllers/workspace.controller");
const db = require("../src/config/database");

const origEnvQuota = process.env.USER_STORAGE_QUOTA_MB;
const origQuery = db.query;

function makeMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

afterEach(() => {
  if (origEnvQuota === undefined) delete process.env.USER_STORAGE_QUOTA_MB;
  else process.env.USER_STORAGE_QUOTA_MB = origEnvQuota;
  db.query = origQuery;
});

describe("Per-User Storage Quota (250 MB default)", () => {
  it("defaults to 250 MB and respects USER_STORAGE_QUOTA_MB override", () => {
    delete process.env.USER_STORAGE_QUOTA_MB;
    assert.equal(storage.DEFAULT_USER_STORAGE_QUOTA_BYTES, 250 * 1024 * 1024);
    assert.equal(storage.getUserStorageQuotaBytes(), 250 * 1024 * 1024);

    process.env.USER_STORAGE_QUOTA_MB = "100";
    assert.equal(storage.getUserStorageQuotaBytes(), 100 * 1024 * 1024);

    process.env.USER_STORAGE_QUOTA_MB = "-5";
    assert.equal(storage.getUserStorageQuotaBytes(), 250 * 1024 * 1024);
  });

  it("estimates decoded byte length of base64 data URIs accurately", () => {
    const buf = Buffer.from("hello kriri storage", "utf8");
    const dataUrl = `data:text/plain;base64,${buf.toString("base64")}`;
    assert.equal(storage.estimateDataUrlBytes(dataUrl), buf.length);
    assert.equal(storage.estimateDataUrlBytes("https://cdn.kriri.app/file.pdf"), 0);
    assert.equal(storage.estimateDataUrlBytes(null), 0);
  });

  it("computes usage across attributed resources, legacy data URLs, and owned logos", async () => {
    const logoBuf = Buffer.alloc(128, 1);
    const legacyBuf = Buffer.alloc(64, 2);
    const mockDb = {
      calls: [],
      async query(sql, params) {
        this.calls.push({ sql, params });
        if (sql.includes("FROM projects p")) {
          return {
            rows: [
              {
                used_bytes: "1000",
                legacy_data_urls: [`data:application/pdf;base64,${legacyBuf.toString("base64")}`],
              },
            ],
          };
        }
        return {
          rows: [{ logo_url: `data:image/png;base64,${logoBuf.toString("base64")}` }],
        };
      },
    };

    const used = await storage.getUserStorageUsageBytes(mockDb, 42);
    assert.equal(used, 1000 + legacyBuf.length + logoBuf.length);
    assert.equal(mockDb.calls[0].params[0], "42");
  });

  it("enforces exact boundary and subtracts replaced bytes", async () => {
    delete process.env.USER_STORAGE_QUOTA_MB;
    const quota = 250 * 1024 * 1024;
    const mockDb = {
      async query(sql) {
        if (sql.includes("FROM projects p")) {
          return { rows: [{ used_bytes: String(quota - 100), legacy_data_urls: [] }] };
        }
        return { rows: [] };
      },
    };

    const okExact = await storage.checkUserStorageQuota(mockDb, { userId: 7, incomingBytes: 100 });
    assert.equal(okExact.allowed, true);
    assert.equal(okExact.nextBytes, quota);

    const over = await storage.checkUserStorageQuota(mockDb, { userId: 7, incomingBytes: 101 });
    assert.equal(over.allowed, false);
    const payload = storage.buildQuotaExceededPayload(over);
    assert.equal(payload.code, "STORAGE_QUOTA_EXCEEDED");
    assert.match(payload.error, /250 MB per user/);

    const replaced = await storage.checkUserStorageQuota(mockDb, {
      userId: 7,
      incomingBytes: 150,
      replacedBytes: 50,
    });
    assert.equal(replaced.allowed, true);
    assert.equal(replaced.nextBytes, quota);
  });

  it("uploadProjectResource rejects over-quota uploads with HTTP 413", async () => {
    delete process.env.USER_STORAGE_QUOTA_MB;
    const quota = 250 * 1024 * 1024;
    db.query = async (sql) => {
      if (sql.startsWith("SELECT id, resources FROM projects")) {
        return { rows: [{ id: 11, resources: [] }] };
      }
      if (sql.includes("FROM projects p")) {
        return { rows: [{ used_bytes: String(quota - 10), legacy_data_urls: [] }] };
      }
      return { rows: [] };
    };

    const data = Buffer.alloc(64, 3).toString("base64");
    const req = {
      params: { id: "11" },
      workspace: { id: 1, owner_id: 9 },
      user: { id: 9 },
      body: { fileName: "spec.pdf", dataUrl: `data:application/pdf;base64,${data}` },
    };
    const res = makeMockRes();
    await projectController.uploadProjectResource(req, res);

    assert.equal(res.statusCode, 413);
    assert.equal(res.body.code, "STORAGE_QUOTA_EXCEEDED");
    assert.equal(res.body.quota_bytes, quota);
  });

  it("uploadProjectResource tags uploaded_by and returns storage usage summary", async () => {
    delete process.env.USER_STORAGE_QUOTA_MB;
    db.query = async (sql) => {
      if (sql.startsWith("SELECT id, resources FROM projects")) {
        return { rows: [{ id: 11, resources: [] }] };
      }
      if (sql.includes("FROM projects p")) {
        return { rows: [{ used_bytes: "500", legacy_data_urls: [] }] };
      }
      if (sql.startsWith("UPDATE projects SET resources")) {
        return { rows: [] };
      }
      return { rows: [] };
    };

    const fileBuf = Buffer.from("# Notes", "utf8");
    const req = {
      params: { id: "11" },
      workspace: { id: 1, owner_id: 9 },
      user: { id: 42 },
      body: { fileName: "notes.md", dataUrl: `data:text/markdown;base64,${fileBuf.toString("base64")}` },
    };
    const res = makeMockRes();
    await projectController.uploadProjectResource(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.resource.uploaded_by, 42);
    assert.equal(res.body.resource.size_bytes, fileBuf.length);
    assert.equal(res.body.storage.used_bytes, 500 + fileBuf.length);
    assert.equal(res.body.storage.quota_bytes, 250 * 1024 * 1024);
  });

  it("uploadWorkspaceLogo rejects over-quota uploads with HTTP 413", async () => {
    delete process.env.USER_STORAGE_QUOTA_MB;
    const quota = 250 * 1024 * 1024;
    db.query = async (sql) => {
      if (sql.startsWith("SELECT logo_url FROM workspaces WHERE id")) {
        return { rows: [{ logo_url: null }] };
      }
      if (sql.includes("FROM projects p")) {
        return { rows: [{ used_bytes: String(quota - 10), legacy_data_urls: [] }] };
      }
      return { rows: [] };
    };

    const data = Buffer.alloc(64, 5).toString("base64");
    const req = {
      workspace: { id: 1, owner_id: 9 },
      user: { id: 9 },
      body: { image: `data:image/png;base64,${data}` },
    };
    const res = makeMockRes();
    await workspaceController.uploadWorkspaceLogo(req, res);

    assert.equal(res.statusCode, 413);
    assert.equal(res.body.code, "STORAGE_QUOTA_EXCEEDED");
  });
});
