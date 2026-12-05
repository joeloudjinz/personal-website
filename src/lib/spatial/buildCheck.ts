/**
 * Build-time invariants for the built site, run from astro.config.mjs on
 * `astro:build:done` (KB decision D22). Each build step of the Spatial v2
 * redesign adds the invariants of the page it builds.
 *
 * Self-contained on purpose: it imports nothing but node:fs, so `node --test`
 * can load it without a bundler. See buildCheck.test.mjs.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';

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
  '/tags/web-frontend',
  // the three showcase pages, built here and deployed to their own subdomains (scripts/subdomain/)
  '/inzsh',
  '/joeinz-ds',
  '/hanotna-app'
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

/** The light theme's code fence, `--cream-deep` (post.css). Every light code colour must read 4.5:1 on it (KB D48). */
const FENCE = '#EEE2C6';
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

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

    // an h2 titled "Contact" or "Main" would take #contact or #main from the contact card or the skip link
    // ids are read inside tags only, with comments, scripts and styles set aside: a post that shows id="…" in a code sample has no second element
    const ids = [...html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, '').matchAll(/<\w(?:[^>"']|"[^"]*"|'[^']*')*?\sid="([^"]*)"/g)].map(([, id]) => id);
    const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    if (twice.length > 0) problems.push(`${path}: an id used more than once: ${twice.join(', ')}`);

    const light = new Set([...html.matchAll(/--shiki-light:(#[0-9a-fA-F]{6})\b/g)].map(([, hex]) => hex.toUpperCase()));
    if (html.includes('class="astro-code') && light.size === 0) problems.push(`${path}: a code block whose light colours the check cannot read`);
    for (const hex of light) {
      const ratio = contrast(hex, FENCE);
      if (ratio < 4.5) problems.push(`${path}: the light code colour ${hex} reads ${ratio.toFixed(2)}:1 on the fence ${FENCE}, and code needs 4.5:1 (KB D48)`);
    }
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
 * Only Spatial pages are read. `/posts` must show the kicker, and the topic control
 * when a row carries a topic; `/tags` must hold one pill per built tag page. Any
 * other page that shows none of these raises nothing.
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
    // keyed on the route, so a reworded kicker or a renamed control fails instead of passing unread.
    // No control is right only when no row carries a topic (spec rule 3.4)
    const topical = rows.some((row) => row.includes(' data-topic="'));
    if (path === '/posts' && (!kicker || (control === undefined && topical))) {
      problems.push('/posts: the check cannot read the kicker ("… posts and counting") or the topic control (data-seg="topic")');
    }
    if (path === '/tags') {
      const routes = [...pages.keys()].filter((route) => /^\/tags\/[^/]+$/.test(route)).length;
      const pills = html.match(PILL)?.length ?? 0;
      if (pills !== routes) problems.push(`/tags: ${pills} tag pill(s), and ${routes} tag page(s) are built`);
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
    // the body is the article window's own content: it ends where that <div> closes, counted by depth, so an aside
    // or a section inside a post stays in it. GFM's hidden footnotes heading is not a section (see contentsOf).
    const rest = html.slice(body.index + body[0].length);
    let depth = 1;
    let end = -1;
    for (const tag of rest.matchAll(/<(\/?)div\b[^>]*>/g)) {
      depth += tag[1] ? -1 : 1;
      if (depth === 0) {
        end = tag.index;
        break;
      }
    }
    if (end < 0) {
      problems.push(`${path}: the check cannot find where the post's body ends`);
      return;
    }
    const heads = (rest.slice(0, end).match(/<h2\b[^>]*>/g) ?? []).filter((head) => !/\sid="footnote-label"/.test(head));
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
  recommendations: { slug: string; pinToRole?: string; alsoInRow?: boolean }[];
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

/** A row of a career list, as careerProblems reads it: a role card on About, a role row on home. */
interface CareerRow {
  place?: string;
  start: number;
}

/**
 * The place control, the summary and the map of a career section, against the rows of its list, on About and
 * on home (spec 3.2, 3.6). The summary and the "All places" option read "N roles · P places · since Y" for
 * every row; each other option offers a place the rows are in and counts its rows; the map draws exactly those
 * places away from home, and its line for a place counts its rows when it has more than one. `home` says
 * whether a place is home. Markup the check cannot read is a problem too.
 */
function careerProblems(html: string, rows: readonly CareerRow[], home: (place: string) => boolean, say: (text: string) => void): void {
  const since = Math.min(...rows.map((row) => row.start || Infinity));
  const places = [...new Set(rows.map((row) => row.place))];
  const inPlace = (place?: string): number => rows.filter((row) => row.place === place).length;
  const all = `${roleCount(rows.length)} · ${places.length} ${places.length === 1 ? 'place' : 'places'} · since ${since}`;
  const line = /\sdata-place-summary[^>]*>([^<]*)</.exec(html)?.[1];
  if (line !== all) say(`the career summary reads "${line ?? 'nothing'}", and the rows make it "${all}"`);
  const control = /\sdata-seg="place"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
  const options = [...(control ?? '').matchAll(/<button\b[^>]*>/g)].map(([tag]) => ({
    value: /\sdata-value="([^"]*)"/.exec(tag)?.[1],
    summary: /\sdata-summary="([^"]*)"/.exec(tag)?.[1] ?? ''
  }));
  if (options.length === 0 || options.some((option) => !option.value || !option.summary)) {
    say('a place control the check cannot read');
  } else {
    const offered = options.map((option) => option.value).filter((value) => value !== 'all');
    if ([...offered].sort().join() !== [...places].sort().join()) say(`the place control offers ${offered.join(', ')}, and the rows are in ${places.join(', ')}`);
    for (const { value, summary } of options) {
      const wanted = value === 'all' ? all : ` · ${roleCount(inPlace(value))}`;
      if (value === 'all' ? summary !== wanted : !summary.endsWith(wanted)) say(`the option "${value}" says "${summary}", and the rows make it "${value === 'all' ? '' : '…'}${wanted}"`);
    }
  }
  const markers = [...html.matchAll(/<g\b[^>]*\sdata-place="([^"]*)"[^>]*>([\s\S]*?)<\/g>/g)];
  if (markers.length === 0) say('the check finds no place on the map');
  for (const [tag, place, inner] of markers) {
    if (/\sdata-home[\s>=]/.test(tag)) continue;
    const sub = SUB.exec(inner)?.[1];
    const said = sub === undefined ? undefined : /· (\d+) roles$/.exec(sub)?.[1];
    const n = inPlace(place);
    if (sub === undefined) say(`the map's line for "${place}" cannot be read`);
    else if (n > 1 ? Number(said) !== n : said !== undefined) say(`the map says "${sub}" for "${place}", which has ${roleCount(n)}`);
  }
  // the map draws exactly the places the rows are in away from home, as the place control offers them
  const drawn = markers.filter(([tag]) => !/\sdata-home[\s>=]/.test(tag)).map(([, place]) => place);
  const away = places.filter((place) => !(place && home(place)));
  if ([...drawn].sort().join() !== [...away].sort().join()) say(`the map draws ${drawn.join(', ') || 'no place'} away from home, and the rows are away from home in ${away.join(', ')}`);
}

/**
 * The About page, against the content it comes from (spec 2.8, D22).
 * - Each experience has exactly one role card, and each card is an experience.
 * - Each recommendation is shown exactly once: inside the card of the role it is
 *   pinned to, or in the row when it is pinned to none (spec 3.7, D17); one pinned
 *   with alsoInRow is shown exactly twice, in its card and in the row (D95).
 * - At a glance: the roles, the countries outside home, the hats and the degree
 *   year match the content; "since" on it and on the career kicker is the year
 *   the first role started (spec 3.2).
 * - The place control, the summary and the map count the cards, as
 *   careerProblems checks them on About and home alike.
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

  // recommendations: once each, in the card of the role they are pinned to, or else in the row (twice, in both, with alsoInRow)
  const shown = [...html.matchAll(/\sdata-rec="([^"]*)"/g)].map(({ 1: slug, index }) => ({
    slug,
    role: cards.find((card) => index > card.at && index < card.end)?.id
  }));
  const where = (role?: string): string => (role ? `in the card of "${role}"` : 'in the row');
  for (const rec of content.recommendations) {
    const times = shown.filter((item) => item.slug === rec.slug);
    if (rec.alsoInRow && rec.pinToRole) {
      // pinned and kept in the row: once in its card and once in the row
      if (times.length !== 2 || times.filter((item) => item.role === rec.pinToRole).length !== 1 || times.filter((item) => !item.role).length !== 1) {
        say(`the recommendation "${rec.slug}" is shown ${times.length} time(s), and needs exactly two: ${where(rec.pinToRole)} and ${where()}`);
      }
    } else if (times.length !== 1) say(`the recommendation "${rec.slug}" is shown ${times.length} time(s), and needs exactly one`);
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

  // the place control, the summary and the map count each place's cards, as on home
  careerProblems(html, cards, (place) => !!content.places[place]?.home, say);
  return problems;
}

/** The frontmatter of every .md file in src/content/<folder>/ under `root`, with its file name. */
const entriesOf = (root: URL, folder: string): { slug: string; front: string }[] => readdirSync(new URL(`src/content/${folder}/`, root))
  .filter((name) => name.endsWith('.md'))
  .map((name) => ({
    slug: name.replace(/\.md$/, ''),
    front: /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(new URL(`src/content/${folder}/${name}`, root), 'utf8'))?.[1] ?? ''
  }));
/** A frontmatter field written on one line, its quotes taken off; undefined when there is none. */
const fieldOf = (front: string, name: string): string | undefined =>
  new RegExp(`^${name}:[ \\t]*["']?([^"'\\r\\n]*?)["']?[ \\t]*$`, 'm').exec(front)?.[1];
/**
 * A frontmatter list written on one line in JSON's form, ["a", "b"]; an empty list when there is none.
 * A list it cannot read comes back as one entry that matches nothing, and the check reports it.
 */
const listOf = (front: string, name: string): string[] => {
  const text = new RegExp(`^${name}:[ \\t]*(\\[.*\\])[ \\t]*$`, 'm').exec(front)?.[1];
  if (text === undefined) return new RegExp(`^${name}:`, 'm').test(front) ? [`(unreadable ${name})`] : [];
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.map(String) : [`(unreadable ${name})`];
  } catch {
    return [`(unreadable ${name})`];
  }
};

/**
 * Reads, under `root`, the facts aboutProblems checks the About page against: the
 * frontmatter of the experiences, the recommendations, the hats and the degrees, and
 * the places of src/data/spatial/career.json. A field it cannot find is written so
 * that no card can match it, and the check reports it.
 */
export function readAboutContent(root: URL): AboutContent {
  return {
    roles: entriesOf(root, 'experiences').map(({ slug, front }) => ({ id: fieldOf(front, 'id') ?? `(no id in ${slug})`, place: fieldOf(front, 'place') ?? '(no place)' })),
    recommendations: entriesOf(root, 'recommendations').map(({ slug, front }) => ({ slug, pinToRole: fieldOf(front, 'pinToRole'), alsoInRow: fieldOf(front, 'alsoInRow') === 'true' })),
    hats: entriesOf(root, 'majorskills').length,
    degreeYear: Math.max(...entriesOf(root, 'education').map(({ front }) => Number(fieldOf(front, 'endDate')?.slice(0, 4)))),
    places: JSON.parse(readFileSync(new URL('src/data/spatial/career.json', root), 'utf8')).places
  };
}

/** What the home page is checked against, read from the content by readHomeContent. */
export interface HomeContent {
  /** Each experience's id field and place. */
  roles: { id: string; place: string }[];
  /** The places of src/data/spatial/career.json. */
  places: Record<string, { home?: boolean }>;
  /** Each hat's file name, in their order, with the roles and the tools it names. */
  hats: { slug: string; roles: string[]; tools: string[] }[];
  /** Each project's id field, whether it is featured, and its tags. */
  projects: { id: string; featured: boolean; tags: string[] }[];
  /** The toolbox's tools in their order, and the alias map from tags to tools (src/data/spatial/tools.json). */
  tools: string[];
  /** The project and role ids a tool's own "proof" in tools.json adds to its list. */
  proof: Record<string, { projects?: string[]; roles?: string[] }>;
  aliases: Record<string, string[]>;
  /** Each recommendation's file name, in id order. */
  recommendations: string[];
  /** The number of interests. */
  interests: number;
  /** Illustrations missing from src/assets/spatial/illustrations/, as "projects/<id field>" or "hats/<file name>". */
  missing: string[];
}

// Counts in words, as the page writes them (spec 3.2). Written again here, apart from home.ts, so the check stays its own.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const inWords = (n: number): string => WORDS[n] ?? String(n);
const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CARD3D = new RegExp(`<div\\b[^>]*${withClass('sp-card3d')}[^>]*>`, 'g');
const CARDBTN = new RegExp(`<button\\b[^>]*${withClass('sp-cardbtn')}[^>]*>`);

/**
 * The featured row (spec 3.5), on home and on Projects: each featured project once, the first card in front and only
 * it, named "… 1 of n", with a dot per card. `featured` holds the featured projects' id fields.
 */
function ringProblems(html: string, featured: readonly string[], say: (text: string) => void): void {
  const list = (items: readonly string[]): string => items.join(', ') || 'none';
  const cards = [...html.matchAll(CARD3D)];
  const shown = cards.map(([tag]) => /\sdata-project="([^"]*)"/.exec(tag)?.[1] ?? '(none)');
  if ([...shown].sort().join() !== [...featured].sort().join() || new Set(shown).size !== shown.length) {
    say(`the featured row shows ${list(shown)}, and the featured projects are ${list(featured)}, once each`);
  }
  if (cards.length > 0) {
    const fronts = cards.map(([tag]) => /\sclass="(?:[^"]*\s)?front(?:\s[^"]*)?"/.test(tag));
    if (!fronts[0] || fronts.filter(Boolean).length !== 1) say('the featured row does not start with its first card in front, and only that one');
    const first = html.slice(cards[0].index, cards.length > 1 ? cards[1].index : html.length);
    const name = /\saria-label="([^"]*)"/.exec(CARDBTN.exec(first)?.[0] ?? '')?.[1];
    if (!name?.endsWith(` 1 of ${cards.length}`)) say(`the front card is named "${name ?? 'nothing'}", and its name ends with "1 of ${cards.length}"`);
  }
  const dots = (html.match(/\sdata-ring-dot="/g) ?? []).length;
  if (dots !== cards.length) say(`the featured row has ${dots} dot(s) and ${cards.length} card(s)`);
}

/**
 * The home page, against the content it comes from (spec 2.8, D22).
 * - The career list holds each experience once; its place control, summary and map count the rows as on
 *   About (careerProblems); the heading's year is the first role's.
 * - One tab and one window per hat, in their order, each naming the roles and tools its file names, under a
 *   heading that counts the hats in words.
 * - The toolbox (spec 3.3): a tool shows up in the featured projects whose tags map to it, the projects and
 *   roles its own "proof" names, and the hats that list it. Those with proof are buttons, in the toolbox's order,
 *   whose proof list holds that many items; the rest are kit pills, in order; "Pick one…" only when a tool has proof; a hat's item
 *   counts the hats in words.
 * - The featured row holds each featured project once, the first card in front and only it, named "… 1 of n",
 *   with a dot per card.
 * - Kind words show every recommendation once, in id order; Field notes link to the four newest posts as the
 *   Writing page lists them; "When I'm not shipping" names every interest.
 * - Every project and every hat has its illustration file (spec 2.4).
 * Markup the check cannot read is a problem too, so a change to it fails the build instead of passing unchecked.
 */
export function homeProblems(pages: ReadonlyMap<string, string>, content: HomeContent): string[] {
  const html = pages.get('/');
  if (html === undefined) return [];
  if (!isSpatialPage(html)) return ['/: not built on SpatialLayout, so its invariants cannot be checked'];
  const problems: string[] = [];
  const say = (text: string): void => {
    problems.push(`/: ${text}`);
  };
  const same = (a: readonly string[], b: readonly string[]): boolean => a.join('\n') === b.join('\n');
  const list = (items: readonly string[]): string => items.join(', ') || 'none';

  // the career list: each experience once, counted as on About (spec 3.2, 3.6)
  const rows = [...html.matchAll(/<li\b[^>]*\sdata-role="([^"]*)"[^>]*\sdata-place="([^"]*)"[^>]*>([\s\S]*?)<\/li>/g)]
    .map(([, id, place, inner]) => ({ id, place, start: Number(/<time datetime="(\d{4})-\d{2}"/.exec(inner)?.[1]) }));
  if (rows.length === 0) say('the check finds no row in the career list');
  else if (rows.some((row) => !row.start)) say('a career row the check cannot read');
  for (const role of content.roles) {
    const n = rows.filter((row) => row.id === role.id).length;
    if (n !== 1) say(`the role "${role.id}" has ${n} row(s) in the career list, and needs exactly one`);
  }
  for (const id of new Set(rows.map((row) => row.id))) {
    if (!content.roles.some((role) => role.id === id)) say(`a career row for "${id}", which no experience has`);
  }
  careerProblems(html, rows, (place) => !!content.places[place]?.home, say);
  const since = Math.min(...rows.map((row) => row.start || Infinity));
  if (!html.includes(`have been since ${since}.`)) say(`the career heading does not give ${since}, the year the first role started`);

  // the hats (D13): one tab and one window per hat, in order, each naming what its file names
  const slugs = content.hats.map((hat) => hat.slug);
  const heading = /\sid="hats-h"[^>]*>([^<]*)</.exec(html)?.[1] ?? '';
  if (!heading.toLowerCase().startsWith(`${inWords(slugs.length)} hats`)) say(`the hats' heading reads "${heading}", and the content has ${slugs.length} hats`);
  const tabs = [...html.matchAll(/<button\b[^>]*\srole="tab"[^>]*\sdata-value="([^"]*)"/g)].map(([, value]) => value);
  if (!same(tabs, slugs)) say(`the hat tabs are ${list(tabs)}, and the hats, in order, ${list(slugs)}`);
  const windows = [...html.matchAll(/<div\b[^>]*\sdata-hat="([^"]*)"[^>]*>/g)];
  if (!same(windows.map(([, slug]) => slug), slugs)) say(`the hat windows are ${list(windows.map(([, slug]) => slug))}, and the hats, in order, ${list(slugs)}`);
  windows.forEach(({ 1: slug, index }, i) => {
    const hat = content.hats.find((each) => each.slug === slug);
    const end = i + 1 < windows.length ? windows[i + 1].index : html.indexOf('</section>', index);
    const inner = html.slice(index, end < 0 ? html.length : end);
    const roles = [...inner.matchAll(/\sdata-hat-role="([^"]*)"/g)].map(([, id]) => id);
    const tools = [...inner.matchAll(/\sdata-pick="tool:([^"]*)"/g)].map(([, name]) => name);
    if (hat && !same(roles, hat.roles)) say(`the hat "${slug}" names the roles ${list(roles)}, and its file ${list(hat.roles)}`);
    if (hat && !same(tools, hat.tools)) say(`the hat "${slug}" names the tools ${list(tools)}, and its file ${list(hat.tools)}`);
  });

  // the toolbox (spec 3.3, A1): a tool shows up in the featured projects whose tags map to it, then in the projects and roles its own proof names, and the hats that list it
  // the featured projects by tag, then the projects its own proof names (not twice), then the hats, then the roles it names
  const featuredBy = (tool: string): string[] =>
    content.projects.filter((project) => project.featured && project.tags.some((tag) => Object.hasOwn(content.aliases, tag) && content.aliases[tag][1] === tool)).map((project) => project.id);
  const shows = (tool: string): number =>
    featuredBy(tool).length + (content.proof[tool]?.projects ?? []).filter((id) => !featuredBy(tool).includes(id)).length +
    content.hats.filter((hat) => hat.tools.includes(tool)).length + (content.proof[tool]?.roles ?? []).length;
  const proven = content.tools.filter((tool) => shows(tool) > 0);
  const kit = content.tools.filter((tool) => shows(tool) === 0);
  const buttons = [...html.matchAll(/<button\b[^>]*\sdata-tool="([^"]*)"[^>]*>[\s\S]*?<\/button>/g)];
  if (!same(buttons.map(([, name]) => name), proven)) say(`the toolbox's tools with proof are ${list(buttons.map(([, name]) => name))}, and the content gives proof to ${list(proven)}`);
  for (const [, name] of buttons) {
    const n = shows(name);
    const proof = new RegExp(`\\sdata-proof="${literal(name)}"[^>]*>([\\s\\S]*?)</ul>`).exec(html)?.[1];
    const items = (proof?.match(/\sdata-ev[\s>=]/g) ?? []).length;
    if (proof === undefined || items !== n) {
      say(`"${name}" has ${proof === undefined ? 'no proof list' : `${items} item(s)`}, and shows up in ${n} place(s)`);
    }
  }
  const pills = [...html.matchAll(/\sdata-kit="([^"]*)"/g)].map(([, name]) => name);
  if (!same(pills, kit)) say(`the kit holds ${list(pills)}, and the tools without proof are ${list(kit)}`);
  if (html.includes('Pick one to see where it shows up.') !== proven.length > 0) {
    say(proven.length > 0 ? 'the toolbox\'s heading leaves out "Pick one", and tools have proof' : 'the toolbox\'s heading says "Pick one", and no tool has proof');
  }
  for (const [said, words] of html.matchAll(/One of my (\S+) hats/g)) {
    if (words !== inWords(slugs.length)) say(`a proof item reads "${said}", and the content has ${slugs.length} hats`);
  }
  for (const [said, words] of html.matchAll(/One of my (\S+) roles/g)) {
    if (words !== inWords(content.roles.length)) say(`a proof item reads "${said}", and the content has ${content.roles.length} roles`);
  }

  // the featured row (spec 3.5): each featured project once, the first in front and only it, a dot per card
  ringProblems(html, content.projects.filter((project) => project.featured).map((project) => project.id), say);

  // Kind words: every recommendation once, in id order (spec 3.7)
  const recs = [...html.matchAll(/\sdata-rec="([^"]*)"/g)].map(([, slug]) => slug);
  if (!same(recs, content.recommendations)) say(`Kind words show ${list(recs)}, and the recommendations, in id order, are ${list(content.recommendations)}`);

  // Field notes: the four newest posts, as the Writing page lists them
  const newest = (pages.get('/posts')?.match(ROW) ?? []).slice(0, 4).map((row) => /\shref="([^"]*)"/.exec(row)?.[1] ?? '(no href)');
  const notes = (html.match(/<a\b(?=[^>]*\sdata-note[\s>=])[^>]*>/g) ?? []).map((tag) => /\shref="([^"]*)"/.exec(tag)?.[1] ?? '(no href)');
  if (newest.length === 0) say('the check finds no post on the Writing page to compare Field notes with');
  else if (!same(notes, newest)) say(`Field notes link to ${list(notes)}, and the newest posts are ${list(newest)}`);

  // "When I'm not shipping": every interest
  const off = /<section\b[^>]*\sid="off"[^>]*>([\s\S]*?)<\/section>/.exec(html)?.[1];
  const named = (off?.match(/<dt[\s>]/g) ?? []).length;
  if (named !== content.interests) say(`"When I'm not shipping" names ${named} interest(s), and the content has ${content.interests}`);

  // every project and every hat has its illustration (spec 2.4)
  for (const path of content.missing) say(`there is no src/assets/spatial/illustrations/${path}.svg`);
  return problems;
}

