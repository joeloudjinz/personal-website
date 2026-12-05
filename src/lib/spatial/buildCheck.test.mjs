import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aboutProblems, countProblems, distPath, homeProblems, isSpatialPage, missingRoutes, pageProblems, postProblems, projectsProblems, REQUIRED_ROUTES } from './buildCheck.ts';

const spatial = (body) => `<!doctype html><html lang="en" data-sp-root class="sp-day"><body>${body}</body></html>`;
const plain = (body) => `<!doctype html><html lang="en"><body>${body}</body></html>`;

test('distPath turns a built file into the route it serves', () => {
  assert.equal(distPath('index.html'), '/');
  assert.equal(distPath('404.html'), '/404');
  assert.equal(distPath('about/index.html'), '/about');
  assert.equal(distPath('tags/system-design/index.html'), '/tags/system-design');
});

test('a Spatial page is recognised by data-sp-root on <html>', () => {
  assert.equal(isSpatialPage(spatial('')), true);
  assert.equal(isSpatialPage(plain('<div data-sp-root></div>')), false);
});

test('a Spatial page needs exactly one h1', () => {
  assert.deepEqual(pageProblems('/x', spatial('<h1 class="a">One</h1>')), []);
  assert.equal(pageProblems('/x', spatial('<h2>None</h2>')).length, 1);
  assert.equal(pageProblems('/x', spatial('<h1>One</h1><h1>Two</h1>')).length, 1);
});

test('the h1 rule leaves the showcase pages alone', () => {
  assert.deepEqual(pageProblems('/inzsh', plain('<h1>a</h1><h1>b</h1>')), []);
});

test('review notes and placeholders are caught on any page', () => {
  assert.equal(pageProblems('/x', plain('<a href="mailto:[EMAIL]">Email me</a>')).length, 1);
  assert.equal(pageProblems('/x', spatial('<h1>t</h1><p>[3D bubble · turns toward the pointer]</p>')).length, 1);
  assert.deepEqual(pageProblems('/x', plain('<p>An array is written [1, 2, 3].</p>')), []);
});

test('a route that is no longer built is reported', () => {
  assert.deepEqual(missingRoutes(REQUIRED_ROUTES), []);
  assert.deepEqual(missingRoutes(REQUIRED_ROUTES.filter((route) => route !== '/about')), ['/about']);
});

test('every tag page the site has today is a required route', () => {
  assert.equal(REQUIRED_ROUTES.filter((route) => route.startsWith('/tags/')).length, 22);
  assert.deepEqual(missingRoutes(REQUIRED_ROUTES.filter((route) => route !== '/tags/system-design')), ['/tags/system-design']);
});

// The markup the Writing page and the tag index are built with, cut down to what the check reads.
const row = (topic) => `<a href="/p/" class="wr-row sp-li"${topic ? ` data-topic="${topic}"` : ''}>row</a>`;
const control = (...options) => `<div class="sp-orn sp-seg" data-seg="topic"><div role="group" class="sp-segs">${
  options.map(([id, label]) => `<button type="button" class="sp-tab" data-value="${id}">${label}</button>`).join('')}</div></div>`;

test('the counts on the Writing page match its rows', () => {
  const good = spatial(`<h1>t</h1><p class="sp-kick">Field notes · 3 posts and counting</p>${
    control(['all', 'All · 3'], ['design', 'System design · 2'])}${row('design')}${row('design')}${row()}`);
  assert.deepEqual(countProblems(new Map([['/posts', good]])), []);
  assert.equal(countProblems(new Map([['/posts', good.replace('3 posts and counting', '4 posts and counting')]])).length, 1);
  assert.equal(countProblems(new Map([['/posts', good.replace('System design · 2', 'System design · 5')]])).length, 1);
  assert.equal(countProblems(new Map([['/posts', good.replace('All · 3', 'All · 2')]])).length, 1);
  // markup drift: a control the check cannot fully read is a problem, and a row is matched by its class token
  assert.deepEqual(countProblems(new Map([['/posts', good.replaceAll('class="wr-row sp-li"', 'class="sp-li wr-row"')]])), []);
  assert.deepEqual(countProblems(new Map([['/posts', good.replace('</h1>', '</h1><a href="/m/" class="wr-row-more">more</a>')]])), []);
  assert.equal(countProblems(new Map([['/posts', good.replace('>All · 3<', '>All · <span>3</span><')]])).length, 1);
  assert.equal(countProblems(new Map([['/posts', good.replace('class="sp-segs">', 'class="sp-segs"><div></div>')]])).length, 1);
});

