import { useEffect, useRef, useState } from 'react';
import { useLoaderData, useActionData, Form, useNavigation, data } from 'react-router';
import type { Route } from './+types/pages.$slug';
import Container from '~/components/Container';
import ArticleFooter from '~/components/ArticleFooter';
import { pageBySlug, otherPages } from '~/data/pages';
import { projectsBySlugs } from '~/data/projects';
import { siteTitleFrom } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import { listApproved, addComment, hashIp } from '~/lib/comments.server';
import { MAX_BODY_CHARS, MAX_AUTHOR_CHARS, MAX_IMAGE_BYTES } from '~/lib/comments';
import styles from './pages.$slug.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const page = pageBySlug(params.slug);
  if (!page) throw data(null, { status: 404 });
  return {
    page,
    projects: projectsBySlugs(page.projects ?? []),
    related: otherPages(page.slug),
    comments: listApproved(page.slug),
  };
}

// Light in-memory throttle. Moderation already blocks spam from going public,
// so this only needs to stop a flood from filling the DB; it resets on restart.
const RATE: Map<string, number[]> = new Map();
function rateLimited(key: string | null): boolean {
  if (!key) return false;
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const hits = (RATE.get(key) ?? []).filter((t) => now - t < windowMs);
  hits.push(now);
  RATE.set(key, hits);
  return hits.length > 6;
}

export async function action({ request, params }: Route.ActionArgs) {
  const page = pageBySlug(params.slug);
  if (!page) throw data(null, { status: 404 });

  const form = await request.formData();
  // Honeypot: a hidden field real users never see. If it's filled, a bot did
  // it — accept silently (don't tip it off) but store nothing.
  if (String(form.get('website') ?? '').trim()) return { ok: true as const };

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const ipHash = hashIp(ip);
  if (rateLimited(ipHash)) return { ok: false as const, error: 'You’re posting a bit fast — give it a minute.' };

  let image: { bytes: Buffer; type: string } | null = null;
  const file = form.get('image');
  if (file && typeof file === 'object' && 'arrayBuffer' in file) {
    const f = file as File;
    if (f.size > 0) {
      if (f.size > MAX_IMAGE_BYTES) return { ok: false as const, error: 'Image is too large (max 6 MB).' };
      image = { bytes: Buffer.from(await f.arrayBuffer()), type: f.type };
    }
  }

  const res = addComment({
    slug: page.slug,
    author: String(form.get('author') ?? ''),
    body: String(form.get('body') ?? ''),
    ipHash,
    image,
  });
  if (!res.ok) return { ok: false as const, error: res.error };
  return { ok: true as const };
}

export function meta({ data: d, matches, location }: Route.MetaArgs) {
  if (!d) return [{ title: 'Not found' }];
  return seoMeta({
    matches,
    location,
    title: `${d.page.title} — ${siteTitleFrom(matches)}`,
    description: d.page.blurb,
    type: 'article',
  });
}

function formatDate(d: number | string) {
  return new Date(d).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function PageDetail() {
  const { page, projects, related, comments } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const nav = useNavigation();
  const submitting = nav.state !== 'idle' && nav.formMethod === 'POST';
  const frameRef = useRef<HTMLIFrameElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [pasted, setPasted] = useState<string | null>(null);

  // The embedded self-contained page posts its content height (see the poster
  // injected into public/page-content/<slug>/index.html); we grow the frame to
  // fit so the whole article scrolls as one with the footer beneath it.
  const [height, setHeight] = useState(1600);
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (d && d.type === 'ericdube-page-height' && typeof d.height === 'number') {
        setHeight(Math.max(400, Math.ceil(d.height)));
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Clear the form after a successful post.
  useEffect(() => {
    if (actionData?.ok) {
      formRef.current?.reset();
      setPasted(null);
    }
  }, [actionData]);

  // Progressive enhancement: let people paste an image straight into the
  // comment box. We drop it into the file input via a DataTransfer so it rides
  // along in the normal multipart submit — no change needed server-side.
  function onPaste(e: React.ClipboardEvent) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
    if (!item || !fileRef.current) return;
    const blob = item.getAsFile();
    if (!blob) return;
    const dt = new DataTransfer();
    dt.items.add(blob);
    fileRef.current.files = dt.files;
    setPasted(blob.name || `pasted image (${blob.type.replace('image/', '').toUpperCase()})`);
  }

  return (
    <>
      {/* The embedded page carries its own title, so the route shows only a
          monospace "slugline" — date + the page's URL path — rather than
          repeating the title (which would double it up). */}
      <Container style={{ paddingTop: '2.5rem' }}>
        <h1 className={styles.slugline}>
          <span className={styles.date}>{formatDate(page.date)}</span>
          <span className={styles.path}>/pages/{page.slug}</span>
        </h1>
      </Container>
      {/* First-party content served from our own public/page-content/<slug>/. */}
      <iframe
        ref={frameRef}
        src={page.contentPath}
        title={page.title}
        className={styles.frame}
        style={{ height }}
        loading="lazy"
      />
      <ArticleFooter projects={projects} related={related} />

      <Container>
        <section className={styles.comments} aria-labelledby="comments-heading">
          <h2 id="comments-heading" className={styles.commentsHeading}>
            Comments{comments.length ? ` (${comments.length})` : ''}
          </h2>

          {comments.length === 0 ? (
            <p className={styles.empty}>No comments yet — be the first.</p>
          ) : (
            <ul className={styles.commentList}>
              {comments.map((c) => (
                <li key={c.id} className={styles.comment}>
                  <div className={styles.commentMeta}>
                    <span className={styles.commentAuthor}>{c.author || 'Anonymous'}</span>
                    <span className={styles.commentDate}>{formatDate(c.createdAt)}</span>
                  </div>
                  <div className={styles.commentBody}>{c.body}</div>
                  {c.hasImage && (
                    <img
                      className={styles.commentImage}
                      src={`/pages/comment-image/${c.id}`}
                      alt={`Attachment from ${c.author || 'Anonymous'}`}
                      loading="lazy"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}

          <Form method="post" encType="multipart/form-data" ref={formRef} className={styles.commentForm}>
            <h3 className={styles.formHeading}>Leave a comment</h3>
            <p className={styles.note}>Comments are reviewed before they appear.</p>

            {actionData?.ok && (
              <p className={styles.success} role="status">
                Thanks — your comment was submitted and will show once it’s approved.
              </p>
            )}
            {actionData && !actionData.ok && (
              <p className={styles.error} role="alert">
                {actionData.error}
              </p>
            )}

            <label className={styles.field}>
              <span>Name (optional)</span>
              <input type="text" name="author" maxLength={MAX_AUTHOR_CHARS} autoComplete="name" />
            </label>

            <label className={styles.field}>
              <span>Comment</span>
              <textarea
                name="body"
                required
                rows={4}
                maxLength={MAX_BODY_CHARS}
                onPaste={onPaste}
                placeholder="You can paste an image here too."
              />
            </label>

            <label className={styles.field}>
              <span>Photo (optional)</span>
              <input ref={fileRef} type="file" name="image" accept="image/png,image/jpeg,image/gif,image/webp" />
              {pasted && <span className={styles.pasted}>Attached: {pasted}</span>}
            </label>

            {/* Honeypot — hidden from people, catnip for bots. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className={styles.honeypot}
            />

            <button type="submit" disabled={submitting} className={styles.submit}>
              {submitting ? 'Submitting…' : 'Submit comment'}
            </button>
          </Form>
        </section>
      </Container>
    </>
  );
}
