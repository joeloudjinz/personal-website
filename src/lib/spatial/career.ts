/**
 * What the About page works out from the roles, the places and the recommendations:
 * the career summary and the place control's options, the map's lines and geometry,
 * a role card's chips, At a glance, the timeline with its gap, and which recommendation
 * sits in which role. Home's career section reuses it in step 6.
 *
 * No Astro in here, so `node --test` can load it without a bundler (see
 * career.test.mjs). Callers pass plain values in.
 */

/** A place on the career map, as src/data/spatial/career.json holds it. */
export interface Place {
  name: string;
  short: string;
  /** As running text writes it: "USA", "Sweden", "the UAE". */
  country: string;
  lat: number;
  lon: number;
  /** Where the map writes the name: "below" the marker, or to its "right". */
  label: string;
  /** Seconds for a packet to travel the arc and back. Home has no arc. */
  trip?: number;
  home?: boolean;
}

/** What the page reads from an experience. Months are "2019-08"; an ongoing role ends "Present". */
export interface RoleFacts {
  id: string;
  place: string;
  start: string;
  end: string;
  workType: string;
}

const MONTH = /^(\d{4})-\d{2}$/;
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const firstYear = (roles: readonly RoleFacts[]): number => Math.min(...roles.map((role) => yearOf(role.start) ?? Infinity));

/** The year of a "2019-08" month, or null for an ongoing role's end ("Present"). */
export function yearOf(month: string): number | null {
  const match = MONTH.exec(month);
  return match ? Number(match[1]) : null;
}

/** "10 roles · 4 places · since 2019": every role, the places they were in, and the year the first started (spec 3.2). */
export function careerSummary(roles: readonly RoleFacts[]): string {
  const places = new Set(roles.map((role) => role.place)).size;
  return `${count(roles.length, 'role', 'roles')} · ${count(places, 'place', 'places')} · since ${firstYear(roles)}`;
}

/**
 * The place control's options: "All places", then each place that has a role, in the
 * order of the places data, each with the summary the page shows while it is pressed
 * ("Sweden · 1 role"). A place with no role gets no option, and when no place has one
 * the list is empty: no control is drawn (spec 3.4).
 */
export function placeOptions(roles: readonly RoleFacts[], places: Readonly<Record<string, Place>>): { id: string; label: string; summary: string }[] {
  const used = Object.entries(places)
    .map(([id, place]) => ({ id, place, n: roles.filter((role) => role.place === id).length }))
    .filter(({ n }) => n > 0)
    .map(({ id, place, n }) => ({ id, label: place.name, summary: `${place.name} · ${count(n, 'role', 'roles')}` }));
  return used.length === 0 ? [] : [{ id: 'all', label: 'All places', summary: careerSummary(roles) }, ...used];
}

/**
 * A place's line under its name on the map (spec 3.2). Home: "Home base". Any other
 * place: its first year, then "→" and its last year, or "today" while a role there
 * goes on, when the two differ; then "· N roles" when it has more than one.
 */
export function mapSub(roles: readonly RoleFacts[], home: boolean): string {
  if (home) return 'Home base';
  const ends = roles.map((role) => yearOf(role.end));
  const last = ends.includes(null) ? 'today' : String(Math.max(...ends.map((end) => end ?? 0)));
  const first = String(firstYear(roles));
  const years = first === last ? first : `${first} → ${last}`;
  return roles.length > 1 ? `${years} · ${roles.length} roles` : years;
}

/** "Remote · Florida, USA": how the role was worked, and where the team was (D24). */
export function whereLine(workType: string, placeName: string): string {
  return `${workType.charAt(0).toUpperCase()}${workType.slice(1)} · ${placeName}`;
}