test('a tag pill shows the number of posts on that tag page', () => {
  const index = (count) => spatial(`<h1>t</h1><a class="tg-pill" href="/tags/ai/">AI<span class="tg-n">${count}<span class="sp-vh"> posts</span></span></a>`);
  const page = spatial(`<h1>t</h1>${row()}${row()}`);
  assert.deepEqual(countProblems(new Map([['/tags', index(2)], ['/tags/ai', page]])), []);
  assert.equal(countProblems(new Map([['/tags', index(3)], ['/tags/ai', page]])).length, 1);
  // the pill's page is missing: its count is wrong, and the index has a pill for a page that is not built
  assert.equal(countProblems(new Map([['/tags', index(2)]])).length, 2);
  // markup drift: a pill is found by its class token, and one the check cannot read is a problem
  const drifted = (html) => countProblems(new Map([['/tags', html], ['/tags/ai', page]])).length;
  assert.equal(drifted(index(3).replace('class="tg-pill"', 'class="tg-pill sp-li"')), 1);
  assert.equal(drifted(index(3).replace('class="tg-pill" href="/tags/ai/"', 'href="/tags/ai/" class="tg-pill"')), 1);
  assert.equal(drifted(index(2).replace('>AI<', '><span>AI</span><')), 1);
  assert.equal(drifted(index(2).replace('href="/tags/ai/"', 'href="/tags/ai"')), 1);
  assert.equal(drifted(index(2).replace('class="tg-n"', 'class="tg-n x"')), 1);
});

test('a page on the old layout, or one that shows no count, raises nothing', () => {
  assert.deepEqual(countProblems(new Map([['/old', plain('<p>9 posts and counting</p>')], ['/404', spatial('<h1>t</h1>')]])), []);
});

// A post page cut down to what postProblems reads: the body, the contents panel and the links either side.
const postPage = ({ h2 = ['one', 'two'], toc = h2.length >= 2 ? h2 : null, prev, next } = {}) => spatial(
  '<h1>t</h1><div class="ps-layout"><div class="sp-win sp-tint ps-article fx-zone">' +
  h2.map((id) => `<h2 id="${id}">${id}</h2><p>x</p>`).join('') + '</div>' +
  (toc ? `<aside class="sp-orn ps-toc"><p>On this page</p>${toc.map((id) => `<a href="#${id}" class="ps-ti">${id}</a>`).join('')}</aside>` : '') +
  '</div><nav class="ps-next" aria-label="More writing">' +
  (prev ? `<a href="/${prev}/" rel="prev" class="sp-win ps-nav">p</a>` : '') +
  (next ? `<a href="/${next}/" rel="next" class="sp-win ps-nav ps-r">n</a>` : '') + '</nav>');
const writingPage = (...slugs) => spatial(`<h1>t</h1>${slugs.map((slug) => `<a href="/${slug}/" class="wr-row sp-li">${slug}</a>`).join('')}`);

test('each post links to its neighbours in the Writing list: Previous to the older one, Next to the newer one', () => {
  const site = new Map([['/posts', writingPage('c', 'b', 'a')], ['/c', postPage({ prev: 'b' })],
    ['/b', postPage({ prev: 'a', next: 'c' })], ['/a', postPage({ next: 'b' })]]);
  const replacing = (route, html) => new Map([...site, [route, html]]);
  assert.deepEqual(postProblems(site), []);
  assert.equal(postProblems(replacing('/b', postPage({ prev: 'c', next: 'a' }))).length, 2);
  assert.equal(postProblems(replacing('/a', postPage({}))).length, 1);
  assert.equal(postProblems(replacing('/c', postPage({ prev: 'b', next: 'a' }))).length, 1);
  assert.equal(postProblems(new Map([...site].filter(([route]) => route !== '/a'))).length, 1);
  assert.equal(postProblems(replacing('/a', plain('<h1>t</h1>'))).length, 1);
  // markup drift: a link is read by its rel token, and one the check cannot read is a problem
  assert.deepEqual(postProblems(replacing('/b', postPage({ prev: 'a', next: 'c' }).replace('rel="prev"', 'rel="prev nofollow"'))), []);
  assert.equal(postProblems(replacing('/b', postPage({ prev: 'a', next: 'c' }).replace(' rel="prev"', ''))).length, 1);
  assert.equal(postProblems(new Map([['/posts', spatial('<h1>t</h1>')]])).length, 1);
  assert.deepEqual(postProblems(new Map([['/posts', plain('<h1>t</h1>')]])), ['/posts: not built on SpatialLayout, so the posts cannot be checked']);
  assert.deepEqual(postProblems(new Map([['/x', spatial('<h1>t</h1>')]])), []);
});

