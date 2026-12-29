// Comments for /pages articles. Server-only (holds the DB handle + filesystem
// paths); the `.server` suffix keeps it out of the client bundle.
//
// Storage is a single SQLite file plus an uploads dir, both under ./data at the
// project root. That directory is gitignored (keeps its contents out of the
// repo but preserves the dir), so the DB and images survive `git pull` and
// `npm run build` with no env var or external config — see data/.gitignore.
//
// Every comment lands UNAPPROVED (approved=0) and is invisible until a
// moderator approves it, so uploaded images are never served to the public
// before a human has looked at them.

// Node's built-in SQLite (node:sqlite, Node 22.5+) — no native dependency, so
// deploys never touch node-gyp/Python. API mirrors better-sqlite3's sync shape.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { MAX_IMAGE_BYTES, MAX_BODY_CHARS, MAX_AUTHOR_CHARS } from './comments';

const DATA_DIR = join(process.cwd(), 'data');
const DB_PATH = join(DATA_DIR, 'comments.db');
export const UPLOAD_DIR = join(DATA_DIR, 'comment-uploads');

// Image types we accept and can safely serve inline. SVG is deliberately
// excluded — it can carry script and would be an XSS vector when served from
// our own origin.
const IMAGE_TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', magic: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  'image/gif': { ext: 'gif', magic: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  'image/webp': {
    ext: 'webp',
    magic: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
};

let _db: DatabaseSync | null = null;
function db(): DatabaseSync {
  if (_db) return _db;
  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const d = new DatabaseSync(DB_PATH);
  d.exec('PRAGMA journal_mode = WAL');
  d.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_slug TEXT NOT NULL,
      author TEXT,
      body TEXT NOT NULL,
      image_file TEXT,
      image_type TEXT,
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
// the internet's IPs. Generated once into data/, gitignored like everything here.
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

export type PublicComment = {
  id: number;
  author: string | null;
  body: string;
  createdAt: number;
  hasImage: boolean;
};

export function listApproved(slug: string): PublicComment[] {
  const rows = db()
    .prepare(
      `SELECT id, author, body, image_file, created_at FROM comments
       WHERE page_slug = ? AND approved = 1 ORDER BY created_at ASC`
    )
    .all(slug) as any[];
  return rows.map((r) => ({
    id: r.id,
    author: r.author,
    body: r.body,
    createdAt: r.created_at,
    hasImage: !!r.image_file,
  }));
}

export type NewComment = {
  slug: string;
  author: string | null;
  body: string;
  ipHash: string | null;
  image: { bytes: Buffer; type: string } | null;
};

export type AddResult = { ok: true; id: number } | { ok: false; error: string };

export function addComment(input: NewComment): AddResult {
  const body = (input.body ?? '').trim();
  if (!body) return { ok: false, error: 'Comment can’t be empty.' };
  if (body.length > MAX_BODY_CHARS) return { ok: false, error: 'Comment is too long.' };
  let author = (input.author ?? '').trim().replace(/\s+/g, ' ');
  if (author.length > MAX_AUTHOR_CHARS) author = author.slice(0, MAX_AUTHOR_CHARS);

  let imageFile: string | null = null;
  let imageType: string | null = null;
  if (input.image) {
    const spec = IMAGE_TYPES[input.image.type];
    if (!spec) return { ok: false, error: 'Images must be JPEG, PNG, GIF or WebP.' };
    if (input.image.bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: 'Image is too large (max 6 MB).' };
    if (!spec.magic(input.image.bytes)) return { ok: false, error: 'That file doesn’t look like a real image.' };
    imageType = input.image.type;
    // name is filled in after we know the row id, below
    imageFile = spec.ext;
  }

  const now = Date.now();
  const info = db()
    .prepare(
      `INSERT INTO comments (page_slug, author, body, image_file, image_type, created_at, approved, ip_hash)
       VALUES (?, ?, ?, NULL, ?, ?, 0, ?)`
    )
    .run(input.slug, author || null, body, imageType, now, input.ipHash);
  const id = Number(info.lastInsertRowid);

  if (input.image && imageFile) {
    const name = `${id}.${imageFile}`;
    writeFileSync(join(UPLOAD_DIR, name), input.image.bytes, { mode: 0o644 });
    db().prepare(`UPDATE comments SET image_file = ? WHERE id = ?`).run(name, id);
  }
  return { ok: true, id };
}

// Image bytes for an APPROVED comment, or null. Used by the serving route.
export function getApprovedImage(id: number): { bytes: Buffer; type: string } | null {
  const row = db()
    .prepare(`SELECT image_file, image_type FROM comments WHERE id = ? AND approved = 1`)
    .get(id) as any;
  if (!row || !row.image_file) return null;
  const path = join(UPLOAD_DIR, row.image_file);
  if (!existsSync(path)) return null;
  return { bytes: readFileSync(path), type: row.image_type || 'application/octet-stream' };
}

// Image bytes for ANY comment regardless of approval — admin-only (the
// moderation route gates this), so a moderator can preview before approving.
export function getAnyImage(id: number): { bytes: Buffer; type: string } | null {
  const row = db().prepare(`SELECT image_file, image_type FROM comments WHERE id = ?`).get(id) as any;
  if (!row || !row.image_file) return null;
  const path = join(UPLOAD_DIR, row.image_file);
  if (!existsSync(path)) return null;
  return { bytes: readFileSync(path), type: row.image_type || 'application/octet-stream' };
}

// --- Moderation (used by the gated admin, and the stop-gap CLI) ---

export type PendingComment = {
  id: number;
  slug: string;
  author: string | null;
  body: string;
  createdAt: number;
  image: string | null;
};

export function listPending(): PendingComment[] {
  const rows = db()
    .prepare(
      `SELECT id, page_slug, author, body, image_file, created_at FROM comments
       WHERE approved = 0 ORDER BY created_at ASC`
    )
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    slug: r.page_slug,
    author: r.author,
    body: r.body,
    createdAt: r.created_at,
    image: r.image_file,
  }));
}

export function approveComment(id: number): void {
  db().prepare(`UPDATE comments SET approved = 1 WHERE id = ?`).run(id);
}

export function deleteComment(id: number): void {
  const row = db().prepare(`SELECT image_file FROM comments WHERE id = ?`).get(id) as any;
  if (row?.image_file) {
    try {
      unlinkSync(join(UPLOAD_DIR, row.image_file));
    } catch {
      /* already gone */
    }
  }
  db().prepare(`DELETE FROM comments WHERE id = ?`).run(id);
}
