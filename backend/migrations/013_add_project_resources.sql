-- Migration: 013_add_project_resources.sql
-- Stores project document/link resources as JSONB array [{ id, title, url, added_at }].

ALTER TABLE projects
ADD COLUMN IF NOT EXISTS resources JSONB DEFAULT '[]'::jsonb;