test('the contents panel links to the body\'s h2s, in order, and is drawn only for two or more', () => {
  const check = (html) => postProblems(new Map([['/posts', writingPage('a')], ['/a', html]]));
  assert.deepEqual(check(postPage({ h2: ['one', 'two'] })), []);
  assert.deepEqual(check(postPage({ h2: ['one'] })), []);
  assert.deepEqual(check(postPage({ h2: [] })), []);
  assert.equal(check(postPage({ h2: ['one', 'two'], toc: ['two', 'one'] })).length, 1);
  assert.equal(check(postPage({ h2: ['one', 'two'], toc: ['one'] })).length, 1);
  assert.equal(check(postPage({ h2: ['one', 'two'], toc: null })).length, 1);
  assert.equal(check(postPage({ h2: ['one'], toc: ['one'] })).length, 1);
  // markup drift: the check fails when it cannot read the body, an h2 or the panel
  assert.equal(check(postPage().replace('<h2 id="one">', '<h2>')).length, 1);
  assert.equal(check(postPage().replace('class="sp-win sp-tint ps-article fx-zone"', 'class="sp-win sp-tint"')).length, 1);
  assert.equal(check(postPage().replace('class="sp-orn ps-toc"', 'class="sp-orn"')).length, 1);
  assert.deepEqual(check(postPage().replace('class="sp-orn ps-toc"', 'class="ps-toc sp-orn"')), []);
  // the body ends where its window closes: an aside or a section inside a post stays in it; GFM's footnotes heading is left out
  const inside = (extra) => postPage().replace('<p>x</p></div>', `<p>x</p>${extra}</div>`);
  const three = '<a href="#two" class="ps-ti">two</a><a href="#three" class="ps-ti">three</a>';
  assert.deepEqual(check(inside('<aside><h2 id="three">three</h2></aside>').replace('<a href="#two" class="ps-ti">two</a>', three)), []);
  assert.equal(check(inside('<aside><h2 id="three">three</h2></aside>')).length, 1);
  assert.deepEqual(check(inside('<section data-footnotes><h2 id="footnote-label">Footnotes</h2><div><p>n</p></div></section>')), []);
  assert.equal(check(postPage().replaceAll('</div>', '')).length, 1);
});

// The About page cut down to what aboutProblems reads, and the content it is checked against.
const ABOUT = {
  roles: [{ id: 'r3', place: 'se' }, { id: 'r2', place: 'fl' }, { id: 'r1', place: 'fl' }],
  recommendations: [{ slug: 'a' }, { slug: 'b', pinToRole: 'r2' }],
  hats: 4,
  degreeYear: 2019,
  places: { fl: { country: 'USA' }, se: { country: 'Sweden' }, home: { country: 'Algeria', home: true } }
};
const stat = (name, num, detail) => `<div class="ab-stat" data-stat="${name}"><p class="ab-num">${num}</p><p class="ab-what">w</p><p class="ab-detail">${detail}</p></div>`;
const roleCard = (id, place, start, inside = '') => `<li class="sp-win sp-tint ab-role sp-li" data-role="${id}" data-place="${place}"><p class="ab-when"><span><time datetime="${start}">s</time> → e</span></p>${inside}</li>`;
const mapPin = (place, line) => `<g class="cm-pin" data-place="${place}"><text class="cm-lg cm-n">n</text><text class="cm-lg cm-sub">${line}</text></g>`;
const placeOption = (value, summary) => `<button type="button" class="sp-tab" data-value="${value}" data-summary="${summary}">l</button>`;
const SWEDEN = placeOption('se', 'Sweden · 1 role');
const aboutPage = spatial('<h1>t</h1>' +
  stat('roles', 3, 'since 2019') + stat('countries', 2, 'USA and Sweden') + stat('hats', 4, 'four') + stat('degree', 'MSc', '2019') +
  '<figure class="sp-win sp-tint" data-rec="a"><blockquote>q</blockquote></figure>' +
  '<p class="sp-kick">Career · since 2019</p>' +
  '<svg class="cmap">' + mapPin('fl', '2019 → 2021 · 2 roles') + mapPin('se', '2026 → today') +
  '<g class="cm-pin" data-place="home" data-home=""><text class="cm-lg cm-sub">Home base</text></g></svg>' +
  '<div class="sp-orn sp-seg places" data-seg="place"><div role="group" class="sp-segs">' +
  placeOption('all', '3 roles · 2 places · since 2019') + placeOption('fl', 'Florida · 2 roles') + SWEDEN + '</div></div>' +
  '<p class="sp-label" aria-live="polite" data-place-summary>3 roles · 2 places · since 2019</p>' +
  '<ol class="ab-tl">' + roleCard('r3', 'se', '2026-04') +
  roleCard('r2', 'fl', '2020-01', '<figure class="ab-quote" data-rec="b"><blockquote>q</blockquote></figure>') +
  roleCard('r1', 'fl', '2019-08') + '</ol>');
