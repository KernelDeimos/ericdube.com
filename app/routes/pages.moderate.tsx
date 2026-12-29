// Comment moderation admin — gated by the OIDC admin session (requireAdmin).
// Lists every pending (unapproved) comment across all /pages articles with
// Approve / Reject actions. Top-level route (no brand chrome).
import { Form, useLoaderData } from 'react-router';
import type { Route } from './+types/pages.moderate';
import { requireAdmin } from '~/lib/admin-auth.server';
import { listPending, approveComment, deleteComment } from '~/lib/comments.server';

export async function loader({ request }: Route.LoaderArgs) {
  const email = requireAdmin(request);
  return { email, pending: listPending() };
}

export async function action({ request }: Route.ActionArgs) {
  requireAdmin(request);
  const form = await request.formData();
  const id = Number(form.get('id'));
  const intent = String(form.get('intent'));
  if (Number.isInteger(id) && id > 0) {
    if (intent === 'approve') approveComment(id);
    else if (intent === 'reject') deleteComment(id);
  }
  return { ok: true };
}

export function meta() {
  return [{ title: 'Comment moderation' }, { name: 'robots', content: 'noindex' }];
}

const fmt = (ms: number) => new Date(ms).toLocaleString('en-CA');

export default function Moderate() {
  const { email, pending } = useLoaderData<typeof loader>();
  return (
    <div style={{ maxWidth: 820, margin: '2rem auto', padding: '0 1rem', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.4rem' }}>Comment moderation</h1>
        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
          {email}{' · '}
          <Form method="post" action="/auth/logout" style={{ display: 'inline' }}>
            <button type="submit" style={{ background: 'none', border: 0, color: '#2563eb', cursor: 'pointer', padding: 0, font: 'inherit' }}>
              sign out
            </button>
          </Form>
        </span>
      </div>

      {pending.length === 0 ? (
        <p style={{ color: '#64748b' }}>Nothing pending. 🎉</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {pending.map((c) => (
            <li key={c.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '1rem' }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.4rem' }}>
                #{c.id} · /pages/{c.slug} · {fmt(c.createdAt)} · {c.author || 'Anonymous'}
              </div>
              <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginBottom: '0.6rem' }}>{c.body}</div>
              {c.image && (
                <img
                  src={`/pages/moderate/image/${c.id}`}
                  alt="pending attachment"
                  style={{ maxWidth: '100%', maxHeight: 360, borderRadius: 8, display: 'block', marginBottom: '0.6rem' }}
                />
              )}
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <Form method="post">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="intent" value="approve" />
                  <button type="submit" style={{ padding: '0.4rem 1rem', border: 0, borderRadius: 6, background: '#16a34a', color: '#fff', cursor: 'pointer' }}>
                    Approve
                  </button>
                </Form>
                <Form method="post">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="intent" value="reject" />
                  <button type="submit" style={{ padding: '0.4rem 1rem', border: 0, borderRadius: 6, background: '#dc2626', color: '#fff', cursor: 'pointer' }}>
                    Reject
                  </button>
                </Form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
