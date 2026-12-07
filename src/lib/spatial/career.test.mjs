import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcPath, careerSummary, chipsOf, glance, gridPath, initials, labelsAt, listJoin, mapLabel, mapSub, pins, placeOptions, project, timeline, whereLine, yearOf } from './career.ts';
// No Date is used here: months are "2019-08" strings. The zone is pinned all the same, as in the other date tests.
process.env.TZ = 'America/Los_Angeles';

// The places and the ten roles as they stand on 2026-11-29, latest first, as the About page reads them.
const PLACES = {
  florida: { name: 'Florida, USA', short: 'Florida', country: 'USA', lat: 28, lon: -82, label: 'below', trip: 3.6 },
  sweden: { name: 'Sweden', short: 'Sweden', country: 'Sweden', lat: 59.3, lon: 18.1, label: 'right', trip: 2.6 },
  dubai: { name: 'Dubai, UAE', short: 'Dubai', country: 'the UAE', lat: 25.2, lon: 55.3, label: 'below', trip: 3 },
  ainsalah: { name: 'Ain Salah, Algeria', short: 'Ain Salah', country: 'Algeria', lat: 27.2, lon: 2.5, label: 'below', home: true }
};
const role = (id, place, start, end) => ({ id, place, start, end, workType: 'remote' });
const ROLES = [
  role('10-amek-senior-engineer', 'sweden', '2026-04', 'Present'),
  role('09-solo-engineer', 'ainsalah', '2025-09', '2026-04'),
  role('08-teknika-senior-engineer', 'florida', '2025-02', '2025-09'),
  role('07-teknika-dev-manager', 'florida', '2024-05', '2025-02'),
  role('06-teknika-backend-lead', 'florida', '2023-12', '2024-05'),
  role('05-teknika-software-engineer', 'florida', '2023-08', '2023-12'),
  role('04-reineys-software-engineer', 'florida', '2023-04', '2023-08'),
  role('03-retavo-back-lead', 'florida', '2022-07', '2023-04'),
  role('02-assistt-full-stack', 'florida', '2021-04', '2022-07'),
  role('01-dubai-backend', 'dubai', '2019-08', '2019-10')
];
const inPlace = (place) => ROLES.filter((r) => r.place === place);

test('the career summary counts the roles and their places, from the year the first one started', () => {
  assert.equal(yearOf('2019-08'), 2019);
  assert.equal(yearOf('Present'), null);
  assert.equal(careerSummary(ROLES), '10 roles · 4 places · since 2019');
  assert.equal(careerSummary([ROLES[0]]), '1 role · 1 place · since 2026');
});

test('the place control offers All places, then each place with a role, each with the summary it shows', () => {
  assert.deepEqual(placeOptions(ROLES, PLACES), [
    { id: 'all', label: 'All places', summary: '10 roles · 4 places · since 2019' },
    { id: 'florida', label: 'Florida, USA', summary: 'Florida, USA · 7 roles' },
    { id: 'sweden', label: 'Sweden', summary: 'Sweden · 1 role' },
    { id: 'dubai', label: 'Dubai, UAE', summary: 'Dubai, UAE · 1 role' },
    { id: 'ainsalah', label: 'Ain Salah, Algeria', summary: 'Ain Salah, Algeria · 1 role' }
  ]);
  // a place with no role gets no option; with no role at all there is no control
  assert.deepEqual(placeOptions(ROLES.filter((r) => r.place !== 'dubai'), PLACES).map((o) => o.id), ['all', 'florida', 'sweden', 'ainsalah']);
  assert.deepEqual(placeOptions([], PLACES), []);
});

test('a place\'s line on the map: its years, then its roles when it has more than one; home is home', () => {
  assert.equal(mapSub(inPlace('florida'), false), '2021 → 2025 · 7 roles');
  assert.equal(mapSub(inPlace('sweden'), false), '2026 → today');
  assert.equal(mapSub(inPlace('dubai'), false), '2019');
  assert.equal(mapSub(inPlace('ainsalah'), true), 'Home base');
});