const about = (html, content = ABOUT) => aboutProblems(new Map([['/about', html]]), content);

test('About holds every role once and every recommendation where it belongs (twice with alsoInRow), and At a glance matches the content', () => {
  assert.deepEqual(about(aboutPage), []);
  assert.equal(about(aboutPage, { ...ABOUT, hats: 5 }).length, 1);
  assert.equal(about(aboutPage, { ...ABOUT, degreeYear: 2021 }).length, 1);
  assert.equal(about(aboutPage, { ...ABOUT, roles: [...ABOUT.roles, { id: 'r0', place: 'fl' }] }).length, 2);
  assert.equal(about(aboutPage, { ...ABOUT, places: { ...ABOUT.places, se: { country: 'USA' } } }).length, 1);
  assert.equal(about(aboutPage, { ...ABOUT, recommendations: [{ slug: 'a' }, { slug: 'b' }] }).length, 1);
  assert.equal(about(aboutPage, { ...ABOUT, recommendations: [{ slug: 'a', pinToRole: 'r3' }, { slug: 'b', pinToRole: 'r2' }] }).length, 1);
  assert.equal(about(aboutPage, { ...ABOUT, recommendations: [...ABOUT.recommendations, { slug: 'c' }] }).length, 1);
  // alsoInRow: shown in its pinned card and in the row, exactly twice
  const both = aboutPage.replace('data-role="r1" data-place="fl"><p', 'data-role="r1" data-place="fl"><figure data-rec="a"></figure><p');
  const pinnedToo = { ...ABOUT, recommendations: [{ slug: 'a', pinToRole: 'r1', alsoInRow: true }, { slug: 'b', pinToRole: 'r2' }] };
  assert.deepEqual(about(both, pinnedToo), []);
  assert.equal(about(aboutPage, pinnedToo).length, 1);
  assert.equal(about(both, { ...pinnedToo, recommendations: [{ slug: 'a', pinToRole: 'r1' }, { slug: 'b', pinToRole: 'r2' }] }).length, 1);
  assert.equal(about(aboutPage.replace('data-role="r3"', 'data-role="rx"')).length, 2);
  assert.equal(about(aboutPage.replace('</ol>', '<li><figure data-rec="a"></figure></li></ol>')).length, 1);
  // markup drift: a tile or a page the check cannot read is a problem; a card is found by its class token
  assert.equal(about(aboutPage.replace(' data-stat="hats"', ' data-stat="hat"')).length, 1);
  assert.deepEqual(about(aboutPage.replaceAll('class="sp-win sp-tint ab-role sp-li"', 'class="ab-role sp-win"')), []);
  assert.deepEqual(about(spatial('<h1>t</h1>')), ['/about: the check finds no role card']);
  assert.deepEqual(about(plain('<h1>t</h1>')), ['/about: not built on SpatialLayout, so its invariants cannot be checked']);
  assert.deepEqual(aboutProblems(new Map([['/posts', aboutPage]]), ABOUT), []);
});

test('About\'s place control and map count the roles in each place, and the kicker gives the first year', () => {
  assert.equal(about(aboutPage.replace('Sweden · 1 role', 'Sweden · 2 roles')).length, 1);
  assert.equal(about(aboutPage.replace('3 roles · 2 places', '3 roles · 3 places')).length, 1);
  assert.equal(about(aboutPage.replace(SWEDEN, '')).length, 1);
  assert.equal(about(aboutPage.replace('2019 → 2021 · 2 roles', '2019 → 2021 · 3 roles')).length, 1);
  assert.equal(about(aboutPage.replace('2026 → today', '2026 → today · 1 roles')).length, 1);
  assert.equal(about(aboutPage.replace(mapPin('se', '2026 → today'), '')).length, 1);
  assert.equal(about(aboutPage.replace('Career · since 2019', 'Career · since 2018')).length, 1);
  assert.equal(about(aboutPage.replace('>3 roles · 2 places · since 2019</p>', '>3 roles · 2 places · since 2018</p>')).length, 1);
  // markup drift: a control, an option or a map line the check cannot read is a problem
  assert.equal(about(aboutPage.replace('data-seg="place"', 'data-seg="x"')).length, 1);
  assert.equal(about(aboutPage.replace(' data-summary="Florida · 2 roles"', '')).length, 1);
  assert.equal(about(aboutPage.replace('<text class="cm-lg cm-sub">2026 → today</text>', '')).length, 1);
});

