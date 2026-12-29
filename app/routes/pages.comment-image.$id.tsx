// Serves an uploaded comment image — but only for an APPROVED comment, so
// nothing a visitor uploaded is public before a moderator has seen it. Resource
// route: the loader returns a raw Response, there is no component.
import type { Route } from './+types/pages.comment-image.$id';
import { getApprovedImage } from '~/lib/comments.server';

export async function loader({ params }: Route.LoaderArgs) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw new Response('Not found', { status: 404 });
  const img = getApprovedImage(id);
  if (!img) throw new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(img.bytes), {
    status: 200,
    headers: {
      'Content-Type': img.type,
      // Never let the browser sniff this into HTML, and serve it as a download-
      // safe inline resource.
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
