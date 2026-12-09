-- Migration 0006 — newsletter subscribers (idempotent, non-destructive)
-- Apply: wrangler d1 execute al-saifee-db --remote --file=src/db/migration-0006.sql

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id         TEXT PRIMARY KEY,
  email      TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_newsletter_created ON newsletter_subscribers(created_at);
