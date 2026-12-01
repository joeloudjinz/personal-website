import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READING_BAND, contentsOf, neighbours, postDate, readingIndex, readingMinutes } from './post.ts';
// Run in a zone west of Greenwich: a UTC-midnight date falls on the previous local day there, so a local-time read fails the date test.
process.env.TZ = 'America/Los_Angeles';

test('reading time is the word count at 200 a minute, rounded up, and never under one minute', () => {
  const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
  assert.equal(readingMinutes(''), 1);
  assert.equal(readingMinutes(words(200)), 1);
  assert.equal(readingMinutes(words(201)), 2);
  assert.equal(readingMinutes(words(1000)), 5);
  // new lines and tabs part words too
  assert.equal(readingMinutes(`${words(200).replaceAll(' ', '\n')}\n\tword`), 2);
});

test('a post date reads "Jan 03, 2026": the calendar day, kept in UTC', () => {
  assert.equal(postDate(new Date('2026-01-03T00:00:00Z')), 'Jan 03, 2026');
  assert.equal(postDate(new Date('2025-10-08T00:00:00Z')), 'Oct 08, 2025');
});

test('Previous is the next older post and Next the next newer one; at either end one is missing', () => {
  const posts = ['newest', 'middle', 'oldest'];
  assert.deepEqual(neighbours(posts, 0), { older: 'middle', newer: null });
  assert.deepEqual(neighbours(posts, 1), { older: 'oldest', newer: 'newest' });
  assert.deepEqual(neighbours(posts, 2), { older: null, newer: 'middle' });
});

test('the contents list holds the h2s, in order, and nothing deeper or higher', () => {
  assert.deepEqual(contentsOf([
    { depth: 2, slug: 'introduction', text: 'Introduction' },
    { depth: 3, slug: 'redundancy', text: 'Redundancy' },
    { depth: 2, slug: 'the-main-takeaway', text: 'The Main Takeaway' }
  ]), [{ id: 'introduction', label: 'Introduction' }, { id: 'the-main-takeaway', label: 'The Main Takeaway' }]);
  assert.deepEqual(contentsOf([{ depth: 1, slug: 'title', text: 'Title' }]), []);
});

test('the contents list leaves out the hidden footnotes heading that GFM adds', () => {
  assert.deepEqual(contentsOf([{ depth: 2, slug: 'a', text: 'A' }, { depth: 2, slug: 'footnote-label', text: 'Footnotes' }]), [{ id: 'a', label: 'A' }]);
});

test('the contents panel lights the heading being read, worked out from every heading', () => {
  // headings 40px high at these tops, in a viewport 1000px high: the band is its top 450px
  const lit = (...tops) => readingIndex(tops.map((top) => ({ top, bottom: top + 40 })), 1000);
  assert.equal(READING_BAND, 45);
  // one heading in the band
  assert.equal(lit(100, 900, 1700), 0);
  assert.equal(lit(-700, 100, 900), 1);
  // two short sections in the band: the one nearest the top, so the lit item does not switch when a scroll stops
  assert.equal(lit(100, 400, 1700), 0);
  assert.equal(lit(-700, 60, 300), 1);
  // a heading cut by the top edge is still in the band; the band ends at its line
  assert.equal(lit(-20, 400, 1700), 0);
  assert.equal(lit(-500, 449), 1);
  assert.equal(lit(-500, 450), 0);
  // none in the band: the last one above the viewport
  assert.equal(lit(-900, -300, 700), 1);
  // a jump to the page's end carries every heading above the viewport: the last one
  assert.equal(lit(-2600, -1800, -1000), 2);
  // a jump to the very top: none in the band and none above, so the first one, not a stale item
  assert.equal(lit(600, 1400, 2200), 0);
  assert.equal(readingIndex([{ top: 600, bottom: 640 }], 1000), 0);
});
