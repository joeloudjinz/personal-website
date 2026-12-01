/**
 * What the Projects page works out from the projects (docs/05, spec 3.2, 3.4; KB decisions D12, D15, D24): the
 * stacks a project can sit under and their labels, the filter's options with their counts, a card's meta line,
 * the kicker, and how many projects are open source.
 *
 * No imports and no Astro in here, so `node --test` can load it without a bundler (see projects.test.mjs), and
 * src/content.config.ts reads CATEGORY_IDS from it. Callers pass plain values in.
 */

/** The stacks, in the order the filter shows them (the design package's data/projects.json, `filters`). */
export const CATEGORY_IDS = ['net', 'ts', 'ui', 'flutter', 'php'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  net: '.NET',
  ts: 'TypeScript',
  ui: 'Design & UI',
  flutter: 'Flutter',
  php: 'PHP'
};

export interface StackOption {
  id: string;
  /** The label with its count, as the filter shows it: ".NET · 5". */
  label: string;
  /** What the summary under the filter says while this option is pressed: "5 of 11 · .NET". */
  summary: string;
}

/**
 * The filter's options, given each project's stacks: "All", then every stack that has a project, with its
 * count. A stack with none gets no option. When only "All" would remain the list is empty, and the page draws
 * no filter (spec 3.4).
 */
export function stackOptions(lists: readonly (readonly string[])[]): StackOption[] {
  const total = lists.length;
  const used = CATEGORY_IDS
    .map((id) => ({ id, count: lists.filter((list) => list.includes(id)).length }))
    .filter(({ count }) => count > 0)
    .map(({ id, count }) => ({
      id,
      label: `${CATEGORY_LABELS[id]} · ${count}`,
      summary: `${count} of ${total} · ${CATEGORY_LABELS[id]}`
    }));
  return used.length === 0 ? [] : [{ id: 'all', label: `All · ${total}`, summary: `All ${total} projects` }, ...used];
}

/**
 * A card's meta line (docs/05, D12, D24): its version, or "Sample project" for a sample without one; and its
 * status pill, worked out: "In production" for an app, "In progress" while it is under construction, "Older"
 * for an older one, in that order when more than one would apply. Empty when there is nothing to say.
 */
export function projectMeta(project: { version?: string; kind: string; isUnderConstruction?: boolean; isOlder?: boolean }): {
  version: string;
  status: { label: string; className: string } | null;
} {
  const version = project.version ? `v${project.version}` : project.kind === 'sample' ? 'Sample project' : '';
  const status = project.kind === 'app' ? { label: 'In production', className: 'pj-live' }
    : project.isUnderConstruction ? { label: 'In progress', className: '' }
    : project.isOlder ? { label: 'Older', className: 'pj-old' }
    : null;
  return { version, status };
}

/** A package link on nuget.org (spec 3.2). */
const NUGET = /^https:\/\/(www\.)?nuget\.org\//;

/** The kicker (spec 2.3, 3.2): the projects, the apps in production and the packages on NuGet. */
export function projectsKicker(projects: readonly { kind: string; publishedPackageLink?: string }[]): string {
  const live = projects.filter((project) => project.kind === 'app').length;
  const nuget = projects.filter((project) => NUGET.test(project.publishedPackageLink ?? '')).length;
  return `${projects.length} projects · ${live} in production · ${nuget} on NuGet`;
}

/**
 * How many projects are open source, for the intro's "…, nine of them open source." (D15, spec 3.2): those with a
 * public repository, a `demoLink`. Hanotna and Joe Inz DS have none.
 */
export function openSource(projects: readonly { demoLink?: string }[]): number {
  return projects.filter((project) => Boolean(project.demoLink?.trim())).length;
}
