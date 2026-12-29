#!/usr/bin/env node
// Stop-gap comment moderation from the command line, until the OAuth-gated
// admin page lands. Run from the project root (where ./data lives):
//
//   node scripts/moderate-comments.mjs list            # show pending
//   node scripts/moderate-comments.mjs approve <id>    # publish one
//   node scripts/moderate-comments.mjs reject  <id>    # delete one (+ its image)
//
// Operates directly on data/comments.db via Node's built-in SQLite (Node 22.5+),
// so it needs no dependency. Run with the same node the app uses.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = join(process.cwd(), 'data');
const DB_PATH = join(DATA_DIR, 'comments.db');
const UPLOAD_DIR = join(DATA_DIR, 'comment-uploads');

if (!existsSync(DB_PATH)) {
  console.error(`No DB at ${DB_PATH}. Run this from the project root.`);
  process.exit(1);
}
const db = new DatabaseSync(DB_PATH);
const [cmd, idArg] = process.argv.slice(2);

function list() {
  const rows = db
    .prepare(
      `SELECT id, page_slug, author, body, image_file, created_at
       FROM comments WHERE approved = 0 ORDER BY created_at ASC`
    )
    .all();
  if (!rows.length) return console.log('No pending comments.');
  for (const r of rows) {
    console.log(`\n#${r.id}  /pages/${r.page_slug}  ${new Date(r.created_at).toISOString()}`);
    console.log(`  by: ${r.author || '(anonymous)'}${r.image_file ? `  [image: ${r.image_file}]` : ''}`);
    console.log(`  ${r.body.replace(/\n/g, '\n  ')}`);
  }
  console.log(`\n${rows.length} pending. approve/reject with: node scripts/moderate-comments.mjs approve <id>`);
}

function approve(id) {
  const info = db.prepare('UPDATE comments SET approved = 1 WHERE id = ? AND approved = 0').run(id);
  console.log(info.changes ? `Approved #${id}.` : `Nothing to approve for #${id}.`);
}

function reject(id) {
  const row = db.prepare('SELECT image_file FROM comments WHERE id = ?').get(id);
  if (row?.image_file) {
    try {
      unlinkSync(join(UPLOAD_DIR, row.image_file));
    } catch {}
  }
  const info = db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  console.log(info.changes ? `Deleted #${id}.` : `No comment #${id}.`);
}

if (cmd === 'list') list();
else if (cmd === 'approve' && idArg) approve(Number(idArg));
else if (cmd === 'reject' && idArg) reject(Number(idArg));
else {
  console.log('Usage: node scripts/moderate-comments.mjs <list|approve <id>|reject <id>>');
  process.exit(1);
}
