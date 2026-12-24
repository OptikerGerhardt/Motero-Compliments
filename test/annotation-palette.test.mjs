import assert from 'node:assert/strict';
import test from 'node:test';
import { quickTags, tagChanges } from '../src/annotation-palette.mjs';

test('colored tags precede frequent document tags, without truncation and no bookmark marker', () => {
  const colored = new Map([['Second', { position: 1 }], ['First', { position: 0 }]]);
  const rows = Array.from({ length: 10 }, (_, n) =>
    ({ tags: [{ name: 'Bookmark' }, { name: String(n) }, { name: 'Most used' }] }));
  const tags = quickTags(colored, rows);
  assert.equal(tags.length, 13);
  assert.deepEqual(tags.slice(0, 3).map(([name]) => name), ['First', 'Second', 'Most used']);
});

test('quick tag toggles a mixed selection without touching colors or unrelated tags', () => {
  const a = { id: 'a', tags: [{ name: 'A' }] };
  const b = { id: 'b', tags: [{ name: 'B', color: '#000000' }] };
  const [change] = tagChanges([a, b], 'A');
  assert.deepEqual(change, { id: 'b', tags: [...b.tags, { name: 'A' }] });
  assert.deepEqual(tagChanges([a, change], 'A'), [{ id: 'a', tags: [] }, b]);
  for (const extra of [{ isExternal: true }, { readOnly: true },
    { type: 'note', color: '#000000', comment: 'Bookmark · Heading', tags: [{ name: 'Bookmark' }] }]) {
    assert.deepEqual(tagChanges([a, { ...b, ...extra }], 'A'), []);
  }
});
