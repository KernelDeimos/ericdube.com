// Serves a comment image regardless of approval — admin-only, so a moderator
// can preview a pending attachment. Gated by requireAdmin. Resource route.
import type { Route } from './+types/pages.moderate.image.$id';
import { requireAdmin } from '~/lib/admin-auth.server';
import { getAnyImage } from '~/lib/comments.server';

export async function loader({ request, params }: Route.LoaderArgs) {
  requireAdmin(request); // throws redirect/503 if not an authed admin
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw new Response('Not found', { status: 404 });
  const img = getAnyImage(id);
  if (!img) throw new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(img.bytes), {
    status: 200,
    headers: {
      'Content-Type': img.type,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store',
    },
  });
}
