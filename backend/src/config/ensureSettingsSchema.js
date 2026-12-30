const db = require("./database");

/**
 * Ensures idempotent workspace workflow and AI settings columns exist.
 * Never throws on startup so the server remains resilient if migrations
 * already ran or the DB user lacks DDL privileges.
 */
async function ensureSettingsSchema() {
  const statements = [
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS default_task_status VARCHAR(40) DEFAULT 'Todo'",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS issue_key_prefix VARCHAR(10) DEFAULT NULL",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS auto_archive_days INTEGER DEFAULT NULL",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS require_assignee BOOLEAN DEFAULT FALSE",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS require_due_date BOOLEAN DEFAULT FALSE",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS ai_default_access_mode VARCHAR(20) DEFAULT 'read_write'",
    "ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS agent_settings JSONB DEFAULT '{}'::jsonb",
  ];

  for (const sql of statements) {
    try {
      await db.query(sql);
    } catch (err) {
      console.warn(`[Schema] Skipped "${sql}":`, err.message);
    }
  }
}

module.exports = { ensureSettingsSchema };
