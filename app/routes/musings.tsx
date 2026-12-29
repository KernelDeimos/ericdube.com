import { useLoaderData } from 'react-router';
import { client } from '~/sanity/client';
import Container from '~/components/Container';
import MusingCard from '~/components/MusingCard';
import { siteTitleFrom, type SiteMetaMatch } from '~/lib/website';
import { seoMeta } from '~/lib/seo';

type Musing = {
  _id: string;
  body: string;
  publishedAt: string | null;
  tags: string[] | null;
};

export async function loader() {
  const musings: Musing[] = await client.fetch(
    `*[_type == "musing"] | order(publishedAt desc) {
      _id,
      body,
      publishedAt,
      tags
    }`
  );
  return { musings };
}

export function meta({
  matches,
  location,
}: {
  matches: readonly SiteMetaMatch[];
  location: { pathname: string };
}) {
  return seoMeta({ matches, location, title: `Musings — ${siteTitleFrom(matches)}` });
}

export default function Musings() {
  const { musings } = useLoaderData<typeof loader>();

  return (
    <Container style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Musings</h1>
      <p
        style={{
          maxWidth: '68ch',
          color: 'var(--site-foreground-muted, #94a3b8)',
          fontSize: '1.05rem',
          lineHeight: 1.6,
          margin: '0 0 2.25rem',
        }}
      >
        I thought it would be fun to have scrolling text at the bottom of the home page. I wrote all
        of these. Some of these are jokes, some are ideas, and many are whatever those things are
        called that aren’t jokes because they’re not very funny but they’re not meant to be serious
        either.
      </p>
      {musings.length === 0 && (
        <p style={{ color: '#94a3b8' }}>No musings yet.</p>
      )}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {musings.map((musing) => (
          <li key={musing._id}>
            <MusingCard {...musing} />
          </li>
        ))}
      </ul>
    </Container>
  );
}
