import { useEffect, useRef, useState } from 'react';
import { useLoaderData, useActionData, Form, useNavigation, data } from 'react-router';
import type { Route } from './+types/pages.$slug';
import Container from '~/components/Container';
import ArticleFooter from '~/components/ArticleFooter';
import CommentEditor from '~/components/CommentEditor';
import { pageBySlug, otherPages } from '~/data/pages';
import { projectsBySlugs } from '~/data/projects';
import { siteTitleFrom } from '~/lib/website';
import { seoMeta, originFrom } from '~/lib/seo';
import { listApproved, addComment, hashIp } from '~/lib/comments.server';
import { renderComment } from '~/lib/markdown.server';
import { MAX_BODY_CHARS, MAX_AUTHOR_CHARS } from '~/lib/comments';
import styles from './pages.$slug.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const page = pageBySlug(params.slug);
  if (!page) throw data(null, { status: 404 });
  return {
    page,
    projects: projectsBySlugs(page.projects ?? []),
    related: otherPages(page.slug),
    comments: listApproved(page.slug).map((c) => ({
      id: c.id,
      author: c.author,
      createdAt: c.createdAt,
      html: renderComment(c.body),
    })),
  };
}

// Light in-memory throttle; resets on restart. Moderation already blocks spam
// from going public, so this just stops a flood from filling the DB.
const RATE: Map<string, number[]> = new Map();
function rateLimited(key: string | null): boolean {
  if (!key) return false;
  const now = Date.now();
  const hits = (RATE.get(key) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  hits.push(now);
  RATE.set(key, hits);
  return hits.length > 6;
}

export async function action({ request, params }: Route.ActionArgs) {
  const page = pageBySlug(params.slug);
  if (!page) throw data(null, { status: 404 });
  const form = await request.formData();
  // Honeypot — hidden field real users never fill. Accept silently, store nothing.
  if (String(form.get('website') ?? '').trim()) return { ok: true as const };

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const ipHash = hashIp(ip);
  if (rateLimited(ipHash)) return { ok: false as const, error: 'You’re posting a bit fast — give it a minute.' };

  const res = addComment({
    slug: page.slug,
    author: String(form.get('author') ?? ''),
    body: String(form.get('body') ?? ''),
    ipHash,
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
    // Absolute URL for the social-share image (og:image / twitter card).
    image: d.page.ogImage ? `${originFrom(matches)}${d.page.ogImage}` : undefined,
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
  const [resetKey, setResetKey] = useState(0);

  // A page may declare a fixed height (full-viewport interactive demos that
  // can't report a content height); otherwise we auto-grow from the embed's
  // posted height.
  const autoHeight = !page.height;
  const [height, setHeight] = useState(1600);
  useEffect(() => {
    if (!autoHeight) return;
    function onMessage(e: MessageEvent) {
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (d && d.type === 'ericdube-page-height' && typeof d.height === 'number') {
        setHeight(Math.max(400, Math.ceil(d.height)));
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [autoHeight]);

  // Remount a fresh editor after a successful submit.
  useEffect(() => {
    if (actionData?.ok) setResetKey((k) => k + 1);
  }, [actionData]);

  return (
    <>
      {/* The embedded page carries its own title, so the route shows only a
          monospace "slugline" — date + the page's URL path. */}
      <Container style={{ paddingTop: '2.5rem' }}>
        <h1 className={styles.slugline}>
          <span className={styles.date}>{formatDate(page.date)}</span>
          <span className={styles.path}>/pages/{page.slug}</span>
        </h1>
      </Container>
      <iframe
        ref={frameRef}
        src={page.contentPath}
        title={page.title}
        className={styles.frame}
        style={{ height: page.height ?? height }}
        loading="lazy"
      />
      {/* Below the article: comments as the main column, the projects / more-
          pages footer as a right sidebar — together spanning the article width. */}
      <Container>
        <div className={styles.afterArticle}>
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
                  <div className={styles.commentBody} dangerouslySetInnerHTML={{ __html: c.html }} />
                </li>
              ))}
            </ul>
          )}

          <Form method="post" className={styles.commentForm}>
            <h3 className={styles.formHeading}>Leave a comment</h3>
            <p className={styles.note}>Comments are reviewed before they appear. Markdown supported.</p>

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

            {/* A <div>, NOT a <label>: a label wrapping the editor redirects
                clicks/focus to the hidden textarea and steals focus from
                CodeMirror, making it impossible to type. */}
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Comment</span>
              <CommentEditor key={resetKey} name="body" maxLength={MAX_BODY_CHARS} placeholder="Markdown supported." />
            </div>

            {/* Honeypot */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />

            <button type="submit" disabled={submitting} className={styles.submit}>
              {submitting ? 'Submitting…' : 'Submit comment'}
            </button>
          </Form>
          </section>
          <aside className={styles.sidebar}>
            <ArticleFooter projects={projects} related={related} />
          </aside>
        </div>
      </Container>
    </>
  );
}