/**
 * Reads, under `root`, the facts homeProblems checks the home page against: the frontmatter of the
 * experiences, the hats, the projects, the recommendations and the interests; the tools and the alias map of
 * src/data/spatial/tools.json; the places of src/data/spatial/career.json; and which project covers and hat
 * scenes are missing. A field it cannot find is written so that nothing on the page can match it.
 */
export function readHomeContent(root: URL): HomeContent {
  const tools = JSON.parse(readFileSync(new URL('src/data/spatial/tools.json', root), 'utf8'));
  const hats = entriesOf(root, 'majorskills')
    .map(({ slug, front }) => ({ slug, order: Number(fieldOf(front, 'order')), roles: listOf(front, 'roles'), tools: listOf(front, 'tools') }))
    .sort((a, b) => a.order - b.order)
    .map(({ slug, roles, tools: names }) => ({ slug, roles, tools: names }));
  const projects = entriesOf(root, 'projects').map(({ slug, front }) => ({
    id: fieldOf(front, 'id') ?? `(no id in ${slug})`,
    featured: fieldOf(front, 'isFeatured') === 'true',
    tags: listOf(front, 'tags')
  }));
  const drawn = (path: string): boolean => existsSync(new URL(`src/assets/spatial/illustrations/${path}.svg`, root));
  return {
    roles: entriesOf(root, 'experiences').map(({ slug, front }) => ({ id: fieldOf(front, 'id') ?? `(no id in ${slug})`, place: fieldOf(front, 'place') ?? '(no place)' })),
    places: JSON.parse(readFileSync(new URL('src/data/spatial/career.json', root), 'utf8')).places,
    hats,
    projects,
    tools: tools.tools.map((tool: { name: string }) => tool.name),
    proof: Object.fromEntries(tools.tools.flatMap((tool: { name: string; proof?: object }) => (tool.proof ? [[tool.name, tool.proof]] : []))),
    aliases: tools.aliases,
    recommendations: entriesOf(root, 'recommendations')
      .sort((a, b) => Number(fieldOf(a.front, 'id')) - Number(fieldOf(b.front, 'id')))
      .map(({ slug }) => slug),
    interests: entriesOf(root, 'interests').length,
    missing: [...projects.map(({ id }) => `projects/${id}`), ...hats.map(({ slug }) => `hats/${slug}`)].filter((path) => !drawn(path))
  };
}

