# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Personal portfolio and blog site for Abdellah Addoun, built with Astro 5, TypeScript, plain CSS and MDX in the Spatial v2 design. Tailwind CSS styles only the three project showcase pages. Deployed to Firebase Hosting at https://abdellahaddoun.com.

## Commands

- `npm run dev` — Start dev server (localhost:4321)
- `npm run build` — Production build (outputs to `dist/`)
- `npm run check:build` — Tests, `astro check`, then the build: the validation step (see below)
- `npm run preview` — Preview production build locally

No test framework is configured. `npm run check:build` is the validation step for any change: `node --test` over `src/lib/spatial/*.test.mjs`, then `astro check`, then the build, whose `astro:build:done` hook (in `astro.config.mjs`, calling `src/lib/spatial/buildCheck.ts`) checks the built HTML and fails on a broken invariant. After renaming a topic id, or after changing the code of a Markdown plugin (`src/autoNewTabExternalLinks.ts`), build once with `astro build --force`: the content store keeps each unchanged post's parsed entry (its frontmatter and rendered HTML) and sees neither change.

## Git Workflow & Deployment

- Day-to-day work happens on the `dev` branch; changes reach `main` via pull requests.
- No CI/CD is configured. Deploys are manual (`firebase deploy` after `npm run build`) and often run directly from `dev`, so the live site can be ahead of `main`. Firebase Hosting serves `dist/`; project ID: `personal-website-50382`.
- **The main site and the project subdomains deploy separately.** Firebase serves `abdellahaddoun.com`; each project page is its own Cloudflare Pages project behind a Porkbun CNAME, converged by `npm run subdomain:* <target>` (`scripts/subdomain/`). Run those from the main checkout, never a worktree — the `checkout` phase blocks it, because a worktree carries a different branch and its own `.env`. Runbook: `docs/subdomain-deploys.md`.
- A new project page needs both halves: a target in `scripts/subdomain/targets.mjs`, and a `/<slug>{,/**}` redirect in `firebase.json` that only takes effect on the next main-site deploy.

## Architecture

### Content Collections

All site content lives in `src/content/` as Markdown files managed by Astro's content collections (defined in `src/content.config.ts` with Zod schemas). Nine collections exist:

