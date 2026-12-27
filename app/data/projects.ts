// What each brand lists at /projects, keyed by domain. A brand with an entry
// here gets the Projects tab; every other brand 404s the page.

export type BrandProject = {
  name: string;
  /** What it is, in a word or two. */
  kind: string;
  description: string;
  url: string;
};

const PROJECTS: Record<string, BrandProject[]> = {
  'coherentconstructs.com': [
    {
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