// The home page cut down to what homeProblems reads, and the content it is checked against. The toolbox has
// four tools: .NET has proof from the hat "back", Flutter from the featured project "app"; C# is tagged only on
// a project that is not featured, and AWS nowhere, so both are kit pills.
const HOME = {
  roles: [{ id: 'r2', place: 'se' }, { id: 'r1', place: 'fl' }],
  places: { fl: {}, se: {}, home: { home: true } },
  hats: [{ slug: 'back', roles: ['r1'], tools: ['.NET'] }, { slug: 'po', roles: [], tools: [] }],
  projects: [{ id: 'app', featured: true, tags: ['Flutter', 'Point of sale'] }, { id: 'lib', featured: true, tags: ['Zsh'] }, { id: 'old', featured: false, tags: ['C#'] }],
  tools: ['.NET', 'C#', 'Flutter', 'AWS'],
  proof: {},
  aliases: { Flutter: ['Flutter', 'Flutter'], 'C#': ['C#', 'C#'] },
  recommendations: ['a', 'b', 'c'],
  interests: 2,
  missing: []
};
const homeRow = (id, place, start) => `<li class="sp-li" data-i="0" data-role="${id}" data-place="${place}"><span><time datetime="${start}">s</time></span><span>t</span></li>`;
const toolButton = (name) => `<button type="button" aria-pressed="false" class="sp-ico" data-tool="${name}"><span class="sp-ico-name">${name}</span></button>`;
const proofList = (name, lines) => `<div class="sp-orn sp-proof" data-proof="${name}"><ul>${lines.map((line) => `<li class="sp-ev" data-ev><span>${line}</span></li>`).join('')}</ul></div>`;
const ringCard = (id, front, label) => `<div class="sp-win sp-tint sp-card3d ${front ? 'front' : 'back is-right'}" data-i="0" data-project="${id}"><span class="sp-title">t</span><button type="button" class="sp-cardbtn" aria-pressed="${front}" aria-label="${label}"></button></div>`;
const POSTS = spatial('<h1>t</h1>' + ['p4', 'p3', 'p2', 'p1', 'p0'].map((slug) => `<a href="/${slug}/" class="wr-row sp-li">${slug}</a>`).join(''));
const homePage = spatial('<h1>t</h1>' +
  '<section id="hats"><h2 id="hats-h" class="sp-h2">Two hats, one job: make it work.</h2>' +
  '<div role="tablist" class="sp-segs"><button type="button" role="tab" data-value="back">b</button><button type="button" role="tab" data-value="po">p</button></div>' +
  '<div role="tabpanel" data-hat="back"><ul><li data-hat-role="r1">r</li></ul><a href="#toolbox" class="sp-toolchip" data-pick="tool:.NET">.NET</a></div>' +
  '<div role="tabpanel" data-hat="po"><p>l</p></div></section>' +
  '<section id="career"><h2 id="career-h" class="sp-h2">Where my teams have been since 2019. I work from H.</h2>' +
  '<svg class="cmap">' + mapPin('fl', '2019') + mapPin('se', '2026 → today') +
  '<g class="cm-pin" data-place="home" data-home=""><text class="cm-lg cm-sub">Home base</text></g></svg>' +
  '<div class="sp-orn sp-seg places" data-seg="place"><div role="group" class="sp-segs">' +
  placeOption('all', '2 roles · 2 places · since 2019') + placeOption('fl', 'Florida · 1 role') + placeOption('se', 'Sweden · 1 role') + '</div></div>' +
  '<p class="sp-label" aria-live="polite" data-place-summary>2 roles · 2 places · since 2019</p>' +
  '<ol data-place-list>' + homeRow('r2', 'se', '2026-04') + homeRow('r1', 'fl', '2019-08') + '</ol></section>' +
  '<section id="toolbox" data-toolbox><h2 id="tools-h">Tools I reach for. Pick one to see where it shows up.</h2>' +
  toolButton('.NET') + toolButton('Flutter') + '<ul><li class="sp-kit" data-kit="C#">C#</li><li class="sp-kit" data-kit="AWS">AWS</li></ul>' +
  proofList('.NET', ['Service · One of my two hats']) + proofList('Flutter', ['Project · v1 · in production · Flutter']) + '</section>' +
  '<section id="built"><div class="sp-stage">' + ringCard('app', true, 'App. A thing. 1 of 2') + ringCard('lib', false, 'Bring Lib forward') + '</div>' +
  '<button class="sp-dot on" data-ring-dot="0"></button><button class="sp-dot" data-ring-dot="1"></button></section>' +
  '<section id="kind"><figure data-rec="a"></figure><figure data-rec="b"></figure><figure data-rec="c"></figure></section>' +
  '<section id="notes">' + ['p4', 'p3', 'p2', 'p1'].map((slug) => `<a href="/${slug}/" class="hm-note" data-note>${slug}</a>`).join('') + '</section>' +
  '<section id="off" aria-labelledby="off-h"><dl><div><dt class="sp-label">x</dt><dd>y</dd></div><div><dt class="sp-label">z</dt><dd>w</dd></div></dl></section>');
