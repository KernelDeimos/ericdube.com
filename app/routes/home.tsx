import { useLoaderData, Link } from 'react-router';
import type { Route } from './+types/home';
import Container from '../components/Container';
import { client } from '~/sanity/client';
import { resolveWebsite, requireTab, siteTitleFrom } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import { webDemos } from '~/data/demos';
import { DemoCard, demoGridStyle } from '~/components/DemoCard';
import {
  HomeSections,
  needsPortfolioData,
  type HomeSection,
  type PortfolioData,
} from '../components/home-sections';
import styles from '../components/home-sections/sections.module.css';

type Project = {
  _id: string;
  name: string;
  description: string;
  url: string;
  image: { asset: object; alt: string } | null;
};

type Musing = {
  _id: string;
  body: string;
  publishedAt: string | null;
  tags: string[] | null;
};

export async function loader({ request }: { request: Request }) {
  const website = await resolveWebsite(request);
  requireTab(website, 'home');

  const sections = (website.homePage ?? []) as HomeSection[];

  // The projects and musings are one brand's personal content. They are fetched
  // only when that brand has actually asked for them, so no other brand can end
  // up rendering them by accident.
  let portfolio: PortfolioData | null = null;
  if (needsPortfolioData(sections)) {
    const [projects, musings] = await Promise.all([
      client.fetch<Project[]>(
        `*[_type == "project"] | order(order asc, name asc) {
          _id,
          name,
          description,
          url,
          image { asset, alt }
        }`
      ),
      client.fetch<Musing[]>(
        `*[_type == "musing"] | order(publishedAt desc) {
          _id,
          body,
          publishedAt,
          tags
        }`
      ),
    ]);
    portfolio = {
      projects,
      musings,
      socialLinks: website.socialLinks ?? [],
      socialHeading: website.socialHeading,
    };
  }

  // Flagship-only, like /pages: the web demos are surfaced on the home page by
  // a code rule rather than a Sanity section, so no brand but the default one
  // picks them up.
  return { sections, portfolio, tagline: website.tagline, isFlagship: Boolean(website.isDefault) };
}

export function meta({ matches, location }: Route.MetaArgs) {
  const site = siteTitleFrom(matches);
  return seoMeta({ matches, location, title: site, description: `Welcome to ${site}` });
}

export default function Home() {
  const { sections, portfolio, tagline, isFlagship } = useLoaderData<typeof loader>();

  // A brand that has authored nothing gets its own name and tagline and
  // nothing else. Bare is the correct default here: the alternative is showing
  // it someone else's content, which is worse than showing it little.
  if (sections.length === 0) {
    return (
      <Container>
        <div className={styles.minimal}>
          {tagline && <p className={styles.minimalTagline}>{tagline}</p>}
        </div>
      </Container>
    );
  }

  return (
    <Container style={{ paddingTop: '1rem' }}>
      <HomeSections
        sections={sections}
        portfolio={portfolio}
        flagshipDemos={isFlagship ? <WebDemosSection /> : undefined}
      />
    </Container>
  );
}

/**
 * The flagship web-demos block shown on the home page — compact cards (just the
 * clip and the title) with a link through to the full /demos page. Rendered
 * between "Find Me" and "Projects" (see HomeSections / Portfolio).
 */
function WebDemosSection() {
  // Match the other home sections' heading: small uppercase teal, section
  // spaced by margin-bottom only (no top padding) — see GitHubProjects.module.css.
  return (
    <section style={{ marginBottom: '3rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        <h2
          style={{
            fontSize: '1rem',
            fontWeight: 600,
            color: 'var(--color-teal)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            margin: 0,
          }}
        >
          Web Demos
        </h2>
        <Link
          to="/demos"
          style={{ color: 'var(--color-teal)', fontSize: '0.85rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
        >
          See all demos →
        </Link>
      </div>
      <ul style={demoGridStyle}>
        {webDemos.map((d) => (
          <DemoCard key={d.file} demo={d} compact />
        ))}
      </ul>
    </section>
  );
}
