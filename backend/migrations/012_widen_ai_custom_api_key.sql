-- Migration: 012_widen_ai_custom_api_key.sql
-- Widens ai_model_configs.custom_api_key to TEXT so AES-256-GCM encrypted payloads fit safely.

ALTER TABLE ai_model_configs
ALTER COLUMN custom_api_key TYPE TEXT;
