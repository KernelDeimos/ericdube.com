import { useLoaderData } from 'react-router';
import type { Route } from './+types/projects';
import Container from '~/components/Container';
import { projectsFor } from '~/data/projects';
import { resolveWebsite, requireTab, siteTitleFrom } from '~/lib/website';
import { seoMeta } from '~/lib/seo';
import styles from './projects.module.css';

export async function loader({ request }: { request: Request }) {
  const website = await resolveWebsite(request);
  requireTab(website, 'projects');
  return { projects: projectsFor(website) };
}

export function meta({ matches, location }: Route.MetaArgs) {
  const site = siteTitleFrom(matches);
  return seoMeta({
    matches,
    location,
    title: `Projects — ${site}`,
    description: `Websites, apps and tools from ${site}.`,
  });
}

export default function Projects() {
  const { projects } = useLoaderData<typeof loader>();
  return (
    <Container style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
      <h1 className={styles.heading}>Projects</h1>
      <ul className={styles.grid}>
        {projects.map((project) => (
          <li key={project.url}>
            <a className={styles.card} href={project.url} target="_blank" rel="noopener noreferrer">
              <p className={styles.kind}>{project.kind}</p>
              <h2 className={styles.name}>{project.name}</h2>
              <p className={styles.description}>{project.description}</p>
              <span className={styles.link}>Visit →</span>
            </a>
          </li>
        ))}
      </ul>
    </Container>
  );
}
