import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hatsOf, numberWord, ringOffset, ringPose, toolbox } from './home.ts';

// The aliases of src/data/spatial/tools.json that these tags reach, the toolbox's tools in order, the
// featured projects in PROJECT_ORDER and the hats' tools, as they stand once step 6 is built.
const ALIASES = { Flutter: ['Flutter', 'Flutter'], Dart: ['Dart', 'Dart'], Firebase: ['Firebase', 'Firebase'], '.NET 9': ['.NET 9', '.NET'], 'C#': ['C#', 'C#'] };
const TOOLS = ['.NET', 'C#', 'TypeScript', 'Angular', 'NestJS', 'NodeJS', 'Flutter', 'Dart', 'AWS', 'MySQL', 'Postgres', 'Redis', 'Docker', 'Firebase', 'Stripe', 'DataDog', 'Kafka', 'Claude', 'Gemini'];
const FEATURED = [
  { id: 'hanotna-app', name: 'Hanotna', version: '4.9.0', kind: 'app', tags: ['Flutter', 'Dart', 'Firebase', 'Point of sale', 'Arabic', 'RTL', 'Algeria'] },
  { id: 'joeinz-design-system', name: 'Joe Inz DS', version: '1.1.0', kind: 'package', tags: ['Design System', 'Design Tokens', 'Typography', 'Arabic', 'RTL', 'Accessibility'] },
  { id: 'inzsh-zsh-theme', name: 'InZsh', version: '2.0.2', kind: 'package', tags: ['Zsh', 'Shell', 'Oh My Zsh', 'Powerline', 'JoeInz Design System', 'WCAG AA by design', 'ShellSpec'] }
];
const HATS = [
  { slug: 'backend-development', title: 'Backend & API Development', tools: ['.NET', 'C#', 'NestJS', 'NodeJS', 'Postgres', 'Redis', 'Kafka'] },
  { slug: 'frontend-development', title: 'Web & Mobile Frontend Development', tools: ['Angular', 'TypeScript', 'Flutter', 'Dart'] },
  { slug: 'project-management', title: 'Technical Project Management', tools: [] },
  { slug: 'product-ownership', title: 'Product Ownership Management', tools: [] }
];

test('a count in words up to twenty, in digits after (spec 3.2)', () => {
  assert.deepEqual([numberWord(4), numberWord(11), numberWord(20), numberWord(21)], ['four', 'eleven', 'twenty', '21']);
});

test('the toolbox: 12 tools with proof and 7 in the kit; Flutter and Dart show up twice, projects before hats (spec 3.3, D16)', () => {
  const proofs = toolbox(TOOLS, FEATURED, HATS, ALIASES);
  assert.deepEqual(proofs.map((tool) => tool.name), TOOLS);
  assert.equal(proofs.filter((tool) => tool.evidence.length > 0).length, 12);
  assert.deepEqual(proofs.filter((tool) => tool.evidence.length === 0).map((tool) => tool.name), ['AWS', 'MySQL', 'Docker', 'Stripe', 'DataDog', 'Claude', 'Gemini']);
  const count = Object.fromEntries(proofs.map((tool) => [tool.name, tool.evidence.length]));
  assert.deepEqual([count.Flutter, count.Dart, count.Firebase, count['.NET'], count.Kafka], [2, 2, 1, 1, 1]);
  assert.deepEqual(proofs.find((tool) => tool.name === 'Flutter').evidence, [
    { kind: 'project', id: 'hanotna-app', label: 'Hanotna', meta: 'v4.9.0 · in production · Flutter, Dart, Firebase' },
    { kind: 'hat', id: 'frontend-development', label: 'Web & Mobile Frontend Development', meta: 'One of my four hats' }
  ]);
});

test('a project item says open source for a package or a sample and leaves out a missing version; with nothing tagged nothing has proof', () => {
  const [item] = toolbox(['.NET'], [{ id: 'data-seeder-dotnet', name: 'Data Seeder for .NET', kind: 'package', tags: ['C#', '.NET 9'] }], [], ALIASES)[0].evidence;
  assert.equal(item.meta, 'open source · C#, .NET 9');
  assert.equal(toolbox(TOOLS, [], HATS.map((hat) => ({ ...hat, tools: [] })), ALIASES).every((tool) => tool.evidence.length === 0), true);
});

