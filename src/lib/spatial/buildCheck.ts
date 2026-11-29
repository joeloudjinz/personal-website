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
/** A post's body window, and its contents panel with what the panel holds. */
const BODY = new RegExp(`<div\\b[^>]*${withClass('ps-article')}[^>]*>`);
const TOC = new RegExp(`<aside\\b[^>]*${withClass('ps-toc')}[^>]*>([\\s\\S]*?)</aside>`);
/** Every link whose rel holds `token` among its values, as its opening tag. */
const relLinks = (html: string, token: string): string[] =>
  html.match(new RegExp(`<a\\b[^>]*\\srel="(?:[^"]*\\s)?${token}(?:\\s[^"]*)?"[^>]*>`, 'g')) ?? [];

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

/**
 * The post pages, against the Writing page (spec 2.8). Its rows are every post,
 * newest first, so they say which posts are built and what each one's
 * neighbours are.
 * - Each post a row links to is built on SpatialLayout.
 * - Its rel="prev" link leads to the next older post and its rel="next" link to
 *   the next newer one; at either end the missing one is absent (docs/07).
 * - Its contents panel links to the h2s of its body, in order, and is absent
 *   when the body has fewer than two (spec 3.4). An h2 without an id cannot be
 *   linked to, and counts as a mismatch.
 * Markup the check cannot read is a problem too, so a change to it fails the
 * build instead of passing unchecked.
 */
export function postProblems(pages: ReadonlyMap<string, string>): string[] {
  const writing = pages.get('/posts');
  if (writing === undefined) return [];
  if (!isSpatialPage(writing)) return ['/posts: not built on SpatialLayout, so the posts cannot be checked'];
  const slugs = (writing.match(ROW) ?? []).map((row) => /\shref="\/([^"\/]+)\/"/.exec(row)?.[1]);
  if (slugs.length === 0) return ['/posts: the check finds no post row to follow'];
  const hrefsOf = (tags: string[]): string => tags.map((tag) => /\shref="([^"]*)"/.exec(tag)?.[1] ?? '(no href)').join(' ');
  const problems: string[] = [];

  slugs.forEach((slug, i) => {
    if (!slug) {
      problems.push('/posts: a post row whose link the check cannot read');
      return;
    }
    const path = `/${slug}`;
    const html = pages.get(path);
    if (html === undefined || !isSpatialPage(html)) {
      problems.push(`${path}: the Writing page lists this post, and it is not built on SpatialLayout`);
      return;
    }

    for (const [rel, other] of [['prev', slugs[i + 1]], ['next', slugs[i - 1]]] as const) {
      const found = hrefsOf(relLinks(html, rel));
      const wanted = other ? `/${other}/` : '';
      if (found !== wanted) {
        problems.push(`${path}: its rel="${rel}" link leads to ${found || 'nowhere'}, and the Writing page says ${wanted || 'nowhere'}`);
      }
    }

    const body = BODY.exec(html);
    if (!body) {
      problems.push(`${path}: the check cannot find the post's body`);
      return;
    }
    // the body runs to the first aside, nav or section after it: the panel, or what follows the article
    const rest = html.slice(body.index + body[0].length);
    const end = rest.search(/<(?:aside|nav|section)\b/);
    const heads = (end < 0 ? rest : rest.slice(0, end)).match(/<h2\b[^>]*>/g) ?? [];
    const ids = heads.length < 2 ? [] : heads.map((head) => /\sid="([^"]+)"/.exec(head)?.[1] ?? '(no id)');
    const toc = TOC.exec(html)?.[1];
    const listed = toc === undefined ? [] : [...toc.matchAll(/<a\b[^>]*\shref="#([^"]*)"/g)].map(([, id]) => id);
    if (listed.join(' ') !== ids.join(' ')) {
      problems.push(`${path}: the contents panel lists ${listed.join(', ') || 'nothing'}, and the body's h2s call for ${ids.join(', ') || 'none'}`);
    }
  });
  return problems;
}

/** What the About page is checked against, read from the content by readAboutContent. */
export interface AboutContent {
  /** Each experience's id field and place. */
  roles: { id: string; place: string }[];
  /** Each recommendation's file name, and the role it is pinned to. */
  recommendations: { slug: string; pinToRole?: string }[];
  /** The number of hats (src/content/majorskills). */
  hats: number;
  /** The year the latest degree ended. */
  degreeYear: number;
  /** The places of src/data/spatial/career.json. */
  places: Record<string, { country: string; home?: boolean }>;
}

const CARD = new RegExp(`<li\\b[^>]*${withClass('ab-role')}[^>]*>`, 'g');
const SUB = new RegExp(`<text\\b[^>]*${withClass('cm-sub')}[^>]*>([^<]*)</text>`);
const roleCount = (n: number): string => `${n} ${n === 1 ? 'role' : 'roles'}`;

