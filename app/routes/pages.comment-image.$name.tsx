// Serves an inline comment image by its capability filename (token.ext).
// Resource route — loader returns raw bytes, no component.
import type { Route } from './+types/pages.comment-image.$name';
import { resolveUpload } from '~/lib/uploads.server';
import { readFileSync } from 'node:fs';

export async function loader({ params }: Route.LoaderArgs) {
  const found = resolveUpload(params.name);
  if (!found) throw new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(readFileSync(found.path)), {
    status: 200,
    headers: {
      'Content-Type': found.type,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
