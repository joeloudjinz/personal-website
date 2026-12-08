/**
 * What the home page works out from its content (docs/03, spec 3.2, 3.3, 3.5): a count in words, the hats
 * as their windows show them, the toolbox's proof, and where each card of the featured row sits. The
 * career section reuses career.ts, as About does. The featured row's script imports ringOffset and ringPose.
 *
 * No Astro in here, so `node --test` can load it without a bundler (see home.test.mjs). Callers pass
 * plain values in.
 */
import { chipsOf } from './career.ts';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** A count as a word up to twenty, in digits after (spec 3.2): 4 gives "four". */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}

/** A hat as its file gives it: its file name, its title, and the fields of spec 2.4. */
export interface HatEntry {
  slug: string;
  title: string;
  short: string;
  line: string;
  roles: string[];
  projects: string[];
  tools: string[];
  quoteFrom?: string;
}

/** A hat as its window shows it. */
export interface Hat {
  slug: string;
  title: string;
  short: string;
  line: string;
  tools: string[];
  /** Each role it names, as "Backend Team Lead · TeknikaCorp". */
  roles: { id: string; label: string }[];
  /** Each project it names, as "Dynamic Module Loader for .NET · v1.1.0", in the hat's order. */
  built: string[];
  /** The live pull quote and who said it, when it names a recommendation. */
  quote?: { text: string; who: string };
}

/**
 * The hats as their windows show them (docs/03 §2, D13, D24): each role as "title · organisation", the
 * projects as "name · version", and the quote, the recommendation's live pull quote, with who said it as a
 * card's caption reads. Roles and projects are named by their id field, recommendations by file name. A name
 * the content does not have stops the build (spec 2.4).
 */
export function hatsOf(
  hats: readonly HatEntry[],
  roles: readonly { id: string; roleName: string; companyName: string }[],
  projects: readonly { id: string; name: string; version?: string }[],
  quotes: readonly { slug: string; name: string; pullQuote: string; shortTitle: string; shortRelation: string }[]
): Hat[] {
  return hats.map((hat) => {
    const named = <T>(list: readonly T[], id: string, key: (item: T) => string, what: string): T => {
      const item = list.find((each) => key(each) === id);
      if (!item) throw new Error(`[home] the hat "${hat.slug}" names the ${what} "${id}", and the content has none`);
      return item;
    };
    const built = hat.projects.map((id) => named(projects, id, (each) => each.id, 'project'));
    const quote = hat.quoteFrom === undefined ? undefined : named(quotes, hat.quoteFrom, (each) => each.slug, 'recommendation');
    return {
      slug: hat.slug,
      title: hat.title,
      short: hat.short,
      line: hat.line,
      tools: hat.tools,
      roles: hat.roles.map((id) => {
        const role = named(roles, id, (each) => each.id, 'role');
        return { id, label: `${role.roleName} · ${role.companyName}` };
      }),
      built: built.map((project) => (project.version ? `${project.name} · v${project.version}` : project.name)),
      quote: quote && { text: quote.pullQuote, who: `${quote.name} · ${quote.shortTitle} · ${quote.shortRelation}` }
    };
  });
}

/** One item of a tool's proof (spec 3.3): a featured project, an extra project, a hat or a role. */
export interface Evidence {
  kind: 'project' | 'hat' | 'role';
  /** The project's or role's id field, or the hat's file name: what a featured project's or a hat's link selects (sp:pick). */
  id: string;
  label: string;
  /** "v4.9.0 · in production · Flutter, Dart, Firebase", "One of my four hats" or "One of my ten roles". */
  meta: string;
  /** Set on an extra project and a role: the card on /projects/ or /about/ the link lands on, in place of a pick on home. */
  href?: string;
}

/** A toolbox tool with its proof. */
export interface ToolProof {
  name: string;
  evidence: Evidence[];
}

/** Proof a tool is given by name in src/data/spatial/tools.json, beyond what its tags and the hats give: project and role ids. */
export interface ExtraProof {
  projects?: readonly string[];
  roles?: readonly string[];
}

/**
 * The toolbox's proof (spec 3.3, A1): for each tool, in the toolbox's order, the featured projects whose
 * tags map to it through the alias map, then the extra projects its `proof` names (not twice when featured),
 * then the hats that list it, then the roles its `proof` names. A project item's line holds its version,
 * "in production" for an app or "open source" for a package or a sample, and its tools' labels; a hat item's
 * line is "One of my four hats", a role item's "One of my ten roles". An extra project links to its card on
 * /projects/ and a role to its card on /about/. Other projects and roles do not count. A tool with no item
 * goes to "Also in the kit". A project or role `proof` names that the content lacks stops the build.
 */