/**
 * The About page, against the content it comes from (spec 2.8, D22).
 * - Each experience has exactly one role card, and each card is an experience.
 * - Each recommendation is shown exactly once: inside the card of the role it is
 *   pinned to, or in the row when it is pinned to none (spec 3.7, D17).
 * - At a glance: the roles, the countries outside home, the hats and the degree
 *   year match the content; "since" on it and on the career kicker is the year
 *   the first role started (spec 3.2).
 * - The place control offers exactly the places the cards are in, and each
 *   option's summary counts that place's cards; the map draws exactly those
 *   places away from home, and its line for each counts them too.
 * Markup the check cannot read is a problem too, so a change to it fails the
 * build instead of passing unchecked.
 */
export function aboutProblems(pages: ReadonlyMap<string, string>, content: AboutContent): string[] {
  const html = pages.get('/about');
  if (html === undefined) return [];
  if (!isSpatialPage(html)) return ['/about: not built on SpatialLayout, so its invariants cannot be checked'];
  const found = [...html.matchAll(CARD)];
  if (found.length === 0) return ['/about: the check finds no role card'];
  const problems: string[] = [];
  const say = (text: string): void => {
    problems.push(`/about: ${text}`);
  };

  // each card runs to the next one, and the last one to the end of the list
  const cards = found.map(({ 0: tag, index }, i) => {
    const next = i + 1 < found.length ? found[i + 1].index : html.indexOf('</ol>', index);
    const end = next < 0 ? html.length : next;
    return {
      at: index,
      end,
      id: /\sdata-role="([^"]+)"/.exec(tag)?.[1],
      place: /\sdata-place="([^"]+)"/.exec(tag)?.[1],
      start: Number(/<time datetime="(\d{4})-\d{2}"/.exec(html.slice(index, end))?.[1])
    };
  });
  if (cards.some((card) => !card.id || !card.place || !card.start)) say('a role card the check cannot read');
  for (const role of content.roles) {
    const n = cards.filter((card) => card.id === role.id).length;
    if (n !== 1) say(`the role "${role.id}" has ${n} card(s), and needs exactly one`);
  }
  for (const id of new Set(cards.map((card) => card.id))) {
    if (id && !content.roles.some((role) => role.id === id)) say(`a card for "${id}", which no experience has`);
  }

  // recommendations: once each, in the card of the role they are pinned to, or else in the row
  const shown = [...html.matchAll(/\sdata-rec="([^"]*)"/g)].map(({ 1: slug, index }) => ({
    slug,
    role: cards.find((card) => index > card.at && index < card.end)?.id
  }));
  const where = (role?: string): string => (role ? `in the card of "${role}"` : 'in the row');
  for (const rec of content.recommendations) {
    const times = shown.filter((item) => item.slug === rec.slug);
    if (times.length !== 1) say(`the recommendation "${rec.slug}" is shown ${times.length} time(s), and needs exactly one`);
    else if (times[0].role !== rec.pinToRole) say(`the recommendation "${rec.slug}" is shown ${where(times[0].role)}, and belongs ${where(rec.pinToRole)}`);
  }
  for (const slug of new Set(shown.map((item) => item.slug))) {
    if (!content.recommendations.some((rec) => rec.slug === slug)) say(`a recommendation "${slug}" the content does not have`);
  }

  // At a glance and the career kicker
  const since = Math.min(...cards.map((card) => card.start || Infinity));
  const tile = (name: string): RegExpExecArray | null => {
    const at = html.indexOf(` data-stat="${name}"`);
    return at < 0 ? null : /<p class="ab-num">([^<]*)<\/p>[\s\S]*?<p class="ab-detail">([^<]*)<\/p>/.exec(html.slice(at));
  };
  const countries = new Set(content.roles
    .filter((role) => !content.places[role.place]?.home)
    .map((role) => content.places[role.place]?.country ?? `(no place "${role.place}")`)).size;
  const glance = { roles: tile('roles'), countries: tile('countries'), hats: tile('hats'), degree: tile('degree') };
  if (!glance.roles || !glance.countries || !glance.hats || !glance.degree) say('an At a glance tile the check cannot read');
  if (glance.roles && (Number(glance.roles[1]) !== content.roles.length || Number(glance.roles[1]) !== cards.length)) {
    say(`At a glance says ${glance.roles[1]} roles, the content has ${content.roles.length} and the page ${cards.length} cards`);
  }
  if (glance.countries && Number(glance.countries[1]) !== countries) say(`At a glance says ${glance.countries[1]} countries, and the roles are in ${countries} outside home`);
  if (glance.hats && Number(glance.hats[1]) !== content.hats) say(`At a glance says ${glance.hats[1]} hats, and the content has ${content.hats}`);
  if (glance.degree && Number(glance.degree[2]) !== content.degreeYear) say(`At a glance gives the degree year ${glance.degree[2]}, and the content ${content.degreeYear}`);
  for (const [label, text] of [['At a glance', glance.roles?.[2]], ['the career kicker', /Career · since \d{4}/.exec(html)?.[0]]]) {
    if (!text?.endsWith(`since ${since}`)) say(`${label} reads "${text ?? 'nothing'}", and the first role started in ${since}`);
  }

  // the place control and the map count each place's cards
  const places = [...new Set(cards.map((card) => card.place))];
  const inPlace = (place?: string): number => cards.filter((card) => card.place === place).length;
  const control = /\sdata-seg="place"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
  const options = [...(control ?? '').matchAll(/<button\b[^>]*>/g)].map(([tag]) => ({
    value: /\sdata-value="([^"]*)"/.exec(tag)?.[1],
    summary: /\sdata-summary="([^"]*)"/.exec(tag)?.[1] ?? ''
  }));
  if (options.length === 0 || options.some((option) => !option.value || !option.summary)) {
    say('a place control the check cannot read');
  } else {
    const offered = options.map((option) => option.value).filter((value) => value !== 'all');
    if ([...offered].sort().join() !== [...places].sort().join()) say(`the place control offers ${offered.join(', ')}, and the cards are in ${places.join(', ')}`);
    for (const { value, summary } of options) {
      const wanted = value === 'all'
        ? `${roleCount(cards.length)} · ${places.length} ${places.length === 1 ? 'place' : 'places'} · since ${since}`
        : ` · ${roleCount(inPlace(value))}`;
      if (value === 'all' ? summary !== wanted : !summary.endsWith(wanted)) say(`the option "${value}" says "${summary}", and the cards make it "…${wanted}"`);
    }
  }
  const pins = [...html.matchAll(/<g\b[^>]*\sdata-place="([^"]*)"[^>]*>([\s\S]*?)<\/g>/g)];
  if (pins.length === 0) say('the check finds no place on the map');
  for (const [tag, place, inner] of pins) {
    if (/\sdata-home[\s>=]/.test(tag)) continue;
    const sub = SUB.exec(inner)?.[1];
    const said = sub === undefined ? undefined : /· (\d+) roles$/.exec(sub)?.[1];
    const n = inPlace(place);
    if (sub === undefined) say(`the map's line for "${place}" cannot be read`);
    else if (n > 1 ? Number(said) !== n : said !== undefined) say(`the map says "${sub}" for "${place}", which has ${roleCount(n)}`);
  }
  // the map draws exactly the places the cards are in away from home, as the place control offers them
  const drawn = pins.filter(([tag]) => !/\sdata-home[\s>=]/.test(tag)).map(([, place]) => place);
  const away = places.filter((place) => !(place && content.places[place]?.home));
  if ([...drawn].sort().join() !== [...away].sort().join()) say(`the map draws ${drawn.join(', ') || 'no place'} away from home, and the cards are away from home in ${away.join(', ')}`);
  return problems;
}