- **blog/** — Posts in `date-slug/index.md` (or `.mdx`) format. Schema: title, description, pubDate (required; a calendar day, kept in UTC); seoTitle, updatedDate, tags, coverImage, topic (optional; the Writing page's topics, ids in `src/lib/spatial/writing.ts`).
- **experiences/** — Work history entries sorted by numeric ID prefix (e.g. `01-dubai-backend.md`), each with a `place` (a key of `places` in `src/data/spatial/career.json`) and a condensed `summary`.
- **education/** — Degree entries with university/faculty metadata.
- **projects/** — Projects with version, tags, links, `kind` (app, package, sample), `categories` (the Projects filter's stacks, ids in `src/lib/spatial/projects.ts`), `isOlder`, and an optional `shortDescription` for the featured row. Order: `PROJECT_ORDER` in `src/utils/projects.ts`; each cover is `src/assets/spatial/illustrations/projects/<id>.svg`.
- **majorskills/** — The four hats on home, sorted by `order`, each with `short` and `line`, and as it needs them `roles`, `projects` (a list, in the order the hat shows them), `tools` and `quoteFrom`.
- **recommendations/** — Professional testimonials with LinkedIn links: `pullQuote`, `shortTitle` and `shortRelation` (required), `pinToRole` (optional, a role's id).
- **interests/** — Short personal interests with cover images.
- **projectpages/** — One frontmatter-only entry per project showcase page, rendered by the band, pinboard or longform template (`src/components/projectpage/`) and deployed to its own subdomain. Schema has a `template` discriminator; slug and subdomain must also appear in `firebase.json` and `scripts/subdomain/targets.mjs`.
- **projectpages/<slug>/chapters/** — MDX chapter bodies for a longform page, one file per chapter, paired to the entry's `chapters` spine by build-time guards in `src/utils/longformChapters.ts`. Outside the Tailwind scan.

### Routing

- Blog post detail pages use the catch-all route `src/pages/[...slug].astro`, which generates static paths from the blog collection.
- Tags: `src/pages/tags/index.astro` lists all tags; `src/pages/tags/[tag]/index.astro` filters posts by tag.
- A sitemap is generated at build time by `@astrojs/sitemap` (site URL set in `astro.config.mjs`).
- Other pages are standard file-based routes (`index`, `about`, `projects/index`, `posts/index`, `404`).

### Layout & Components

Two layouts. `src/layouts/SpatialLayout.astro` wraps every main-site page (home, About, Projects, Writing, the posts, the tag pages, the 404). Its parts and the pages' components live in `src/components/spatial/` (each with its client script inline), the logic those scripts and the pages import, with its tests, in `src/lib/spatial/`, their data in `src/data/spatial/`, their CSS in `src/styles/spatial/` (the design system's tokens, `spatial-base.css`, `spatial-shell.css`, one stylesheet per page; Writing and the tag pages share one). `src/layouts/BaseLayout.astro` is kept for the three project showcase pages only, with `Header`, `Footer`, `global.css`, Tailwind, `Prose`, `Byline`, `SocialLinks` and the templates in `src/components/projectpage/`. Both layouts render the head with `src/layouts/components/BaseHead.astro` and analytics with `Analytics.astro`.

### Key Patterns

- **Design system**: "Joe Inz" brand. Spatial pages read the design system's tokens from `src/styles/spatial/joeinz-ds/`; the showcase pages read the same values from `src/styles/global.css`, mapped into Tailwind via `tailwind.config.mjs` (two identical copies until the showcase follow-up, KB D23). `BaseHead` loads the fonts from Google Fonts.
- **Path alias**: `@src/*` maps to `src/*` (configured in tsconfig.json).
- **Dark mode**: the `theme` key in localStorage; with nothing stored the theme follows the system, light when it gives no preference. On Spatial pages the key is written only when the visitor presses the theme button, and `ThemeScript.astro` applies it before first paint (`sp-night theme-dark` or `sp-day`, plus `data-theme`, on `<html>`) and puts the light theme on while a page prints. On the showcase pages `BaseLayout.astro`'s head script stores the theme it resolves on every load and toggles `.theme-dark`, which drives Tailwind's dark mode there. The post page sends the theme to the Giscus frame.
- **View transitions**: Astro `ClientRouter` in both layouts. Spatial scripts start per-page work on `astro:page-load`; a control's click or key listener may be bound once on `document` (KB D31). Components talk through `sp:pause`, `sp:layout` and, on home, `sp:pick`.
- **External links**: `linkAttrs()` (`src/utils/links.ts`) in components, and the rehype plugin `src/autoNewTabExternalLinks.ts` inside Markdown (excludes localhost:4321), open external links in new tabs. Links drawn by Spatial components say "(opens in a new tab)" to screen readers, and so do links in the Markdown of posts, role stories and project bodies: the plugin adds it for files under `src/content/blog/`, `experiences/` and `projects/`. It reaches Markdown links only: a raw HTML link in content must carry its own `target`, `rel` and wording. The showcase chapters do not get it.
- **Analytics**: Google Analytics 4 through `src/layouts/components/Analytics.astro`, used by both layouts; Spatial pages send `content_group: main-site`. `PUBLIC_GTAG_MEASUREMENT_ID` is declared in the `env.schema` of `astro.config.mjs` (client/public).
- **Comments**: Giscus in `[...slug].astro`, drawn only when all four `GISCUS_*` env vars are set (read via Vite's `loadEnv`), and loaded after the page.
- **Code fences**: Shiki writes both themes onto every token (`astro.config.mjs`); the light one is `github-light-high-contrast`, and the build check fails a Spatial page whose light code colour reads under 4.5:1 on the fence (KB D48, D68). That theme's comment colour reads 3.9:1, so a comment inside a highlighted fence (`//`, `/* */`, `#`, `<!-- -->`) fails the build. Say it in the prose around the fence, or use a fence with no language, which is not highlighted.
- **Site constants**: `src/consts.ts` holds name, title, tagline, social URLs.
- **Utilities**: `src/utils.ts` has `slugify()`. `src/utils/posts.ts` provides `getSortedPosts()` and `getTagSlugMap()`; `src/utils/projects.ts` provides `getOrderedProjects()`, `PROJECT_ORDER` and `projectLead()`; `src/utils/experiences.ts` the roles; `src/utils/links.ts` `linkAttrs()`.
- **Tailwind never scans Spatial files** (KB spec 3.14): `tailwind.config.mjs` excludes `src/components/spatial/`, `src/layouts/SpatialLayout.astro` and each Spatial page (the tag pages by their folder). A word in a scanned file can add a rule to the showcase pages' stylesheet.

### Styling

Main site: plain CSS in `src/styles/spatial/` over the design system's tokens; never hard-code palette values in components. It honours reduced motion, reduced transparency, more contrast and forced colours; a pause button stops every loop; every page is complete without JavaScript (enhanced styles hang off `html.js`). Showcase pages: Tailwind CSS with `@tailwindcss/typography` over the tokens in `src/styles/global.css`, a grain overlay (`.grain-overlay`), and a 1440px shell with 96px side padding at desktop (`.shell`). The `.page-grad-*` background rules in `global.css` do not reach the built stylesheet today: `BaseLayout` builds the class name at run time, so Tailwind drops them and the pages paint the flat `--surface` colour (a showcase follow-up).

## Environment Variables

All are optional:
- `PUBLIC_GTAG_MEASUREMENT_ID` — GA4 measurement ID (public, client-side; declared in the `astro.config.mjs` env schema)
- `GISCUS_REPO`, `GISCUS_REPO_ID`, `GISCUS_CATEGORY`, `GISCUS_CATEGORY_ID` — Giscus comments config (build-time only, via `loadEnv`)
