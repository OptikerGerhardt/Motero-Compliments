import test from 'node:test';
import assert from 'node:assert/strict';
import { isReaderBookmark, pageBookmarks } from '../src/core.mjs';

// D#28: the upcoming Android Reader accepts the canonical Bookmark tag
// independently of the note comment. Recognition must never edit the note.
const mark = (id, overrides = {}) => ({
  id, type: 'note', color: '#5fb236', comment: 'My reading note',
  tags: [{ name: 'Bookmark' }, { name: 'research' }],
  position: { pageIndex: 2, rects: [[10, 20, 30, 40]] },
  ...overrides
});

test('canonical tagged notes with edited comments are recognized without changing user data', () => {
  const note = mark('canonical');
  const before = structuredClone(note);
  assert.equal(isReaderBookmark(note), true);
  assert.deepEqual(pageBookmarks([note], 2), [note]);
  assert.equal(pageBookmarks([note], 2)[0], note);
  assert.deepEqual(note, before);
});

test('bookmark lookup retains exact page and distinguishes tag markers from ordinary annotations', () => {
  const canonical = mark('canonical');
  const legacy = mark('legacy', { tags: [], comment: 'Lesezeichen · old' });
  const anotherPage = mark('other-page', { position: { pageIndex: 3 } });
  const ordinary = mark('ordinary', { tags: [{ name: 'research' }], color: '#000000' });
  const similarTag = mark('similar', { tags: [{ name: 'Bookmarking' }] });
  const highlight = mark('highlight', { type: 'highlight' });
  const annotations = [canonical, legacy, anotherPage, ordinary, similarTag, highlight];
  const before = structuredClone(annotations);
  assert.deepEqual(pageBookmarks(annotations, 2).map(a => a.id), ['canonical', 'legacy']);
  assert.deepEqual(pageBookmarks(annotations, 3).map(a => a.id), ['other-page']);
  assert.deepEqual(annotations, before);
});
