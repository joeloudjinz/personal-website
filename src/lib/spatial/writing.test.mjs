import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postsByYear, rowDate, showsUnder, tagCounts, topicOptions } from './writing.ts';
// Run in a zone west of Greenwich: a UTC-midnight date falls on the previous local day there, so a local-time read fails the tests below.
process.env.TZ = 'America/Los_Angeles';

// The seven posts as they stand on 2026-11-28: date and topic.
const day = (iso) => new Date(`${iso}T00:00:00Z`);
const POSTS = [
  { id: 'system-prompt-frontend-test-architect', date: day('2026-01-04'), topic: 'prompts' },
  { id: 'why-managers-say-no-to-refactoring', date: day('2026-01-03'), topic: 'soft' },
  { id: 'software-engineering-pro-assistant', date: day('2025-12-05'), topic: 'prompts' },
  { id: 'rest-api-interview-prep-cheatsheet', date: day('2025-10-20'), topic: 'backend' },
  { id: 'scalability-in-system-design', date: day('2025-10-16'), topic: 'design' },
  { id: 'reliability-in-system-design', date: day('2025-10-10'), topic: 'design' },
  { id: 'my-dotnet-pair-programming-buddy-post', date: day('2025-10-08'), topic: 'prompts' }
];

test('the topic control offers All and every topic that has a post, each with its count and its summary', () => {
  assert.deepEqual(topicOptions(POSTS.map((post) => post.topic)), [
    { id: 'all', label: 'All · 7', summary: 'Newest first' },
    { id: 'prompts', label: 'System prompts · 3', summary: '3 of 7 · System prompts' },
    { id: 'design', label: 'System design · 2', summary: '2 of 7 · System design' },
    { id: 'soft', label: 'Soft skills · 1', summary: '1 of 7 · Soft skills' },
    { id: 'backend', label: 'Backend · 1', summary: '1 of 7 · Backend' }
  ]);
});

test('a topic with no posts gets no option, and a post without a topic still counts under All', () => {
  assert.deepEqual(topicOptions(['design', undefined, 'design']), [
    { id: 'all', label: 'All · 3', summary: 'Newest first' },
    { id: 'design', label: 'System design · 2', summary: '2 of 3 · System design' }
  ]);
});

test('with no topic on any post there is no control at all', () => {
  assert.deepEqual(topicOptions([undefined, undefined]), []);
  assert.deepEqual(topicOptions([]), []);
});

test('a post is listed under All and under its own topic only', () => {
  assert.equal(showsUnder('design', 'all'), true);
  assert.equal(showsUnder('design', 'design'), true);
  assert.equal(showsUnder('design', 'soft'), false);
  assert.equal(showsUnder(undefined, 'all'), true);
  assert.equal(showsUnder(undefined, 'design'), false);
});

test('posts are grouped by year, newest first, and the year is the UTC one', () => {
  const groups = postsByYear([...POSTS].reverse());
  assert.deepEqual(groups.map((group) => [group.year, group.posts.map((post) => post.id)]), [
    [2026, ['system-prompt-frontend-test-architect', 'why-managers-say-no-to-refactoring']],
    [2025, ['software-engineering-pro-assistant', 'rest-api-interview-prep-cheatsheet', 'scalability-in-system-design',
      'reliability-in-system-design', 'my-dotnet-pair-programming-buddy-post']]
  ]);
  // a calendar day kept at UTC midnight belongs to its own year in every time zone
  assert.deepEqual(postsByYear([{ date: day('2026-01-01') }]).map((group) => group.year), [2026]);
});

test('filtering to System design leaves 2025 only', () => {
  const shown = POSTS.filter((post) => showsUnder(post.topic, 'design'));
  assert.deepEqual(postsByYear(shown).map((group) => [group.year, group.posts.length]), [[2025, 2]]);
});

test('a row shows the month and the day of the calendar date', () => {
  assert.equal(rowDate(day('2026-01-04')), 'Jan 04');
  assert.equal(rowDate(day('2025-10-08')), 'Oct 08');
});

test('tags come in alphabetical order, each with the number of posts that carry it', () => {
  const names = new Map([['system-prompts', 'System Prompts'], ['ai', 'AI'], ['net', '.NET'], ['c', 'C#'],
    ['rest-api', 'REST API'], ['reliability', 'Reliability']]);
  const posts = [['system-prompts', 'ai', 'net', 'c'], ['system-prompts', 'ai'], ['rest-api'], ['reliability'], ['system-prompts']];
  assert.deepEqual(tagCounts(names, posts), [
    { slug: 'net', name: '.NET', count: 1 },
    { slug: 'ai', name: 'AI', count: 2 },
    { slug: 'c', name: 'C#', count: 1 },
    { slug: 'reliability', name: 'Reliability', count: 1 },
    { slug: 'rest-api', name: 'REST API', count: 1 },
    { slug: 'system-prompts', name: 'System Prompts', count: 3 }
  ]);
});
