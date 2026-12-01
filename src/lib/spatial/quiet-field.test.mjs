import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_DEFAULTS, QuietField } from './quiet-field.js';

// The engine is the design package's file with five places changed: three so that pause, Save-Data and
// reduced motion hold everywhere (step 2), how the region is measured (step 3), and where an egg lands (step 6).
// These tests pin the facts about it that the site relies on, so a later copy cannot change them unnoticed.

test('the two lights follow the clocks in Algiers and in Florida', () => {
  // 12:00 UTC in June is 13:00 in Algiers and 08:00 in New York: working hours in both.
  assert.deepEqual(QuietField.clock(new Date('2026-06-15T12:00:00Z')),
    { dz: 1, fl: 1, dzT: '13:00', flT: '08:00', dzW: 'working hours', flW: 'working hours' });
  // 05:30 UTC in January is 06:30 in Algiers (morning) and 00:30 in New York (night).
  assert.deepEqual(QuietField.clock(new Date('2026-01-15T05:30:00Z')),
    { dz: 0.72, fl: 0.45, dzT: '06:30', flT: '00:30', dzW: 'morning', flW: 'night' });
  // 19:00 UTC in January is 20:00 in Algiers (evening) and 14:00 in New York (working hours).
  assert.deepEqual(QuietField.clock(new Date('2026-01-15T19:00:00Z')),
    { dz: 0.72, fl: 1, dzT: '20:00', flT: '14:00', dzW: 'evening', flW: 'working hours' });
});

test('the empty-space list still holds the bare [tabindex] entry that QuietField.astro narrows', () => {
  assert.ok(FIELD_DEFAULTS.emptyBlockers.split(',').includes('[tabindex]'));
});

test('a paused field starts no signal, and Save-Data holds the night owl', () => {
  // No browser is needed: both calls must return before they look for a signal to move.
  const field = new QuietField({ parentElement: null });
  field.paused = true;
  assert.equal(field.spawn({}), null);
  assert.equal(field.nightOwl(), undefined);
  field.paused = false;
  field.lite = true;
  assert.equal(field.nightOwl(), undefined);
});

test('the glass list names the status pill, so signals pass behind it as behind any glass (KB D45)', () => {
  assert.ok(FIELD_DEFAULTS.glassSelector.split(',').includes('.sp-status'));
});

test('the region is measured from where the sections are now, and falls back to the viewport', () => {
  // A 390 x 664 viewport over a page 3000px tall. One section, 1300px tall, starts 400px down the page.
  // No browser is needed: region() reads boxes, and these objects hand it boxes.
  globalThis.window = { innerWidth: 390, innerHeight: 664 };
  let scrolled = 0;
  const box = (top, height) => ({ top, bottom: top + height, left: 0, right: 390 });
  const root = { parentElement: null, clientWidth: 390, clientHeight: 3000, getBoundingClientRect: () => box(-scrolled, 3000) };
  const section = { getBoundingClientRect: () => box(400 - scrolled, 1300) };
  const field = new QuietField(root);
  field.io = {};
  // What the observer stored when half of the section had come into view. Nothing newer arrives:
  // inside a section taller than the viewport no threshold is crossed while it scrolls.
  field.vis = new Map([[section, { dt: 0, dl: 0, h: 650, w: 390 }]]);
  try {
    scrolled = 900; // the visitor now sees the section's slice from 500px to 1164px
    assert.deepEqual(field.region(), { x0: 0, x1: 390, y0: 900 - 96, y1: 900 + 664 + 96, cx: 195, cy: 900 + 332 });
    field.vis = new Map(); // no section in view
    assert.deepEqual(field.region(), { x0: 0, x1: 390, y0: 900, y1: 1564, cx: 195, cy: 1232 });
  } finally {
    delete globalThis.window;
  }
});

test('an egg lands where most of it can be seen: away from text on the page and from glass, over the whole region', () => {
  // No browser is needed: center() reads the region and two sets of grid cells, "column,row". This region
  // holds columns 1 to 40 and rows 1 to 20 (a cell is 32px, the first at 16px); its middle is cell 20,10.
  const field = new QuietField({ parentElement: null });
  field.region = () => ({ x0: 0, x1: 41 * 32 + 16, y0: 0, y1: 21 * 32 + 16, cx: 20 * 32 + 16, cy: 10 * 32 + 16 });
  const cells = (i0, i1, j0, j1) => {
    const set = new Set();
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) set.add(i + ',' + j);
    return set;
  };
  const cell = ([x, y]) => [(x - 16) / 32, (y - 16) / 32];
  // text fills columns 10 to 29: the old search gave up 8 cells out from the middle, behind the text
  field.quiet = cells(10, 29, 1, 20);
  assert.deepEqual(cell(field.center()), [32, 10]);
  // glass covers columns 1 to 9 and the top half of columns 30 to 40: the egg goes to the clear corner
  field.covered = new Set([...cells(1, 9, 1, 20), ...cells(30, 40, 1, 10)]);
  assert.deepEqual(cell(field.center()), [32, 13]);
  // the bubble, 15 × 11, fits nowhere clear: it goes where the least of it is hidden
  assert.deepEqual(cell(field.center(15, 11)), [33, 15]);
});