/** What the Projects page is checked against, read from the content by readProjectsContent. */
export interface ProjectsContent {
  /**
   * Each project's id field; whether it is featured; its kind; whether it has a public repository (a demoLink) and a
   * package on nuget.org; and its categories.
   */
  projects: { id: string; featured: boolean; kind: string; open: boolean; nuget: boolean; categories: string[] }[];
}

const PJCARD = new RegExp(`<article\\b[^>]*${withClass('pj-card')}[^>]*>`, 'g');

/**
 * The Projects page, against the content it comes from (spec 2.8, D22).
 * - The grid holds each project exactly once (spec 2.3), each card under the stacks its file names.
 * - The filter offers All, then every stack a project sits under; each option's count is the number of cards it
 *   would show, and its summary says so; the summary under the filter reads as All's.
 * - The kicker counts the projects, the apps in production and the packages on NuGet; the grid's heading counts
 *   the projects in words, and the intro the projects with a public repository (D15).
 * - The closing note is there once, after the last card.
 * - The featured row, as on home (ringProblems).
 * Markup the check cannot read is a problem too, so a change to it fails the build instead of passing unchecked.
 */
export function projectsProblems(pages: ReadonlyMap<string, string>, content: ProjectsContent): string[] {
  const html = pages.get('/projects');
  if (html === undefined) return [];
  if (!isSpatialPage(html)) return ['/projects: not built on SpatialLayout, so its invariants cannot be checked'];
  const problems: string[] = [];
  const say = (text: string): void => {
    problems.push(`/projects: ${text}`);
  };
  const list = (items: readonly string[]): string => items.join(', ') || 'none';
  const sorted = (items: readonly string[]): string => [...items].sort().join(' ');
  const total = content.projects.length;

  // the grid: each project once, under its stacks (spec 2.3, D24)
  const cards = [...html.matchAll(PJCARD)].map(({ 0: tag, index }) => ({
    id: /\sdata-pj="([^"]*)"/.exec(tag)?.[1] ?? '(none)',
    cats: (/\sdata-cats="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ').filter(Boolean),
    index: index ?? 0
  }));
  if (cards.length === 0) {
    say('the check finds no project card in the grid');
    return problems;
  }
  const ids = cards.map((card) => card.id);
  const known = content.projects.map((project) => project.id);
  if (sorted(ids) !== sorted(known) || new Set(ids).size !== ids.length) say(`the grid shows ${list(ids)}, and the projects are ${list(known)}, once each`);
  for (const card of cards) {
    const project = content.projects.find((each) => each.id === card.id);
    if (project && sorted(card.cats) !== sorted(project.categories)) say(`the card "${card.id}" sits under ${list(card.cats)}, and its file names ${list(project.categories)}`);
  }

  // the filter (spec 3.2, 3.4): All, then each stack a project sits under, counted from the cards
  const control = /\sdata-seg="stack"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
  if (control === undefined) {
    say('the check finds no stack filter');
  } else {
    const options = [...control.matchAll(/<button\b[^>]*\sdata-value="([^"]*)"[^>]*\sdata-summary="([^"]*)"[^>]*>([^<]*)<\/button>/g)];
    const buttons = control.match(/<button\b/g)?.length ?? 0;
    if (options.length === 0 || options.length !== buttons) say(`the stack filter holds ${buttons} option(s), and the check can read ${options.length}`);
    const used = [...new Set(content.projects.flatMap((project) => project.categories))];
    const offered = options.map(([, id]) => id);
    if (offered[0] !== 'all' || sorted(offered.slice(1)) !== sorted(used)) say(`the stack filter offers ${list(offered)}, and it offers all, then ${list(used)}`);
    for (const [, id, summary, label] of options) {
      const shown = id === 'all' ? cards.length : cards.filter((card) => card.cats.includes(id)).length;
      if (Number(/· (\d+)\s*$/.exec(label)?.[1]) !== shown) say(`the option "${label.trim()}" does not match the ${shown} card(s) it would show`);
      const right = id === 'all' ? summary === `All ${cards.length} projects` : summary.startsWith(`${shown} of ${cards.length} · `);
      if (!right) say(`the option "${label.trim()}" says "${summary}" when pressed, for ${shown} of ${cards.length} card(s)`);
    }
  }
  const summary = /<p\b[^>]*\sdata-pj-summary[^>]*>([^<]*)<\/p>/.exec(html)?.[1]?.trim();
  if (summary !== `All ${cards.length} projects`) say(`the summary reads "${summary ?? 'nothing'}", and it reads "All ${cards.length} projects"`);

  // the counts, in digits and in words (spec 2.3, 3.2, D15)
  const live = content.projects.filter((project) => project.kind === 'app').length;
  const nuget = content.projects.filter((project) => project.nuget).length;
  const open = content.projects.filter((project) => project.open).length;
  const kicker = `${total} projects · ${live} in production · ${nuget} on NuGet`;
  if (!html.includes(kicker)) say(`the kicker does not read "${kicker}"`);
  if (!html.includes(`All ${inWords(total)}, by stack.`)) say(`the grid's heading does not read "All ${inWords(total)}, by stack."`);
  if (!html.includes(`, ${inWords(open)} of them open source.`)) say(`the intro does not say "${inWords(open)} of them open source", the projects with a public repository`);

  // the closing note: once, after the last card (docs/05)
  const notes = [...html.matchAll(/\sdata-pj-note[\s>=]/g)];
  if (notes.length !== 1 || (notes[0].index ?? 0) < cards[cards.length - 1].index) say(`the closing note is there ${notes.length} time(s), and it is there once, after the last card`);

  // the featured row, as on home (spec 3.5)
  ringProblems(html, content.projects.filter((project) => project.featured).map((project) => project.id), say);
  return problems;
}

