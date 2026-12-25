CREATE TABLE IF NOT EXISTS sync_snapshots (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  revision TEXT NOT NULL CHECK(length(revision)=36),
  iv TEXT NOT NULL CHECK(length(iv)=16),
  ciphertext TEXT NOT NULL CHECK(length(ciphertext) BETWEEN 24 AND 1400000),
  updated_at INTEGER NOT NULL
);
