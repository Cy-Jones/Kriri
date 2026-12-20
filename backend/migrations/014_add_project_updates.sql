-- Migration: 014_add_project_updates.sql
-- Stores project status updates and activity comments as JSONB array.

ALTER TABLE projects
ADD COLUMN IF NOT EXISTS updates JSONB DEFAULT '[]'::jsonb;
