import { DatabaseSync } from 'node:sqlite';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(join(__dirname, 'leads.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id          TEXT PRIMARY KEY,
    date        TEXT NOT NULL,
    author      TEXT NOT NULL,
    subreddit   TEXT NOT NULL,
    permalink   TEXT NOT NULL UNIQUE,
    snippet     TEXT DEFAULT '',
    product     TEXT NOT NULL,
    product_key TEXT NOT NULL DEFAULT '',
    type        TEXT NOT NULL DEFAULT 'post',
    score       INTEGER DEFAULT 0,
    status      TEXT NOT NULL DEFAULT 'saved',
    notes       TEXT DEFAULT '',
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);

export default db;