export function toolbox(
  tools: readonly string[],
  featured: readonly { id: string; name: string; version?: string; kind: string; tags: readonly string[] }[],
  hats: readonly { slug: string; title: string; tools: readonly string[] }[],
  aliases: Readonly<Record<string, readonly string[]>>,
  extra: {
    proof: Readonly<Record<string, ExtraProof>>;
    projects: readonly { id: string; name: string; version?: string; kind: string; tags: readonly string[] }[];
    roles: readonly { id: string; roleName: string; companyName: string }[];
  } = { proof: {}, projects: [], roles: [] }
): ToolProof[] {
  const describe = (project: (typeof featured)[number]) => {
    const { shown, extra: more } = chipsOf(project.tags, aliases);
    const marks = [...shown, ...more];
    return {
      project,
      tools: new Set(marks.map((mark) => mark.tool)),
      meta: [project.version && `v${project.version}`, project.kind === 'app' ? 'in production' : 'open source', marks.map((mark) => mark.label).join(', ')]
        .filter(Boolean)
        .join(' · ')
    };
  };
  const projects = featured.map(describe);
  const hatLine = `One of my ${numberWord(hats.length)} hats`;
  const roleLine = `One of my ${numberWord(extra.roles.length)} roles`;
  return tools.map((name) => {
    const given = extra.proof[name];
    const named = <T extends { id: string }>(list: readonly T[], id: string, what: string): T => {
      const item = list.find((each) => each.id === id);
      if (!item) throw new Error(`[home] the tool "${name}" has proof from the ${what} "${id}", and the content has none`);
      return item;
    };
    const featuredHere = projects.filter((each) => each.tools.has(name));
    const extras = (given?.projects ?? [])
      .filter((id) => !featuredHere.some((each) => each.project.id === id))
      .map((id) => describe(named(extra.projects, id, 'project')));
    const roles = (given?.roles ?? []).map((id) => named(extra.roles, id, 'role'));
    return {
      name,
      evidence: [
        ...featuredHere.map(({ project, meta }): Evidence => ({ kind: 'project', id: project.id, label: project.name, meta })),
        ...extras.map(({ project, meta }): Evidence => ({ kind: 'project', id: project.id, label: project.name, meta, href: `/projects/#pj-card-${project.id}` })),
        ...hats.filter((hat) => hat.tools.includes(name)).map((hat): Evidence => ({ kind: 'hat', id: hat.slug, label: hat.title, meta: hatLine })),
        ...roles.map((role): Evidence => ({ kind: 'role', id: role.id, label: `${role.roleName} · ${role.companyName}`, meta: roleLine, href: `/about/#ab-card-${role.id}` }))
      ]
    };
  });
}

/** Where card i sits from the front card f among n (spec 3.5): ((i − f + n + h) mod n) − h, with h = floor(n / 2). */
export function ringOffset(i: number, front: number, n: number): number {
  const h = Math.floor(n / 2);
  return ((i - front + n + h) % n) - h;
}

// The pose of each place from the front card (docs/03 §5): transform, opacity, stacking order.
const POSES: Record<string, [string, string, number]> = {
  '-2': ['translateX(calc(-50% - 30rem)) translateZ(-300px) rotateY(28deg) scale(0.86)', '0.7', 1],
  '-1': ['translateX(calc(-50% - 19rem)) translateZ(-170px) rotateY(22deg) scale(0.92)', '1', 2],
  '0': ['translateX(-50%) translateZ(0px) rotateY(0deg) scale(1)', '1', 3],
  '1': ['translateX(calc(-50% + 19rem)) translateZ(-170px) rotateY(-22deg) scale(0.92)', '1', 2],
  '2': ['translateX(calc(-50% + 30rem)) translateZ(-300px) rotateY(-28deg) scale(0.86)', '0.7', 1]
};

/**
 * A card's pose at its place from the front card.
 * shortcut: a card more than two places out takes the pose two out, so with six or more featured
 * projects the far cards share it; give them their own pose when the row grows that long.
 */
export function ringPose(offset: number): { transform: string; opacity: string; z: number } {
  const [transform, opacity, z] = POSES[String(Math.max(-2, Math.min(2, offset)))];
  return { transform, opacity, z };
}
