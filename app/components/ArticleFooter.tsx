import { Link } from 'react-router';
import type { BrandProject } from '~/data/projects';
import type { Page } from '~/data/pages';
import styles from './ArticleFooter.module.css';

/**
 * The projects a page points at + the site's other pages. Presentational (both
 * halves arrive already resolved from app/data/pages.ts + projects.ts), and
 * rendered in the right-hand sidebar beside the comments by pages.$slug — no
 * outer Container of its own, so the parent grid controls its width.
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
    <div className={styles.footer}>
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
                <Link className={styles.card} to={`/pages/${p.slug}`}>
                  <h3 className={styles.name}>{p.title}</h3>
                  <p className={styles.desc}>{p.blurb}</p>
                  <span className={styles.cta}>Read →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
