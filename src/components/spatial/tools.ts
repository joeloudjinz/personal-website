/**
 * Toolbox data. A tool with evidence becomes a button with a count and a "shows up in" list.
 * A tool with no evidence goes to "Also in the kit" as a plain label, so nothing opens empty.
 *
 * Logos: put a file named after the tool's slug in src/assets/tools/ (for example docker.svg).
 * Without a file, the tool shows its drawn glyph from glyphs.ts.
 */

export type EvidenceKind = 'project' | 'service' | 'role' | 'post';

export interface Evidence {
  kind: EvidenceKind;
  /** What it is: a project, a service, a role or a post title. */
  label: string;
  /** One short line of context. */
  meta?: string;
  /** Where it lives on your site. */
  href: string;
  /** Link text. */
  cta: string;
}

export interface Tool {
  name: string;
  /** Logo file name (without extension) in src/assets/tools/, and the glyph key. */
  slug: string;
  evidence: Evidence[];
}

// Evidence that already exists on the site: the featured projects (Hanotna, Joe Inz DS, InZsh) and the hats.
// Point the hrefs at your real routes. Projects say "in production" (apps) or "open source" (packages, samples).
const hanotna: Evidence = {
  kind: 'project',
  label: 'Hanotna',
  meta: 'v4.9.0 · in production · Flutter, Firebase',
  href: '#built',
  cta: 'Open the project',
};
const backendHat: Evidence = {
  kind: 'service',
  label: 'Backend & API Development',
  meta: 'One of my four hats',
  href: '#hats',
  cta: 'See this hat',
};
const frontendHat: Evidence = {
  kind: 'service',
  label: 'Web & Mobile Frontend Development',
  meta: 'One of my four hats',
  href: '#hats',
  cta: 'See this hat',
};

// Add roles and posts as you tag them, e.g.
// { kind: 'role', label: 'Backend Team Lead · TeknikaCorp', meta: 'Dec 2023 → May 2024', href: '/about#teknikacorp', cta: 'Read the role' }
export const tools: Tool[] = [
  { name: '.NET', slug: 'dotnet', evidence: [backendHat] },
  { name: 'C#', slug: 'csharp', evidence: [backendHat] },
  { name: 'TypeScript', slug: 'typescript', evidence: [frontendHat] },
  { name: 'Angular', slug: 'angular', evidence: [frontendHat] },
  { name: 'NestJS', slug: 'nestjs', evidence: [backendHat] },
  { name: 'NodeJS', slug: 'nodejs', evidence: [backendHat] },
  { name: 'Flutter', slug: 'flutter', evidence: [hanotna, frontendHat] },
  { name: 'Dart', slug: 'dart', evidence: [frontendHat] },
  { name: 'AWS', slug: 'aws', evidence: [] },
  { name: 'MySQL', slug: 'mysql', evidence: [] },
  { name: 'Postgres', slug: 'postgres', evidence: [backendHat] },
  { name: 'Redis', slug: 'redis', evidence: [backendHat] },
  { name: 'Docker', slug: 'docker', evidence: [] },
  { name: 'Firebase', slug: 'firebase', evidence: [hanotna] },
  { name: 'Stripe', slug: 'stripe', evidence: [] },
  { name: 'DataDog', slug: 'datadog', evidence: [] },
  { name: 'Kafka', slug: 'kafka', evidence: [backendHat] },
  { name: 'Claude', slug: 'claude', evidence: [] },
  { name: 'Gemini', slug: 'gemini', evidence: [] },
];
