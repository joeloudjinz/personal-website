import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notePlace } from './masonry.js';

// The closing note's place (spec 2.6, fix 21): the 4px rows it spans, and whether it takes a full row of its own.
// Its least height is fillMin (112px) plus the grid's gap, as the package ships it: 136px at a 24px gap.
test('the closing note reaches the lowest card, or takes a full row of its own when the room is under its least height', () => {
  // 600px of room under the shortest column: 150 rows, ending level with the lowest card
  assert.deepEqual(notePlace(600, 24), { span: 150, full: false });
  // exactly its least height still fits beside the cards
  assert.deepEqual(notePlace(136, 24), { span: 34, full: false });
  // less room than that, or none (one column, or the note below the lowest card): a full row at its least height
  assert.deepEqual(notePlace(100, 24), { span: 34, full: true });
  assert.deepEqual(notePlace(-40, 24), { span: 34, full: true });
  // the row's height and the least height are options
  assert.deepEqual(notePlace(50, 16, { row: 8, fillMin: 20 }), { span: 7, full: false });
});
