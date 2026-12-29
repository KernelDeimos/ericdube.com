// Accepts an inline comment image (multipart, field "image"), stores it, and
// returns JSON { url, markdown } the editor inserts at the cursor. Resource route.
import type { Route } from './+types/pages.comment-upload';
import { storeUpload } from '~/lib/uploads.server';
import { MAX_IMAGE_BYTES } from '~/lib/comments';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  const form = await request.formData();
  const file = form.get('image');
  if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) {
    return Response.json({ error: 'No image.' }, { status: 400 });
  }
  const f = file as File;
  if (f.size === 0) return Response.json({ error: 'Empty file.' }, { status: 400 });
  if (f.size > MAX_IMAGE_BYTES) return Response.json({ error: 'Image is too large (max 6 MB).' }, { status: 400 });
  const res = storeUpload(Buffer.from(await f.arrayBuffer()), f.type);
  if (!res.ok) return Response.json({ error: res.error }, { status: 400 });
  return Response.json({ url: res.url, markdown: `![image](${res.url})` });
}
