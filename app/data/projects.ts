// What each brand lists at /projects, keyed by domain. A brand with an entry
// here gets the Projects tab; every other brand 404s the page.

export type BrandProject = {
  /** Stable id for cross-referencing (e.g. a page footer picks projects by
   *  slug — see app/data/pages.ts). Unique across all brands. */
  slug: string;
  name: string;
  /** What it is, in a word or two. */
  kind: string;
  description: string;
  url: string;
};

const PROJECTS: Record<string, BrandProject[]> = {
  'coherentconstructs.com': [
    {
      slug: 'erguil',
      name: 'Erguil',
      kind: 'Search engine',
      description:
        'A search engine that gives smaller websites the visibility they rarely get elsewhere, built to be good enough to use every day.',
      url: 'https://erguil.com',
    },
  ],
};

export function projectsFor(website: { domains: string[] | null }): BrandProject[] {
  return (website.domains ?? []).flatMap((domain) => PROJECTS[domain] ?? []);
}

/** Every project across every brand, flattened — the registry a page footer
 *  resolves its chosen project slugs against, independent of which brand is
 *  being served. */
export function allProjects(): BrandProject[] {
  return Object.values(PROJECTS).flat();
}

/** Resolve chosen project slugs to their records, preserving the given order
 *  and silently dropping any slug that no longer exists. */
export function projectsBySlugs(slugs: readonly string[]): BrandProject[] {
  const bySlug = new Map(allProjects().map((p) => [p.slug, p]));
  return slugs.map((s) => bySlug.get(s)).filter((p): p is BrandProject => Boolean(p));
}
