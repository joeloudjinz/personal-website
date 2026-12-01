import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentsOf, neighbours, postDate, readingMinutes } from './post.ts';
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
