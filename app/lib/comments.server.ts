// Comments for /pages articles. Server-only (holds the DB handle); the
// `.server` suffix keeps it out of the client bundle.
//
// Storage is a single SQLite file under ./data at the project root (a gitignored
// dir — see data/.gitignore — so the DB survives `git pull` / `npm run build`
// with no env var). Uses Node's built-in node:sqlite (no native dependency).
//
// A comment's `body` is Markdown (rendered to safe HTML by markdown.server.ts
// on display; images are inline, uploaded via uploads.server.ts). Every comment
// lands UNAPPROVED (approved=0) and is invisible until a moderator approves it.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { MAX_BODY_CHARS, MAX_AUTHOR_CHARS } from './comments';

const DATA_DIR = join(process.cwd(), 'data');
const DB_PATH = join(DATA_DIR, 'comments.db');

let _db: DatabaseSync | null = null;
function db(): DatabaseSync {
  if (_db) return _db;
  mkdirSync(DATA_DIR, { recursive: true });
  const d = new DatabaseSync(DB_PATH);
  d.exec('PRAGMA journal_mode = WAL');
  d.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_slug TEXT NOT NULL,
      author TEXT,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      approved INTEGER NOT NULL DEFAULT 0,
      ip_hash TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_comments_slug ON comments(page_slug, approved, created_at);
  `);
  _db = d;
  return d;
}

// Stable per-install salt so stored IP hashes aren't a plain rainbow-table of
// the internet's IPs.
function ipSalt(): string {
  const p = join(DATA_DIR, 'ip-salt');
  mkdirSync(DATA_DIR, { recursive: true });
  if (existsSync(p)) return readFileSync(p, 'utf8');
  const s = randomBytes(16).toString('hex');
  writeFileSync(p, s, { mode: 0o600 });
  return s;
}
export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  return createHash('sha256').update(ipSalt() + ip).digest('hex').slice(0, 32);
}

export type PublicComment = { id: number; author: string | null; body: string; createdAt: number };

export function listApproved(slug: string): PublicComment[] {
  const rows = db()
    .prepare(
      `SELECT id, author, body, created_at FROM comments
       WHERE page_slug = ? AND approved = 1 ORDER BY created_at ASC`
    )
    .all(slug) as any[];
  return rows.map((r) => ({ id: r.id, author: r.author, body: r.body, createdAt: r.created_at }));
}

export type AddResult = { ok: true; id: number } | { ok: false; error: string };

export function addComment(input: {
  slug: string;
  author: string | null;
  body: string;
  ipHash: string | null;
}): AddResult {
  const body = (input.body ?? '').trim();
  if (!body) return { ok: false, error: 'Comment can’t be empty.' };
  if (body.length > MAX_BODY_CHARS) return { ok: false, error: 'Comment is too long.' };
  let author = (input.author ?? '').trim().replace(/\s+/g, ' ');
  if (author.length > MAX_AUTHOR_CHARS) author = author.slice(0, MAX_AUTHOR_CHARS);

  const info = db()
    .prepare(
      `INSERT INTO comments (page_slug, author, body, created_at, approved, ip_hash)
       VALUES (?, ?, ?, ?, 0, ?)`
    )
    .run(input.slug, author || null, body, Date.now(), input.ipHash);
  return { ok: true, id: Number(info.lastInsertRowid) };
}

// --- Moderation ---
export type PendingComment = { id: number; slug: string; author: string | null; body: string; createdAt: number };

export function listPending(): PendingComment[] {
  const rows = db()
    .prepare(
      `SELECT id, page_slug, author, body, created_at FROM comments
       WHERE approved = 0 ORDER BY created_at ASC`
    )
    .all() as any[];
  return rows.map((r) => ({ id: r.id, slug: r.page_slug, author: r.author, body: r.body, createdAt: r.created_at }));
}

export function approveComment(id: number): void {
  db().prepare(`UPDATE comments SET approved = 1 WHERE id = ?`).run(id);
}
export function deleteComment(id: number): void {
  db().prepare(`DELETE FROM comments WHERE id = ?`).run(id);
}
