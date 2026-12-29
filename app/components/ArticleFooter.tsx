import Container from '~/components/Container';
import type { BrandProject } from '~/data/projects';
import type { Page } from '~/data/pages';
import styles from './ArticleFooter.module.css';

/**
 * The shared end-of-article footer: the projects a page chose to point at, and
 * the site's other pages. Both halves are passed in already resolved (the route
 * reads app/data/pages.ts + projects.ts) so this component stays presentational
 * — add a page or a project and the footer fills itself in.
 */
export default function ArticleFooter({
  projects,
  related,
}: {
  projects: BrandProject[];
  related: Page[];
}) {
  if (projects.length === 0 && related.length === 0) return null;
  return (
    <footer className={styles.footer}>
      <Container>
        {projects.length > 0 && (
          <section className={styles.block}>
            <h2 className={styles.heading}>Projects</h2>
            <ul className={styles.grid}>
              {projects.map((p) => (
                <li key={p.slug}>
                  <a className={styles.card} href={p.url} target="_blank" rel="noopener noreferrer">
                    <p className={styles.kind}>{p.kind}</p>
                    <h3 className={styles.name}>{p.name}</h3>
                    <p className={styles.desc}>{p.description}</p>
                    <span className={styles.cta}>Visit →</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {related.length > 0 && (
          <section className={styles.block}>
            <h2 className={styles.heading}>More pages</h2>
            <ul className={styles.grid}>
              {related.map((p) => (
                <li key={p.slug}>
                  <a className={styles.card} href={`/pages/${p.slug}`}>
                    <h3 className={styles.name}>{p.title}</h3>
                    <p className={styles.desc}>{p.blurb}</p>
                    <span className={styles.cta}>Read →</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </footer>
  );
}