/**
 * Reads, under `root`, the facts aboutProblems checks the About page against: the
 * frontmatter of the experiences, the recommendations, the hats and the degrees, and
 * the places of src/data/spatial/career.json. A field it cannot find is written so
 * that no card can match it, and the check reports it.
 */
export function readAboutContent(root: URL): AboutContent {
  const entries = (folder: string) => readdirSync(new URL(`src/content/${folder}/`, root))
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({
      slug: name.replace(/\.md$/, ''),
      front: /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(new URL(`src/content/${folder}/${name}`, root), 'utf8'))?.[1] ?? ''
    }));
  const field = (front: string, name: string): string | undefined =>
    new RegExp(`^${name}:[ \\t]*["']?([^"'\\r\\n]*?)["']?[ \\t]*$`, 'm').exec(front)?.[1];
  return {
    roles: entries('experiences').map(({ slug, front }) => ({ id: field(front, 'id') ?? `(no id in ${slug})`, place: field(front, 'place') ?? '(no place)' })),
    recommendations: entries('recommendations').map(({ slug, front }) => ({ slug, pinToRole: field(front, 'pinToRole') })),
    hats: entries('majorskills').length,
    degreeYear: Math.max(...entries('education').map(({ front }) => Number(field(front, 'endDate')?.slice(0, 4)))),
    places: JSON.parse(readFileSync(new URL('src/data/spatial/career.json', root), 'utf8')).places
  };
}

/**
 * Reads the output directory and throws, naming every problem, if any invariant is broken.
 * `root` is the project's folder: the About page is checked against the content it comes from.
 */
export function assertSpatialPages(distDir: URL, root: URL): void {
  const files = readdirSync(distDir, { recursive: true })
    .map((entry) => String(entry).replace(/\\/g, '/'))
    .filter((name) => name.endsWith('.html'));

  const pages = new Map(files.map((file) => [distPath(file), readFileSync(new URL(file, distDir), 'utf8')] as const));

  const problems = [
    ...missingRoutes([...pages.keys()]).map((route) => `${route}: this route is no longer built`),
    ...[...pages].flatMap(([path, html]) => pageProblems(path, html)),
    ...countProblems(pages),
    ...postProblems(pages),
    ...aboutProblems(pages, readAboutContent(root))
  ];

  if (problems.length > 0) {
    throw new Error(
      `[spatial] The built site breaks ${problems.length} invariant(s):\n  ${problems.join('\n  ')}`
    );
  }
}
