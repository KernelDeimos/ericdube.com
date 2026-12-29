// Inline comment-image uploads. Images are stored as standalone files under
// ./data/comment-uploads/ named by an unguessable random token, and referenced
// inline from a comment's Markdown (e.g. ![](/pages/comment-image/<token>.png)).
// Served by that capability URL (see routes/pages.comment-image.$name): the
// token is only ever exposed inside the comment, which stays hidden until
// approved, so an image isn't reachable publicly before approval in practice —
// though the URL itself is not approval-gated. Good enough for a low-traffic
// personal site; see the note to Eric.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { MAX_IMAGE_BYTES } from './comments';

const DATA_DIR = join(process.cwd(), 'data');
export const UPLOAD_DIR = join(DATA_DIR, 'comment-uploads');

// Accepted image types we can safely serve inline. SVG is excluded (script vector).
const IMAGE_TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', magic: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  'image/gif': { ext: 'gif', magic: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  'image/webp': {
    ext: 'webp',
    magic: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
};

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

export type StoreResult = { ok: true; name: string; url: string } | { ok: false; error: string };

export function storeUpload(bytes: Buffer, type: string): StoreResult {
  const spec = IMAGE_TYPES[type];
  if (!spec) return { ok: false, error: 'Images must be JPEG, PNG, GIF or WebP.' };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: 'Image is too large (max 6 MB).' };
  if (!spec.magic(bytes)) return { ok: false, error: 'That file doesn’t look like a real image.' };
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${randomBytes(18).toString('base64url')}.${spec.ext}`;
  writeFileSync(join(UPLOAD_DIR, name), bytes, { mode: 0o644 });
  return { ok: true, name, url: `/pages/comment-image/${name}` };
}

// Resolve a served filename to a path + content-type, with path-traversal
// protection (only our own token.ext shape is accepted).
const NAME_RE = /^[A-Za-z0-9_-]+\.(jpg|png|gif|webp)$/;
export function resolveUpload(name: string): { path: string; type: string } | null {
  if (!NAME_RE.test(name)) return null;
  const path = join(UPLOAD_DIR, name);
  if (!existsSync(path)) return null;
  const ext = name.slice(name.lastIndexOf('.') + 1);
  return { path, type: MIME_BY_EXT[ext] || 'application/octet-stream' };
}
