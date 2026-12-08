// The print hook of the inline theme script (src/components/spatial/ThemeScript.astro), run against a stub
// document and walked through the orders in which browsers report a print. The script is inline in <head>
// and cannot be imported, so the test reads it out of the component.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const OPEN = '<script is:inline>';
const component = readFileSync(new URL('../../components/spatial/ThemeScript.astro', import.meta.url), 'utf8');
const script = component.slice(component.indexOf(OPEN) + OPEN.length, component.lastIndexOf('</script>'));

/** A page with `stored` as the visitor's theme. `spatial: false` is a page of the other layout. */
function page(stored, { spatial = true } = {}) {
  const classes = new Set(['sp-day']);
  const attrs = new Map([['data-theme', 'light']]);
  if (spatial) attrs.set('data-sp-root', '');
  const html = {
    classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); }, add: (name) => classes.add(name) },
    hasAttribute: (name) => attrs.has(name),
    dataset: { get theme() { return attrs.get('data-theme'); }, set theme(value) { attrs.set('data-theme', value); } },
    style: {}
  };
  const heard = { window: {}, media: null };
  const writes = [];
  const storage = (items) => ({ getItem: (key) => items[key] ?? null, setItem: (key) => writes.push(key), removeItem: (key) => writes.push(key) });
  const window = {
    addEventListener: (type, listener) => { heard.window[type] = listener; },
    matchMedia: (query) => (query === 'print' ? { matches: false, addEventListener: (_type, listener) => { heard.media = listener; } } : { matches: false })
  };
  vm.runInNewContext(script, { window, document: { documentElement: html, addEventListener: () => {} }, localStorage: storage({ theme: stored }), sessionStorage: storage({}) });
  return {
    theme: () => `${classes.has('sp-night') && classes.has('theme-dark') && !classes.has('sp-day') ? 'dark' : 'light'}/${attrs.get('data-theme')}/${html.style.colorScheme}`,
    writes,
    before: () => heard.window.beforeprint(),
    after: () => heard.window.afterprint(),
    media: (matches) => heard.media({ matches })
  };
}

// each order ends with the print over; 'layout' is a moment the browser lays the print out
const ORDERS = {
  'a headless print to PDF': ['before', 'media on', 'layout', 'after', 'media off'],
  'the events alone': ['before', 'layout', 'after'],
  'the media query alone (print emulation)': ['media on', 'layout', 'media off'],
  'two prints in a row': ['before', 'media on', 'layout', 'after', 'media off', 'before', 'media on', 'layout', 'after', 'media off'],
  "Chrome's dialog: one preview, then closed": ['before', 'layout', 'media off', 'after'],
  "Chrome's dialog: a setting changed, a second preview": ['before', 'layout', 'media off', 'layout', 'media off', 'after'],
  "Chrome's dialog: the query comes on again for the second preview": ['before', 'layout', 'media off', 'media on', 'layout', 'media off', 'after']
};

function walk(view, steps) {
  const laidOut = [];
  for (const step of steps) {
    if (step === 'layout') laidOut.push(view.theme());
    else if (step === 'before') view.before();
    else if (step === 'after') view.after();
    else view.media(step === 'media on');
  }
  return laidOut;
}

test('a print is laid out in the light theme, the visitor\'s theme comes back after it, and nothing is stored', () => {
  for (const [name, steps] of Object.entries(ORDERS)) {
    const dark = page('dark');
    assert.equal(dark.theme(), 'dark/dark/dark', name);
    for (const seen of walk(dark, steps)) assert.equal(seen, 'light/light/light', `${name}: a dark page's print`);
    assert.equal(dark.theme(), 'dark/dark/dark', `${name}: after the print`);
    assert.deepEqual(dark.writes, [], `${name}: storage`);

    const light = page('light');
    for (const seen of walk(light, steps)) assert.equal(seen, 'light/light/light', `${name}: a light page's print`);
    assert.equal(light.theme(), 'light/light/light', `${name}: a light page after the print`);
    assert.deepEqual(light.writes, [], `${name}: a light page's storage`);
  }
  // a page of the other layout is left alone: its own script owns the theme there
  const other = page('dark', { spatial: false });
  assert.equal(other.theme(), 'light/light/undefined');
  assert.deepEqual(walk(other, ORDERS['a headless print to PDF']), ['light/light/undefined']);
  assert.equal(other.theme(), 'light/light/undefined');
});