const home = (html, content = HOME, posts = POSTS) => homeProblems(new Map([['/', html], ['/posts', posts]]), content);

test('home lists every role once, counted as on About; every recommendation in id order; the newest posts; every interest', () => {
  assert.deepEqual(home(homePage), []);
  assert.equal(home(homePage, { ...HOME, roles: [...HOME.roles, { id: 'r0', place: 'fl' }] }).length, 1);
  assert.equal(home(homePage.replace('data-role="r2"', 'data-role="rx"')).length, 2);
  assert.equal(home(homePage.replace('Sweden · 1 role', 'Sweden · 2 roles')).length, 1);
  assert.equal(home(homePage.replace('>2 roles · 2 places · since 2019</p>', '>2 roles · 2 places · since 2018</p>')).length, 1);
  assert.equal(home(homePage.replace('since 2019. I work', 'since 2018. I work')).length, 1);
  assert.equal(home(homePage, { ...HOME, recommendations: ['b', 'a', 'c'] }).length, 1);
  assert.equal(home(homePage.replace('<figure data-rec="c"></figure>', '')).length, 1);
  assert.equal(home(homePage, HOME, POSTS.replace('/p4/', '/p5/')).length, 1);
  assert.equal(home(homePage, { ...HOME, interests: 3 }).length, 1);
  assert.equal(home(homePage, { ...HOME, missing: ['projects/app', 'hats/po'] }).length, 2);
});

test('home\'s hats and toolbox agree with the content: windows, roles and chips; proof counted from the featured projects and the hats', () => {
  // a third hat: the heading, the windows, the tabs and the proof item's words each disagree
  assert.equal(home(homePage, { ...HOME, hats: [...HOME.hats, { slug: 'pm', roles: [], tools: [] }] }).length, 4);
  assert.equal(home(homePage, { ...HOME, hats: [HOME.hats[1], HOME.hats[0]] }).length, 2);
  assert.equal(home(homePage.replace('data-hat-role="r1"', 'data-hat-role="r2"')).length, 1);
  // a hat that also lists Flutter: its window lacks the chip, and Flutter now shows up twice
  assert.equal(home(homePage, { ...HOME, hats: [{ ...HOME.hats[0], tools: ['.NET', 'Flutter'] }, HOME.hats[1]] }).length, 2);
  // a featured project's tag now reaches AWS: AWS should be a button, not a pill
  assert.equal(home(homePage, { ...HOME, aliases: { ...HOME.aliases, Zsh: ['Zsh', 'AWS'] } }).length, 2);
  assert.equal(home(homePage.replace('One of my two hats', 'One of my four hats')).length, 1);
  assert.equal(home(homePage.replace('<li class="sp-ev" data-ev><span>Project', '<li class="sp-ev"><span>Project')).length, 1);
  assert.equal(home(homePage.replace('Pick one to see where it shows up.', '')).length, 1);
});

test('home\'s featured row holds each featured project once, the first in front; markup the check cannot read is a problem', () => {
  assert.equal(home(homePage.replace('data-project="lib"', 'data-project="app"')).length, 1);
  assert.equal(home(homePage.replace('sp-card3d front', 'sp-card3d back')).length, 1);
  assert.equal(home(homePage.replace('1 of 2', '1 of 3')).length, 1);
  assert.equal(home(homePage.replace('<button class="sp-dot" data-ring-dot="1"></button>', '')).length, 1);
  assert.equal(home(homePage.replace('data-seg="place"', 'data-seg="x"')).length, 1);
  assert.ok(home(spatial('<h1>t</h1>')).includes('/: the check finds no row in the career list'));
  assert.deepEqual(homeProblems(new Map([['/', plain('<h1>t</h1>')]]), HOME), ['/: not built on SpatialLayout, so its invariants cannot be checked']);
  assert.deepEqual(homeProblems(new Map([['/about', homePage]]), HOME), []);
});

