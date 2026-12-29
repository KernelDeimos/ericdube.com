import { useEffect, useRef, useState } from 'react';
import { useLoaderData, data } from 'react-router';
import type { Route } from './+types/pages.$slug';
import Container from '~/components/Container';
import ArticleFooter from '~/components/ArticleFooter';
import { pageBySlug, otherPages } from '~/data/pages';
import { projectsBySlugs } from '~/data/projects';
import { siteTitleFrom } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import styles from './pages.$slug.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const page = pageBySlug(params.slug);
  if (!page) throw data(null, { status: 404 });
  return {
    page,
    projects: projectsBySlugs(page.projects ?? []),
    related: otherPages(page.slug),
  };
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

export default function PageDetail() {
  const { page, projects, related } = useLoaderData<typeof loader>();
  const frameRef = useRef<HTMLIFrameElement>(null);
  // The embedded self-contained page posts its height (see the poster injected
  // into public/page-content/<slug>/index.html); we grow the frame to fit so
  // the whole article scrolls as one with the footer beneath it — no inner
  // scrollbar. A sane initial height avoids a flash of zero before the message.
  const [height, setHeight] = useState(1600);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      // Same-origin only (the frame is served from our own /page-content/*),
      // and only our message shape.
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (d && d.type === 'ericdube-page-height' && typeof d.height === 'number') {
        setHeight(Math.max(400, Math.ceil(d.height)));
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <>
      {/* The embedded page carries its own title, so the route shows only a
          monospace "slugline" — date + the page's URL path — rather than
          repeating the title (which would double it up). */}
      <Container style={{ paddingTop: '2.5rem' }}>
        <h1 className={styles.slugline}>
          <span className={styles.date}>
            {new Date(page.date).toLocaleDateString('en-CA', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </span>
          <span className={styles.path}>/pages/{page.slug}</span>
        </h1>
      </Container>
      {/* First-party content served from our own public/page-content/<slug>/,
          so a plain same-origin frame — no sandbox (the page fetches its own
          data/*.json relative to itself, which an opaque-origin sandbox would
          block). It posts its height; we grow to fit (see the effect above). */}
      <iframe
        ref={frameRef}
        src={page.contentPath}
        title={page.title}
        className={styles.frame}
        style={{ height }}
        loading="lazy"
      />
      <ArticleFooter projects={projects} related={related} />
    </>
  );
}
