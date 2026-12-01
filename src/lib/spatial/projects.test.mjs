import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSource, projectMeta, projectsKicker, stackOptions } from './projects.ts';

// The eleven projects once step 7 is built, in PROJECT_ORDER: their stacks, kind, version, flags, and the two
// links the counts read (a public repository, a package on nuget.org).
const PROJECTS = [
  { id: 'hanotna-app', categories: ['flutter'], kind: 'app', version: '4.9.0' },
  { id: 'joeinz-design-system', categories: ['ui'], kind: 'package', version: '1.1.0' },
  { id: 'inzsh-zsh-theme', categories: ['ui'], kind: 'package', version: '2.0.2', demoLink: 'https://github.com/joeloudjinz/inzsh' },
  { id: 'dynamic-module-loader-dotnet', categories: ['net'], kind: 'package', version: '1.1.0', demoLink: 'https://github.com/joeloudjinz/InzDynamicModuleLoader', publishedPackageLink: 'https://www.nuget.org/packages/InzSoftwares.NetDynamicModuleLoader' },
  { id: 'data-seeder-dotnet', categories: ['net'], kind: 'package', version: '2.0.3', demoLink: 'https://github.com/joeloudjinz/InzSeeder', publishedPackageLink: 'https://www.nuget.org/packages/InzSoftwares.NetSeeder/' },
  { id: 'algerian-rib-validator', categories: ['net', 'ts'], kind: 'package', version: '0.0.1', demoLink: 'https://github.com/itshakim213/rib-validator-dz' },
  { id: 'inz-foge-ui-library', categories: ['ts', 'ui'], kind: 'package', version: '0.0.1', isUnderConstruction: true, demoLink: 'https://github.com/joeloudjinz/inz-forge-ui' },
  { id: 'pipeline-pattern-dotnet', categories: ['net'], kind: 'package', version: '1.0.0', demoLink: 'https://github.com/joeloudjinz/InzPipeline', publishedPackageLink: 'https://www.nuget.org/packages/InzSoftwares.NetPipeline' },
  { id: 'repository-pattern-laravel', categories: ['php'], kind: 'package', version: '1.1.0', isOlder: true, demoLink: 'https://github.com/joeloudjinz/laravel-repository' },
  { id: 'pipeline-pattern-typescript', categories: ['ts'], kind: 'package', version: '0.9.1', isUnderConstruction: true, demoLink: 'https://github.com/joeloudjinz/inz-pipeline-js' },
  { id: 'onion-architecture-dotnet', categories: ['net'], kind: 'sample', isUnderConstruction: true, demoLink: 'https://github.com/joeloudjinz/DotNetOnionArchitecture' }
];

test('the filter offers All and every stack with a project, each with its count and its summary', () => {
  assert.deepEqual(stackOptions(PROJECTS.map((project) => project.categories)), [
    { id: 'all', label: 'All · 11', summary: 'All 11 projects' },
    { id: 'net', label: '.NET · 5', summary: '5 of 11 · .NET' },
    { id: 'ts', label: 'TypeScript · 3', summary: '3 of 11 · TypeScript' },
    { id: 'ui', label: 'Design & UI · 3', summary: '3 of 11 · Design & UI' },
    { id: 'flutter', label: 'Flutter · 1', summary: '1 of 11 · Flutter' },
    { id: 'php', label: 'PHP · 1', summary: '1 of 11 · PHP' }
  ]);
  // a stack with no project gets no option, in the filter's order whatever the order of the lists
  assert.deepEqual(stackOptions([['php'], ['php', 'net']]).map((option) => option.label), ['All · 2', '.NET · 1', 'PHP · 2']);
  // with no stack at all only All would remain, so there is no filter (spec 3.4)
  assert.deepEqual(stackOptions([[], []]), []);
});

test('a card shows its version or "Sample project", and the pill its kind and flags give it', () => {
  assert.deepEqual(PROJECTS.map((project) => {
    const { version, status } = projectMeta(project);
    return [version, status?.label ?? '', status?.className ?? ''];
  }), [
    ['v4.9.0', 'In production', 'pj-live'],
    ['v1.1.0', '', ''],
    ['v2.0.2', '', ''],
    ['v1.1.0', '', ''],
    ['v2.0.3', '', ''],
    ['v0.0.1', '', ''],
    ['v0.0.1', 'In progress', ''],
    ['v1.0.0', '', ''],
    ['v1.1.0', 'Older', 'pj-old'],
    ['v0.9.1', 'In progress', ''],
    ['Sample project', 'In progress', '']
  ]);
  // an app is in production whatever its flags; a package with no version shows none, and no pill
  assert.deepEqual(projectMeta({ kind: 'app', isUnderConstruction: true, isOlder: true }), { version: '', status: { label: 'In production', className: 'pj-live' } });
  assert.deepEqual(projectMeta({ kind: 'package' }), { version: '', status: null });
});

test('the kicker counts the projects, the apps in production and the packages on NuGet; nine have a public repository', () => {
  assert.equal(projectsKicker(PROJECTS), '11 projects · 1 in production · 3 on NuGet');
  assert.equal(openSource(PROJECTS), 9);
  // a package that is not on nuget.org is not counted, nor is a blank repository link
  assert.equal(projectsKicker([{ kind: 'package', publishedPackageLink: 'https://www.npmjs.com/package/x' }]), '1 projects · 0 in production · 0 on NuGet');
  assert.equal(openSource([{ demoLink: ' ' }, {}]), 0);
});