test('small words: where a role was, a list in a sentence, a recommender\'s initials', () => {
  assert.equal(whereLine('remote', 'Florida, USA'), 'Remote · Florida, USA');
  assert.equal(listJoin(['USA', 'Sweden', 'the UAE']), 'USA, Sweden and the UAE');
  assert.equal(listJoin(['USA', 'Sweden']), 'USA and Sweden');
  assert.equal(listJoin(['USA']), 'USA');
  assert.equal(initials('Ryan Ramchandar, P.Eng.'), 'RR');
  assert.equal(initials('Bryan Walsh'), 'BW');
});

// The alias map of src/data/spatial/tools.json: tag → [the chip's label, the tool].
const ALIASES = { '.NET': ['.NET', '.NET'], 'NET Core': ['.NET Core', '.NET'], 'C#': ['C#', 'C#'], Angular: ['Angular', 'Angular'],
  Typescript: ['TypeScript', 'TypeScript'], PostgreSQL: ['PostgreSQL', 'Postgres'], NestJS: ['NestJS', 'NestJS'], NodeJS: ['Node.js', 'NodeJS'],
  Flutter: ['Flutter', 'Flutter'], Dart: ['Dart', 'Dart'], MySQL: ['MySQL', 'MySQL'], AWS: ['AWS', 'AWS'], 'AWS SES': ['AWS', 'AWS'],
  Stripe: ['Stripe', 'Stripe'], DataDog: ['DataDog', 'DataDog'], 'Firebase Auth': ['Firebase', 'Firebase'], 'Firebase FCM': ['Firebase', 'Firebase'],
  Claude: ['Claude', 'Claude'] };

test('a role\'s chips: each tool once, five shown, then "+N more" for the hidden tools and every skill', () => {
  // Senior Software Engineer at TeknikaCorp: AWS SES and the two Firebase tags fold into one chip each
  const senior = chipsOf(['NET Core', 'C#', 'Angular', 'Typescript', 'AWS', 'Troubleshooting', 'Debugging', 'Stripe', 'DataDog',
    'Firebase Auth', 'Firebase FCM', 'AWS SES', 'Agile Scrum', 'Jira', 'Confluence', 'Collaboration', 'Communication'], ALIASES);
  assert.deepEqual(senior.shown.map((c) => c.label), ['.NET Core', 'C#', 'Angular', 'TypeScript', 'AWS']);
  assert.deepEqual(senior.shown.map((c) => c.tool), ['.NET', 'C#', 'Angular', 'TypeScript', 'AWS']);
  assert.deepEqual(senior.extra.map((c) => c.label), ['Stripe', 'DataDog', 'Firebase']);
  assert.deepEqual(senior.skills, ['Troubleshooting', 'Debugging', 'Agile Scrum', 'Jira', 'Confluence', 'Collaboration', 'Communication']);
  assert.equal(senior.more, 10);
  // Fullstack Engineer at Assistt: eight tools and one skill
  const assistt = chipsOf(['NestJS', 'NodeJS', 'Typescript', 'Dart', 'Flutter', 'Angular', 'MySQL', 'Firebase Auth', 'Firebase FCM', 'Agile Scrum'], ALIASES);
  assert.deepEqual(assistt.shown.map((c) => c.label), ['NestJS', 'Node.js', 'TypeScript', 'Dart', 'Flutter']);
  assert.equal(assistt.more, 4);
  // Backend Engineer at Sweedy Portal: one tool and eight skills; a tag named like an object's own key is a skill
  const sweedy = chipsOf(['PHP', 'Laravel', 'Javascript', 'VueJS', 'MySQL', 'Unit Testing', 'Integration Test', 'Trello', 'Agile Scrum'], ALIASES);
  assert.deepEqual([sweedy.shown.length, sweedy.extra.length, sweedy.more], [1, 0, 8]);
  assert.deepEqual(chipsOf(['constructor'], ALIASES).skills, ['constructor']);
});

