/**
 * Build-time invariants for the built site, run from astro.config.mjs on
 * `astro:build:done` (KB decision D22). Each build step of the Spatial v2
 * redesign adds the invariants of the page it builds.
 *
 * Self-contained on purpose: it imports nothing but node:fs, so `node --test`
 * can load it without a bundler. See buildCheck.test.mjs.
 */
import { readFileSync, readdirSync } from 'node:fs';

/**
 * Routes the site serves today. Losing one breaks inbound links, so it fails
 * the build. The tag pages are on the list too (KB decision D22: every URL).
 * Renaming or dropping a tag in a post moves or removes a public URL, and the
 * build says so. When that is meant, change this list in the same commit.
 */
export const REQUIRED_ROUTES = [
  '/',
  '/about',
  '/projects',
  '/posts',
  '/tags',
  '/404',
  '/my-dotnet-pair-programming-buddy-post',
  '/reliability-in-system-design',
  '/scalability-in-system-design',
  '/rest-api-interview-prep-cheatsheet',
  '/software-engineering-pro-assistant',
  '/why-managers-say-no-to-refactoring',
  '/system-prompt-frontend-test-architect',
  '/tags/ai',
  '/tags/backend-development',
  '/tags/c',
  '/tags/career-growth',
  '/tags/cheatsheet',
  '/tags/distributed-system',
  '/tags/engineering-management',
  '/tags/http',
  '/tags/interview-prep',
  '/tags/microservice',
  '/tags/net',
  '/tags/productivity',
  '/tags/refactoring',
  '/tags/reliability',
  '/tags/rest-api',
  '/tags/scalability',
  '/tags/soft-skills',
  '/tags/software-engineering',
  '/tags/system-design',
  '/tags/system-prompts',
  '/tags/testing',
  '/tags/web-frontend'
];

/** Board review notes and data placeholders from the design package. None may reach a visitor. */
const LEFTOVERS = [
  /\[KEEP THE /,
  /mailto:\[/,
  /\[3D bubble/,
  /\[Section text\]/,
  /\[Text shortened/,
  /\[Credit /
];

/** The route a file in the output directory is served at: `about/index.html` is `/about`. */
export function distPath(file: string): string {
  return '/' + file
    .replace(/\\/g, '/')
    .replace(/(^|\/)index\.html$/, '')
    .replace(/\.html$/, '')
    .replace(/^\/+|\/+$/g, '');
}

/** A page on SpatialLayout carries `data-sp-root` on its root element. */
export function isSpatialPage(html: string): boolean {
  return /<html[^>]*\sdata-sp-root[\s>=]/.test(html);
}

/** What is wrong with one built page. An empty list means nothing. */
export function pageProblems(path: string, html: string): string[] {
  const problems = LEFTOVERS
    .filter((pattern) => pattern.test(html))
    .map((pattern) => `${path}: a review note or placeholder is in the page (${pattern.source})`);

  if (isSpatialPage(html)) {
    const count = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (count !== 1) problems.push(`${path}: ${count} <h1> elements, and a page needs exactly one`);
  }
  return problems;
}

/** The required routes that are absent from a build. */
export function missingRoutes(builtRoutes: readonly string[]): string[] {
  const built = new Set(builtRoutes);
  return REQUIRED_ROUTES.filter((route) => !built.has(route));
}

/** A `class` attribute that holds `name` as one of its classes, in any position. */
const withClass = (name: string): string => `\\sclass="(?:[^"]*\\s)?${name}(?:\\s[^"]*)?"`;
const ROW = new RegExp(`<a\\b[^>]*${withClass('wr-row')}[^>]*>`, 'g');
const PILL = new RegExp(`<a\\b[^>]*${withClass('tg-pill')}[^>]*>`, 'g');

/**
 * Counts shown in labels, against what the built pages hold (spec 2.8).
 * `pages` maps a route to its HTML.
 * - The Writing page: the number in its kicker and in "All · n" is the number
 *   of rows it lists, and each topic's number is the number of rows that carry
 *   that topic.
 * - The tag index: the number on a pill is the number of rows on that tag's page.
 * A topic control or a tag pill the check cannot read is a problem too, so a
 * change to their markup fails the build instead of passing unchecked.
 * Only Spatial pages are read, and a page that shows none of these raises nothing.
 */
export function countProblems(pages: ReadonlyMap<string, string>): string[] {
  const rowsOf = (html: string): string[] => html.match(ROW) ?? [];
  const problems: string[] = [];

  for (const [path, html] of pages) {
    if (!isSpatialPage(html)) continue;
    const rows = rowsOf(html);

    const kicker = /(\d+) posts and counting/.exec(html);
    if (kicker && Number(kicker[1]) !== rows.length) {
      problems.push(`${path}: the kicker says ${kicker[1]} posts, and the page lists ${rows.length}`);
    }

    const control = /\sdata-seg="topic"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
    if (control !== undefined) {
      const options = [...control.matchAll(/<button\b[^>]*\sdata-value="([^"]*)"[^>]*>([^<]*)<\/button>/g)];
      const buttons = control.match(/<button\b/g)?.length ?? 0;
      if (options.length === 0 || options.length !== buttons) {
        problems.push(`${path}: the topic control holds ${buttons} option(s), and the check can read ${options.length}`);
      }
      for (const [, id, text] of options) {
        const shown = Number(/· (\d+)\s*$/.exec(text)?.[1]);
        const listed = id === 'all' ? rows.length : rows.filter((row) => row.includes(` data-topic="${id}"`)).length;
        if (shown !== listed) problems.push(`${path}: the option "${text.trim()}" does not match the ${listed} row(s) it would show`);
      }
    }

    for (const { 0: pill, index } of html.matchAll(PILL)) {
      const slug = /\shref="\/tags\/([^"\/]+)\/"/.exec(pill)?.[1];
      const shown = /^[^<]*<span class="tg-n">(\d+)/.exec(html.slice(index + pill.length))?.[1];
      if (!slug || !shown) {
        problems.push(`${path}: a tag pill the check cannot read: ${pill}`);
        continue;
      }
      const listed = rowsOf(pages.get(`/tags/${slug}`) ?? '').length;
      if (Number(shown) !== listed) problems.push(`${path}: the "${slug}" pill says ${shown}, and its page lists ${listed}`);
    }
  }
  return problems;
}

/** Reads the output directory and throws, naming every problem, if any invariant is broken. */
export function assertSpatialPages(distDir: URL): void {
  const files = readdirSync(distDir, { recursive: true })
    .map((entry) => String(entry).replace(/\\/g, '/'))
    .filter((name) => name.endsWith('.html'));

  const pages = new Map(files.map((file) => [distPath(file), readFileSync(new URL(file, distDir), 'utf8')] as const));

  const problems = [
    ...missingRoutes([...pages.keys()]).map((route) => `${route}: this route is no longer built`),
    ...[...pages].flatMap(([path, html]) => pageProblems(path, html)),
    ...countProblems(pages)
  ];

  if (problems.length > 0) {
    throw new Error(
      `[spatial] The built site breaks ${problems.length} invariant(s):\n  ${problems.join('\n  ')}`
    );
  }
}