/**
 * Reads, under `root`, the facts projectsProblems checks the Projects page against: each project's frontmatter.
 * A field it cannot find is written so that nothing on the page can match it.
 */
export function readProjectsContent(root: URL): ProjectsContent {
  return {
    projects: entriesOf(root, 'projects').map(({ slug, front }) => ({
      id: fieldOf(front, 'id') ?? `(no id in ${slug})`,
      featured: fieldOf(front, 'isFeatured') === 'true',
      kind: fieldOf(front, 'kind') ?? '(no kind)',
      open: Boolean(fieldOf(front, 'demoLink')?.trim()),
      nuget: /^https:\/\/(www\.)?nuget\.org\//.test(fieldOf(front, 'publishedPackageLink') ?? ''),
      categories: listOf(front, 'categories')
    }))
  };
}

/**
 * Reads the output directory and throws, naming every problem, if any invariant is broken.
 * `root` is the project's folder: About, home and Projects are checked against the content they come from.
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
    ...aboutProblems(pages, readAboutContent(root)),
    ...homeProblems(pages, readHomeContent(root)),
    ...projectsProblems(pages, readProjectsContent(root))
  ];

  if (problems.length > 0) {
    throw new Error(
      `[spatial] The built site breaks ${problems.length} invariant(s):\n  ${problems.join('\n  ')}`
    );
  }
}
