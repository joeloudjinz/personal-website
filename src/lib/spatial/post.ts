/**
 * What a post page works out from its entry: the reading time, the date it shows,
 * its neighbours, and the contents panel's list.
 *
 * No Astro in here, so `node --test` can load it without a bundler (see
 * post.test.mjs). Callers pass plain values in.
 */

/**
 * Minutes to read a body at 200 words a minute, rounded up, never under one:
 * the formula the site has always used (KB decision D2). The words are the raw
 * source split on white space, as before, so no post's reading time moves.
 */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.ceil(body.split(/\s+/).length / 200));
}

/** A post's date as its header and previous/next show it, "Jan 03, 2026". Dates are calendar days kept in UTC (spec rule 3.12). */
export function postDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The posts either side of `index` in a list sorted newest first. Previous is
 * the next older post and Next the next newer one (docs/07). At either end the
 * missing one is null, and the page shows only the one that exists.
 */
export function neighbours<T>(posts: readonly T[], index: number): { older: T | null; newer: T | null } {
  return { older: posts[index + 1] ?? null, newer: posts[index - 1] ?? null };
}

/**
 * The contents panel's links: the body's h2s, in order. The panel is drawn only for two or more (spec rule 3.4).
 * GFM footnotes add a hidden h2, "footnote-label", to the headings Astro reports: it is not a section of the post.
 */
export function contentsOf(headings: readonly { depth: number; slug: string; text: string }[]): { id: string; label: string }[] {
  return headings
    .filter((heading) => heading.depth === 2 && heading.slug !== 'footnote-label')
    .map((heading) => ({ id: heading.slug, label: heading.text }));
}