test('At a glance: roles since the first year, countries outside home, hats, and the latest degree\'s year', () => {
  assert.deepEqual(glance(ROLES, PLACES, 4, ['2017-06', '2019-07']), {
    roles: 10, since: 2019, countries: 3, countryList: 'USA, Sweden and the UAE', allRemote: true, hats: 4, degreeYear: 2019
  });
  // a role on site is no longer "all remote"; a role at home adds no country
  assert.equal(glance([{ ...ROLES[0], workType: 'onsite' }, ...ROLES.slice(1)], PLACES, 4, ['2019-07']).allRemote, false);
  assert.equal(glance(inPlace('ainsalah'), PLACES, 4, ['2019-07']).countries, 0);
});

test('the timeline holds every role, latest first, with the gap between the role it follows and the next one', () => {
  const items = timeline(ROLES, '01-dubai-backend');
  assert.equal(items.length, 11);
  assert.deepEqual(items.slice(8).map((item) => (item.kind === 'role' ? item.role.id : `gap ${item.from} → ${item.to}`)),
    ['02-assistt-full-stack', 'gap 2019-10 → 2021-04', '01-dubai-backend']);
  assert.throws(() => timeline(ROLES, '00-nowhere'), /00-nowhere/);
  assert.throws(() => timeline(ROLES, '10-amek-senior-engineer'), /10-amek-senior-engineer/);
});

test('the row holds the recommendations pinned to no role, in id order; a pinned one goes to its role', () => {
  const ids = ROLES.map((r) => r.id);
  const recs = [{ slug: 'bryan-walsh' }, { slug: 'michael-knight', pinToRole: '06-teknika-backend-lead' }, { slug: 'ryan-ramchandar' }, { slug: 'erica-richards' }];
  const { row, pinned } = pins(recs, ids);
  assert.deepEqual(row.map((rec) => rec.slug), ['bryan-walsh', 'ryan-ramchandar', 'erica-richards']);
  assert.deepEqual([...pinned].map(([id, rec]) => [id, rec.slug]), [['06-teknika-backend-lead', 'michael-knight']]);
  assert.deepEqual(pins([{ slug: 'a' }, { slug: 'b', pinToRole: '06-teknika-backend-lead', alsoInRow: true }], ids).row.map((rec) => rec.slug), ['a', 'b']);
  assert.throws(() => pins([{ slug: 'x', pinToRole: 'tk-btl' }], ids), /tk-btl/);
  assert.throws(() => pins([{ slug: 'x', pinToRole: '06-teknika-backend-lead' }, { slug: 'y', pinToRole: '06-teknika-backend-lead' }], ids), /two/);
});

// From prototypes/static/about.dark.html in the design package.
const GRID = 'M58.8 0V420 M147.1 0V420 M235.3 0V420 M323.5 0V420 M411.8 0V420 M500.0 0V420 M588.2 0V420 M676.5 0V420 M764.7 0V420 M852.9 0V420 M941.2 0V420 M0 352.9H1000 M0 294.1H1000 M0 235.3H1000 M0 176.5H1000 M0 117.6H1000 M0 58.8H1000';

test('the map draws the board\'s grid and arcs', () => {
  const home = project(27.2, 2.5);
  assert.equal(gridPath(), GRID);
  assert.equal(arcPath(home, project(28, -82)), 'M602.9 251.8 Q355.7 110.2 105.9 247.1');
  assert.equal(arcPath(home, project(59.3, 18.1)), 'M602.9 251.8 Q596.0 131.7 694.7 62.9');
  assert.equal(arcPath(home, project(25.2, 55.3)), 'M602.9 251.8 Q761.5 170.7 913.5 263.5');
});

test('a marker\'s labels sit under it or to its right, and the map says what it shows', () => {
  assert.deepEqual(labelsAt(project(28, -82), 'below'), { anchor: 'middle', name: ['105.9', '279.1'], sub: ['105.9', '297.1'], short: [106, 309] });
  assert.deepEqual(labelsAt(project(59.3, 18.1), 'right'), { anchor: 'start', name: ['710.7', '56.9'], sub: ['710.7', '76.9'], short: [716, 78] });
  assert.equal(mapLabel(Object.values(PLACES)), 'Map: Florida, Sweden and Dubai, connected to home in Ain Salah, Algeria');
});
