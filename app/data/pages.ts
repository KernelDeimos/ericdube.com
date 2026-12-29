// Human-authored, non-Sanity "Pages" — hand-written articles that live in the
// repo, not the Studio. Each entry is a self-contained static page under
// public/page-content/<slug>/ (its own HTML/CSS/JS), embedded by the
// /pages/:slug route, which wraps it in site chrome and the auto footer.
//
// To add a page: drop its self-contained files in public/page-content/<slug>/
// and add an entry here. The footer's "related" block builds itself from this
// list (other pages) plus the project slugs each page names — nothing to edit
// per-page by hand.

export type Page = {
  /** URL slug: served at /pages/<slug>. */
  slug: string;
  title: string;
  /** One-line summary — used on the list, the related-cards, and SEO. */
  blurb: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  tags?: string[];
  /** Path (under public/) to the self-contained page embedded in the frame. */
  contentPath: string;
  /** Project slugs (see app/data/projects.ts) to surface in this page's
   *  footer — per-article, so each page funnels to what it chooses. */
  projects?: string[];
  /** Optional fixed iframe height (any CSS length) for pages that are a
   *  full-viewport interactive demo rather than a scrolling article — those
   *  can't report a content height to auto-size. Omit for normal articles,
   *  which auto-grow to fit via the embed's height postMessage. */
  height?: string;
  /** Path (under public/) to this page's social-share image (og:image /
   *  twitter card). Absolute-ised with the request origin by the route. */
  ogImage?: string;
};

export const PAGES: Page[] = [
  {
    slug: 'connecting-consciousness',
    title: 'Connecting Consciousness: a misinformation dataset',
    blurb:
      'An automated, AI-supported pass over every reel from a misinformation page — each one transcribed, then triaged into categories you can filter and search.',
    date: '2026-12-29',
    tags: ['data', 'misinformation', 'analysis'],
    contentPath: '/page-content/connecting-consciousness/',
  },
  {
    slug: 'behold-a-square',
    title: 'Behold a square',
    blurb: 'I saw this picture online a lot and finally decided that it should animate.',
    date: '2026-12-28',
    tags: ['geometry', 'interactive', 'toy'],
    contentPath: '/page-content/behold-a-square/',
    projects: ['erguil'],
    ogImage: '/page-content/behold-a-square/square.jpeg',
  },
  {
    slug: 'hot-wheels-detail',
    title: 'Are hotwheels cars really becoming boring?',
    blurb:
      'A viral video says Hot Wheels have lost their detail — but that photo isn’t real. I went through the actual photos people posted, and there’s no conclusive trend either way.',
    date: '2026-12-28',
    tags: ['investigation', 'debunk', 'toys'],
    contentPath: '/page-content/hot-wheels-detail/',
    projects: ['erguil'],
    ogImage: '/og/hot-wheels-detail.png',
  },
];

export function pageBySlug(slug: string): Page | null {
  return PAGES.find((p) => p.slug === slug) ?? null;
}

/** Other pages, newest first — the "more pages" half of the footer. */
export function otherPages(slug: string): Page[] {
  return PAGES.filter((p) => p.slug !== slug).sort((a, b) => b.date.localeCompare(a.date));
}
