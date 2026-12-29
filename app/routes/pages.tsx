import { useLoaderData, Link } from 'react-router';
import type { Route } from './+types/pages';
import Container from '~/components/Container';
import { PAGES } from '~/data/pages';
import { resolveWebsite, requireTab, siteTitleFrom } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import styles from './pages.module.css';

export async function loader({ request }: { request: Request }) {
  const website = await resolveWebsite(request);
  requireTab(website, 'pages');
  // Newest first; the manifest is the source of truth.
  const pages = [...PAGES].sort((a, b) => b.date.localeCompare(a.date));
  return { pages };
}

export function meta({ matches, location }: Route.MetaArgs) {
  const site = siteTitleFrom(matches);
  return seoMeta({
    matches,
    location,
    title: `Pages — ${site}`,
    description: `Hand-written pieces from ${site} — investigations, write-ups and odds and ends.`,
  });
}

export default function Pages() {
  const { pages } = useLoaderData<typeof loader>();
  return (
    <Container style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
      <h1 className={styles.heading}>Pages</h1>
      <ul className={styles.grid}>
        {pages.map((page) => (
          <li key={page.slug}>
            <Link className={styles.card} to={`/pages/${page.slug}`}>
              <h2 className={styles.title}>{page.title}</h2>
              <p className={styles.date}>
                {new Date(page.date).toLocaleDateString('en-CA', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
              <p className={styles.blurb}>{page.blurb}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
