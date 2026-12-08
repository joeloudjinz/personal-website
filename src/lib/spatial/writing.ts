/**
 * What the Writing page and the tag pages work out from the posts: the topic
 * control's options, the year groups, a row's date, the tag list.
 *
 * No Astro in here, so `node --test` can load it without a bundler (see
 * writing.test.mjs). Callers pass plain values in.
 */

/** The topics a post can carry, in the order the control shows them. The blog schema reads this list. */
export const TOPIC_IDS = ['prompts', 'design', 'soft', 'backend'] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export const TOPIC_LABELS: Record<TopicId, string> = {
  prompts: 'System prompts',
  design: 'System design',
  soft: 'Soft skills',
  backend: 'Backend'
};

export interface TopicOption {
  id: string;
  /** The label with its count, as the control shows it: "System design · 2". */
  label: string;
  /** What the summary beside the control says while this option is pressed. */
  summary: string;
}

/**
 * The options of the topic control, given each post's topic. "All" comes first,
 * then every topic that has a post. A topic with none gets no option. When no
 * post has a topic the list is empty: only "All" would remain, so no control is
 * drawn (spec rule 3.4).
 */
export function topicOptions(topics: readonly (TopicId | undefined)[]): TopicOption[] {
  const total = topics.length;
  const used = TOPIC_IDS
    .map((id) => ({ id, count: topics.filter((topic) => topic === id).length }))
    .filter(({ count }) => count > 0)
    .map(({ id, count }) => ({
      id,
      label: `${TOPIC_LABELS[id]} · ${count}`,
      summary: `${count} of ${total} · ${TOPIC_LABELS[id]}`
    }));
  return used.length === 0 ? [] : [{ id: 'all', label: `All · ${total}`, summary: 'Newest first' }, ...used];
}

/**
 * Whether a post with this topic is listed while `selected` is the pressed
 * option. A post with no topic is listed under "all" only.
 */
export function showsUnder(topic: string | undefined, selected: string): boolean {
  return selected === 'all' || topic === selected;
}

/** Posts grouped by the UTC year of their date: newest year first, newest post first inside each. */
export function postsByYear<T extends { date: Date }>(posts: readonly T[]): { year: number; posts: T[] }[] {
  const groups: { year: number; posts: T[] }[] = [];
  for (const post of [...posts].sort((a, b) => b.date.valueOf() - a.date.valueOf())) {
    const year = post.date.getUTCFullYear();
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.posts.push(post);
    else groups.push({ year, posts: [post] });
  }
  return groups;
}

/** A row's date, "Jan 04". The year is the group's heading. Dates are calendar days kept in UTC (spec rule 3.12). */
export function rowDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
}

export interface TagCount {
  slug: string;
  name: string;
  count: number;
}

/**
 * Every tag with the number of posts that carry it, in alphabetical order.
 * `names` maps a tag's slug to its display name (getTagSlugMap in
 * src/utils/posts.ts). `slugLists` holds, for each post, the slugs of its tags.
 */
export function tagCounts(names: ReadonlyMap<string, string>, slugLists: readonly (readonly string[])[]): TagCount[] {
  return [...names]
    .map(([slug, name]) => ({ slug, name, count: slugLists.filter((slugs) => slugs.includes(slug)).length }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}