/** "USA, Sweden and the UAE". */
export function listJoin(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** A recommender's initials for the card's avatar (D24): "Ryan Ramchandar, P.Eng." gives "RR". */
export function initials(name: string): string {
  return name.split(',')[0].trim().split(/\s+/).map((word) => word[0]).join('').toUpperCase();
}

/** How many tool chips a collapsed role shows before "+N more" (docs/04). */
export const SHOWN_TOOLS = 5;

/**
 * A role's tags as chips (spec 3.6, docs/04). A tag the alias map knows becomes a tool
 * chip, labelled as the map says, once per tool even when several tags map to it; the
 * other tags are skills. A collapsed role shows the first five tools, then "+N more",
 * which counts the hidden tools and every skill.
 */
export function chipsOf(tags: readonly string[], aliases: Readonly<Record<string, readonly string[]>>) {
  const seen = new Set<string>();
  const tools: { label: string; tool: string }[] = [];
  const skills: string[] = [];
  for (const tag of tags) {
    const alias = Object.hasOwn(aliases, tag) ? aliases[tag] : undefined;
    if (!alias) {
      skills.push(tag);
    } else if (!seen.has(alias[1])) {
      seen.add(alias[1]);
      tools.push({ label: alias[0], tool: alias[1] });
    }
  }
  return {
    shown: tools.slice(0, SHOWN_TOOLS),
    extra: tools.slice(SHOWN_TOOLS),
    skills,
    more: Math.max(0, tools.length - SHOWN_TOOLS) + skills.length
  };
}

/**
 * At a glance (docs/04, spec 3.2): the number of roles and the year the first started;
 * the countries outside home where the teams were, in the order of the places data, and
 * whether every role was remote; the number of hats; the year the latest degree ended.
 */
export function glance(roles: readonly RoleFacts[], places: Readonly<Record<string, Place>>, hats: number, degreeEnds: readonly string[]) {
  const countries = [...new Set(Object.entries(places)
    .filter(([id, place]) => !place.home && roles.some((role) => role.place === id))
    .map(([, place]) => place.country))];
  return {
    roles: roles.length,
    since: firstYear(roles),
    countries: countries.length,
    countryList: listJoin(countries),
    allRemote: roles.every((role) => role.workType === 'remote'),
    hats,
    degreeYear: Math.max(...degreeEnds.map((end) => yearOf(end) ?? 0))
  };
}

/**
 * The timeline, latest first: every role, with the gap just above the role it follows,
 * between that role and the next one (docs/04). The gap's months run from that role's
 * end to the next role's start. Throws when the gap names a role the list does not hold,
 * or the latest one, which no role follows.
 */
export function timeline<T extends RoleFacts>(latestFirst: readonly T[], gapAfter: string):
  ({ kind: 'role'; role: T } | { kind: 'gap'; from: string; to: string })[] {
  const at = latestFirst.findIndex((role) => role.id === gapAfter);
  if (at < 1) throw new Error(`[about] the timeline's gap follows "${gapAfter}", and no role that another one follows has that id`);
  const items = latestFirst.map((role) => ({ kind: 'role' as const, role }));
  return [...items.slice(0, at), { kind: 'gap' as const, from: latestFirst[at].end, to: latestFirst[at - 1].start }, ...items.slice(at)];
}

/**
 * Which recommendations go in the row, and which sit inside a role's card (spec 3.7,
 * D17). `recs` come in id order; a pinned one names an experience's id field, and stays in the
 * row too when it says `alsoInRow`. Throws
 * when a pin names no role, or when two name the same role.
 */
export function pins<T extends { slug: string; pinToRole?: string; alsoInRow?: boolean }>(recs: readonly T[], roleIds: readonly string[]): { row: T[]; pinned: Map<string, T> } {
  const row: T[] = [];
  const pinned = new Map<string, T>();
  for (const rec of recs) {
    if (rec.pinToRole === undefined) {
      row.push(rec);
      continue;
    }
    if (!roleIds.includes(rec.pinToRole)) throw new Error(`[about] the recommendation "${rec.slug}" is pinned to "${rec.pinToRole}", and no experience has that id`);
    if (pinned.has(rec.pinToRole)) throw new Error(`[about] two recommendations are pinned to "${rec.pinToRole}"`);
    pinned.set(rec.pinToRole, rec);
    if (rec.alsoInRow) row.push(rec);
  }
  return { row, pinned };
}

/** The map's projection (the design package's data/places.json), on a viewBox of 0 0 1000 420. */
export function project(lat: number, lon: number): { x: number; y: number } {
  return { x: (lon + 100) / 170 * 1000, y: (70 - lat) * 1000 / 170 };
}

/** The faint grid: meridians every 15° from −90 to 60, parallels every 10° from 10 to 60 (docs/03). */
export function gridPath(): string {
  const parts: string[] = [];
  for (let lon = -90; lon <= 60; lon += 15) parts.push(`M${project(0, lon).x.toFixed(1)} 0V420`);
  for (let lat = 10; lat <= 60; lat += 10) parts.push(`M0 ${project(lat, 0).y.toFixed(1)}H1000`);
  return parts.join(' ');
}

/**
 * The arc from home to a place: a quadratic curve whose control point sits at the
 * midpoint, pushed 0.28 × the distance along the normal, always upward (docs/03, the
 * board's script).
 */
export function arcPath(home: { x: number; y: number }, to: { x: number; y: number }): string {
  const d = Math.hypot(to.x - home.x, to.y - home.y);
  let nx = (to.y - home.y) / d;
  let ny = -(to.x - home.x) / d;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const cx = (home.x + to.x) / 2 + nx * d * 0.28;
  const cy = (home.y + to.y) / 2 + ny * d * 0.28;
  return `M${home.x.toFixed(1)} ${home.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

/**
 * Where a marker's labels go (docs/03, the board): the name and its line under the
 * marker, centred, or to its right. On phones the short name, drawn larger with a halo,
 * takes their place, at the board's offsets from the marker.
 */
export function labelsAt({ x, y }: { x: number; y: number }, side: string):
  { anchor: 'start' | 'middle'; name: [string, string]; sub: [string, string]; short: [number, number] } {
  return side === 'right'
    ? { anchor: 'start', name: [(x + 16).toFixed(1), (y - 6).toFixed(1)], sub: [(x + 16).toFixed(1), (y + 14).toFixed(1)], short: [Math.round(x + 21), Math.round(y + 15)] }
    : { anchor: 'middle', name: [x.toFixed(1), (y + 32).toFixed(1)], sub: [x.toFixed(1), (y + 50).toFixed(1)], short: [Math.round(x), Math.round(y + 62)] };
}

/** The map's text alternative (docs/03): "Map: Florida, Sweden and Dubai, connected to home in Ain Salah, Algeria". */
export function mapLabel(places: readonly Place[]): string {
  const home = places.find((place) => place.home);
  const others = listJoin(places.filter((place) => !place.home).map((place) => place.short));
  return home ? `Map: ${others}, connected to home in ${home.name}` : `Map: ${others}`;
}