// Projects: three projects, two featured; their stacks, kind, and whether each has a public repository and a NuGet package
const PROJECTS = {
  projects: [
    { id: 'app', featured: true, kind: 'app', open: false, nuget: false, categories: ['flutter'] },
    { id: 'lib', featured: true, kind: 'package', open: true, nuget: true, categories: ['net', 'ts'] },
    { id: 'old', featured: false, kind: 'package', open: true, nuget: false, categories: ['php'] }
  ]
};
const stackOption = (value, summary, label) => `<button type="button" aria-pressed="false" class="sp-tab" data-value="${value}" data-summary="${summary}">${label}</button>`;
const PHP = stackOption('php', '1 of 3 · PHP', 'PHP · 1');
const pjCard = (id, cats) => `<article class="sp-win sp-tint pj-card sp-li" aria-labelledby="pj-${id}" data-pj="${id}" data-cats="${cats}"><h3 id="pj-${id}" class="pj-name">${id}</h3></article>`;
const projectsPage = spatial('<section id="intro"><p class="sp-kick">3 projects · 1 in production · 1 on NuGet</p><h1>t</h1>' +
  '<p>Projects I built or contributed to over time, two of them open source. Feel free to check them out.</p></section>' +
  '<section id="featured"><div class="sp-stage">' + ringCard('app', true, 'App. A thing. 1 of 2') + ringCard('lib', false, 'Bring Lib forward') + '</div>' +
  '<button class="sp-dot on" data-ring-dot="0"></button><button class="sp-dot" data-ring-dot="1"></button></section>' +
  '<section id="all"><h2 id="all-h" class="sp-h2">All three, by stack.</h2>' +
  '<div class="sp-orn sp-seg pj-filter" data-seg="stack"><div role="group" class="sp-segs">' +
  stackOption('all', 'All 3 projects', 'All · 3') + stackOption('net', '1 of 3 · .NET', '.NET · 1') + stackOption('ts', '1 of 3 · TypeScript', 'TypeScript · 1') +
  stackOption('flutter', '1 of 3 · Flutter', 'Flutter · 1') + PHP + '</div></div>' +
  '<p class="sp-label" aria-live="polite" data-pj-summary>All 3 projects</p>' +
  '<div class="pj-grid sw-a" data-pj-grid data-stack="all">' + pjCard('app', 'flutter') + pjCard('lib', 'net ts') + pjCard('old', 'php') +
  '<p class="pj-note" data-pj-note>More</p></div></section>');
const projects = (html, content = PROJECTS) => projectsProblems(new Map([['/projects', html]]), content);

test('Projects holds every project once, under its stacks; the filter, the summary, the kicker, the heading and the intro count them', () => {
  assert.deepEqual(projects(projectsPage), []);
  // a fourth project in the content: the grid, the kicker, the heading and the intro's open-source count each disagree
  assert.equal(projects(projectsPage, { projects: [...PROJECTS.projects, { id: 'new', featured: false, kind: 'sample', open: true, nuget: false, categories: ['net'] }] }).length, 4);
  // a card twice: the grid, and that card's stacks
  assert.equal(projects(projectsPage.replace('data-pj="old"', 'data-pj="lib"')).length, 2);
  assert.equal(projects(projectsPage, { projects: PROJECTS.projects.map((project) => (project.id === 'old' ? { ...project, categories: ['php', 'ts'] } : project)) }).length, 1);
  assert.equal(projects(projectsPage.replace('PHP · 1', 'PHP · 2')).length, 1);
  assert.equal(projects(projectsPage.replace('1 of 3 · .NET', '2 of 3 · .NET')).length, 1);
  assert.equal(projects(projectsPage.replace(PHP, '')).length, 1);
  assert.equal(projects(projectsPage.replace('>All 3 projects</p>', '>All 2 projects</p>')).length, 1);
  assert.equal(projects(projectsPage.replace('1 on NuGet', '2 on NuGet')).length, 1);
  assert.equal(projects(projectsPage, { projects: PROJECTS.projects.map((project) => ({ ...project, open: true })) }).length, 1);
  // All moved after the stacks; All's own summary and a stack's total each disagree with the content
  const ALL = stackOption('all', 'All 3 projects', 'All · 3');
  assert.equal(projects(projectsPage.replace(ALL, '').replace(PHP, PHP + ALL)).length, 1);
  assert.equal(projects(projectsPage.replace('data-summary="All 3 projects"', 'data-summary="All 2 projects"')).length, 1);
  assert.equal(projects(projectsPage.replace('1 of 3 · .NET', '1 of 4 · .NET')).length, 1);
  // one more app, one more NuGet package in the content: the kicker's counts each disagree
  assert.equal(projects(projectsPage, { projects: PROJECTS.projects.map((project) => (project.id === 'old' ? { ...project, kind: 'app' } : project)) }).length, 1);
  assert.equal(projects(projectsPage, { projects: PROJECTS.projects.map((project) => (project.id === 'old' ? { ...project, nuget: true } : project)) }).length, 1);
});