test('a tool\'s own proof adds extra projects, then (after the hats) roles; a featured project is not listed twice; a name the content lacks stops the build', () => {
  const extra = {
    proof: { '.NET': { projects: ['data-seeder-dotnet', 'hanotna-app'], roles: ['06-teknika-backend-lead'] } },
    projects: [
      { id: 'data-seeder-dotnet', name: 'Data Seeder for .NET', version: '1.0.0', kind: 'package', tags: ['C#', '.NET 9'] },
      { id: 'hanotna-app', name: 'Hanotna', kind: 'app', tags: ['.NET 9'] }
    ],
    roles: [{ id: '06-teknika-backend-lead', roleName: 'Backend Team Lead', companyName: 'TeknikaCorp' }, { id: 'x', roleName: 'r', companyName: 'c' }]
  };
  const featured = [{ id: 'hanotna-app', name: 'Hanotna', kind: 'app', tags: ['.NET 9'] }];
  const hats = [{ slug: 'backend-development', title: 'Backend', tools: ['.NET'] }];
  const [dotnet] = toolbox(['.NET'], featured, hats, ALIASES, extra);
  assert.deepEqual(dotnet.evidence, [
    { kind: 'project', id: 'hanotna-app', label: 'Hanotna', meta: 'in production · .NET 9' },
    { kind: 'project', id: 'data-seeder-dotnet', label: 'Data Seeder for .NET', meta: 'v1.0.0 · open source · C#, .NET 9', href: '/projects/#pj-card-data-seeder-dotnet' },
    { kind: 'hat', id: 'backend-development', label: 'Backend', meta: 'One of my one hats' },
    { kind: 'role', id: '06-teknika-backend-lead', label: 'Backend Team Lead · TeknikaCorp', meta: 'One of my two roles', href: '/about/#ab-card-06-teknika-backend-lead' }
  ]);
  assert.throws(() => toolbox(['.NET'], featured, hats, ALIASES, { ...extra, proof: { '.NET': { roles: ['nope'] } } }), /nope/);
  assert.throws(() => toolbox(['.NET'], featured, hats, ALIASES, { ...extra, proof: { '.NET': { projects: ['nope'] } } }), /nope/);
});

test('the hats as their windows show them; a role, a project or a recommendation the content lacks stops the build', () => {
  const roles = [{ id: '01-dubai-backend', roleName: 'Backend Engineer', companyName: 'Sweedy Portal' }];
  const projects = [{ id: 'dynamic-module-loader-dotnet', name: 'Dynamic Module Loader for .NET', version: '1.1.0' }, { id: 'hanotna-app', name: 'Hanotna', version: '4.9.0' }];
  const quotes = [{ slug: 'bryan-walsh', name: 'Bryan Walsh', pullQuote: 'q', shortTitle: 'Principal Engineer', shortRelation: 'managed Abdellah directly' }];
  const hat = { slug: 'backend-development', title: 'Backend & API Development', short: 'Backend & API', line: 'l', roles: ['01-dubai-backend'], projects: ['hanotna-app', 'dynamic-module-loader-dotnet'], tools: ['.NET'], quoteFrom: 'bryan-walsh' };
  assert.deepEqual(hatsOf([hat], roles, projects, quotes), [{
    slug: 'backend-development', title: 'Backend & API Development', short: 'Backend & API', line: 'l', tools: ['.NET'],
    roles: [{ id: '01-dubai-backend', label: 'Backend Engineer · Sweedy Portal' }],
    built: ['Hanotna · v4.9.0', 'Dynamic Module Loader for .NET · v1.1.0'],
    quote: { text: 'q', who: 'Bryan Walsh · Principal Engineer · managed Abdellah directly' }
  }]);
  // a hat with no roles, no project and no quote keeps its name and its line only
  const po = { slug: 'product-ownership', title: 'Product Ownership Management', short: 'Product Ownership', line: 'l', roles: [], projects: [], tools: [] };
  assert.deepEqual(hatsOf([po], roles, projects, quotes), [{ slug: po.slug, title: po.title, short: po.short, line: po.line, tools: [], roles: [], built: [], quote: undefined }]);
  assert.throws(() => hatsOf([{ ...hat, roles: ['06-teknika-backend-lead'] }], roles, projects, quotes), /06-teknika-backend-lead/);
  assert.throws(() => hatsOf([{ ...hat, projects: ['nope'] }], roles, projects, quotes), /nope/);
  assert.throws(() => hatsOf([{ ...hat, quoteFrom: 'erica-richards' }], roles, projects, quotes), /erica-richards/);
});

test('the featured row: each card\'s place from the front one, wrapping, and one pose per place (spec 3.5)', () => {
  const places = (front, n) => Array.from({ length: n }, (_, i) => ringOffset(i, front, n));
  assert.deepEqual(places(0, 3), [0, 1, -1]); // Hanotna in front, Joe Inz DS on its right, InZsh on its left
  assert.deepEqual(places(2, 3), [1, -1, 0]);
  assert.deepEqual(places(0, 4), [0, 1, -2, -1]);
  assert.deepEqual(places(0, 5), [0, 1, 2, -2, -1]);
  assert.deepEqual(ringPose(0), { transform: 'translateX(-50%) translateZ(0px) rotateY(0deg) scale(1)', opacity: '1', z: 3 });
  assert.deepEqual(ringPose(-1), { transform: 'translateX(calc(-50% - 19rem)) translateZ(-170px) rotateY(22deg) scale(0.92)', opacity: '1', z: 2 });
  assert.deepEqual(ringPose(3), ringPose(2));
});
