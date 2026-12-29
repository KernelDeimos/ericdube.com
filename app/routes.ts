import { type RouteConfig, index, route, layout } from "@react-router/dev/routes";

export default [
  layout("routes/_layout.tsx", [
    index("routes/home.tsx"),
    route("about", "routes/about.tsx"),
    route("ai-workflow", "routes/ai-workflow.tsx"),
    // Coherent Constructs' "Prehend" code-review product (feat/cc-code-review):
    // one top-level tab at /prehend whose section layout renders the product
    // sub-nav; the pages fan out beneath it, gated as a group by the 'prehend'
    // tab so a brand that omits it 404s the whole section.
    route("prehend", "routes/prehend-layout.tsx", [
      index("routes/overview.tsx"),
      route("how-it-works", "routes/how-it-works.tsx"),
      route("developers", "routes/developers.tsx"),
      route("docs", "routes/docs.tsx"),
      route("pricing", "routes/pricing.tsx"),
      route("security", "routes/security.tsx"),
    ]),
    route("articles", "routes/articles.tsx"),
    route("articles/:slug", "routes/articles.$slug.tsx"),
    // Human-authored, file-based pages (app/data/pages.ts) — distinct from the
    // Sanity `articles` set. Detail embeds a self-contained page + auto footer.
    route("pages", "routes/pages.tsx"),
    route("pages/:slug", "routes/pages.$slug.tsx"),
    route("services", "routes/services.tsx"),
    route("projects", "routes/projects.tsx"),
    route("demos", "routes/demos.tsx"),
    route("artifacts", "routes/artifacts.tsx"),
    route("musings", "routes/musings.tsx"),
    route("weird-food", "routes/weird-food.tsx"),
    route("weird-food/:slug", "routes/weird-food.$slug.tsx"),
  ]),
  // full-bleed: no site chrome, the demo fills the viewport
  route("demos/particle-life", "routes/demos.particle-life.tsx"),
  // full-bleed: capability-gated 3D "gearworks" prototype (side-project)
  route("gearworks", "routes/gearworks.tsx"),
  // full-bleed: serves the artifact's raw self-contained HTML (no site chrome)
  route("artifacts/:slug", "routes/artifacts.$slug.tsx"),
  route("api/zerogpt", "routes/api.zerogpt.tsx"),
  // Comment image endpoints (resource routes, no chrome): serve inline images
  // by capability filename, upload a new one, and render a Markdown preview.
  route("pages/comment-image/:name", "routes/pages.comment-image.$name.tsx"),
  route("pages/comment-upload", "routes/pages.comment-upload.tsx"),
  route("pages/comment-preview", "routes/pages.comment-preview.tsx"),
  // Comment moderation admin, gated by the Coherent Constructs OIDC provider.
  route("pages/moderate", "routes/pages.moderate.tsx"),
  route("auth/login", "routes/auth.login.tsx"),
  route("auth/callback", "routes/auth.callback.tsx"),
  route("auth/logout", "routes/auth.logout.tsx"),
  // Computed per request (per-brand), not maintained files — see each route.
  route("sitemap.xml", "routes/sitemap.xml.tsx"),
  route("robots.txt", "routes/robots.txt.tsx"),
] satisfies RouteConfig;
