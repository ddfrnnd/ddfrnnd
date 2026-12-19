-- Run once on your Cloudflare D1 database:
--   npx wrangler d1 execute ddfrnnd-drawboard --remote --file=./schema.sql
-- For local testing:
--   npx wrangler d1 execute ddfrnnd-drawboard --local --file=./schema.sql

CREATE TABLE IF NOT EXISTS drawings (
  id TEXT PRIMARY KEY,
  artist TEXT NOT NULL,
  paper INTEGER NOT NULL DEFAULT 2,
  strokes TEXT NOT NULL,
  owner_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_drawings_created_at ON drawings (created_at DESC);
