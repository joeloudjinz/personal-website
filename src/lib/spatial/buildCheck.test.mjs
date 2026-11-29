import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countProblems, distPath, isSpatialPage, missingRoutes, pageProblems, postProblems, REQUIRED_ROUTES } from './buildCheck.ts';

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
  assert.equal(countProblems(new Map([['/tags', index(2)]])).length, 1);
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
});
