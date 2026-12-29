// Renders comment Markdown -> sanitized HTML for the editor's Preview tab, so
// the preview is byte-identical to how the comment will display. Resource route.
import type { Route } from './+types/pages.comment-preview';
import { renderComment } from '~/lib/markdown.server';
import { MAX_BODY_CHARS } from '~/lib/comments';

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const body = String(form.get('body') ?? '').slice(0, MAX_BODY_CHARS);
  return Response.json({ html: renderComment(body) });
}