test('the Projects grid ends with one closing note, and its featured row is checked as home\'s; markup the check cannot read is a problem', () => {
  assert.equal(projects(projectsPage.replace('<p class="pj-note" data-pj-note>More</p>', '')).length, 1);
  // the note before the last card, and written twice
  const NOTE = '<p class="pj-note" data-pj-note>More</p>';
  assert.equal(projects(projectsPage.replace(pjCard('old', 'php') + NOTE, NOTE + pjCard('old', 'php'))).length, 1);
  assert.equal(projects(projectsPage.replace(NOTE, NOTE + NOTE)).length, 1);
  assert.equal(projects(projectsPage.replace('sp-card3d front', 'sp-card3d back')).length, 1);
  assert.equal(projects(projectsPage.replace('data-seg="stack"', 'data-seg="x"')).length, 1);
  assert.ok(projects(spatial('<h1>t</h1>')).includes('/projects: the check finds no project card in the grid'));
  assert.deepEqual(projectsProblems(new Map([['/projects', plain('<h1>t</h1>')]]), PROJECTS), ['/projects: not built on SpatialLayout, so its invariants cannot be checked']);
  assert.deepEqual(projectsProblems(new Map([['/about', projectsPage]]), PROJECTS), []);
});

test('every light code colour on a Spatial page reads 4.5:1 on the fence; code the check cannot read is a problem', () => {
  const code = (...hexes) => spatial(`<h1>t</h1><pre class="astro-code" style="--shiki-light:#0E1116"><code>${
    hexes.map((hex) => `<span style="--shiki-light:${hex};--shiki-dark:#FFFFFF">x</span>`).join('')}</code></pre>`);
  assert.deepEqual(pageProblems('/p', code('#A0111F', '#024C1A')), []);
  assert.equal(pageProblems('/p', code('#D73A49', '#d73a49', '#22863A')).length, 2);
  assert.equal(pageProblems('/p', code('#66707B')).length, 1);
  assert.equal(pageProblems('/p', spatial('<h1>t</h1><pre class="astro-code"><code>x</code></pre>')).length, 1);
  assert.deepEqual(pageProblems('/p', plain('<pre class="astro-code" style="--shiki-light:#D73A49"></pre>')), []);
});

test('an id is used once on a Spatial page; scripts, styles, comments and text are left out', () => {
  const quiet = '<style>/* <p id="a"> */</style><script>const s = \'<p id="a">\';</script><!--<p id="a">--><code>&#x3C;p id="a"></code>';
  assert.deepEqual(pageProblems('/x', spatial(quiet + '<h1 data-id="main" id="a">t</h1><main id="main"></main>' + quiet)), []);
  assert.deepEqual(pageProblems('/x', spatial(quiet + '<h1>t</h1><main id="main"></main><h2 id="main">Main</h2><h3 id="main"></h3><p id="b"></p><p title="a > b" id="b"></p>' + quiet)), ['/x: an id used more than once: main, b']);
  assert.deepEqual(pageProblems('/x', plain('<p id="a"></p><p id="a"></p>')), []);
});

test('the Writing page shows its kicker and topic control, and the tag index one pill per built tag page', () => {
  const writing = spatial(`<h1>t</h1><p class="sp-kick">Field notes · 1 posts and counting</p>${control(['all', 'All · 1'], ['design', 'System design · 1'])}${row('design')}`);
  assert.deepEqual(countProblems(new Map([['/posts', writing]])), []);
  assert.equal(countProblems(new Map([['/posts', writing.replace('1 posts and counting', '1 post, and counting')]])).length, 1);
  assert.equal(countProblems(new Map([['/posts', writing.replace('data-seg="topic"', 'data-seg="subject"')]])).length, 1);
  // no post carries a topic: the page draws no control (spec rule 3.4), and that is not a problem
  assert.deepEqual(countProblems(new Map([['/posts', spatial(`<h1>t</h1><p class="sp-kick">Field notes · 1 posts and counting</p>${row()}`)]])), []);
  const pill = (slug) => `<a class="tg-pill" href="/tags/${slug}/">${slug}<span class="tg-n">1</span></a>`;
  const page = spatial(`<h1>t</h1>${row()}`);
  assert.deepEqual(countProblems(new Map([['/tags', spatial(`<h1>t</h1>${pill('a')}${pill('b')}`)], ['/tags/a', page], ['/tags/b', page]])), []);
  assert.equal(countProblems(new Map([['/tags', spatial(`<h1>t</h1>${pill('a')}`)], ['/tags/a', page], ['/tags/b', page]])).length, 1);
});
