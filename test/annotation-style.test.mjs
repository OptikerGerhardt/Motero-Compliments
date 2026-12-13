import assert from 'node:assert/strict';
import test from 'node:test';
import { readAnnotationStyle, stylePatch } from '../src/annotation-style.mjs';

test('annotation style contains type, color and tag names without annotation content', () => {
  const source = { type: 'highlight', color: '#ff0000', tags: [{ name: 'Research', color: '#ffffff' }],
    comment: 'private comment', text: 'private selection', position: { pageIndex: 3 } };
  assert.deepEqual(readAnnotationStyle(source), { type: 'highlight', color: '#ff0000', tags: ['Research'] });
});

test('styling merges tags without changing a target’s identity, content or geometry', () => {
  const target = { id: 'target', tags: [{ name: 'Old', color: '#0f0f0f' }, { name: 'research' }], position: { pageIndex: 2 } };
  const style = { type: 'underline', color: '#ff0000', tags: ['Research', 'New'] };
  assert.deepEqual(stylePatch(target, style), {
    id: 'target', color: '#ff0000', tags: [{ name: 'Old', color: '#0f0f0f' }, { name: 'research' }, { name: 'Research' }, { name: 'New' }]
  });
  assert.equal(stylePatch({ ...target, readOnly: true }, style), null);
  assert.equal(stylePatch({ ...target, isExternal: true }, style), null);
  assert.deepEqual(stylePatch(target, { ...style, tags: ['research'] }), { id: 'target', color: '#ff0000' });

});

test('applying another annotation style keeps Motero’s black bookmark flag compatible', () => {
  const bookmark = { id: 'bookmark', type: 'note', comment: 'Bookmark · Chapter 1', color: '#000000' };
  assert.deepEqual(stylePatch(bookmark, { color: '#ff0000', tags: ['Section'] }),
    { id: 'bookmark', tags: [{ name: 'Section' }] });
});

test('pasting style cannot create a bookmark or recolor an imported bookmark', () => {
  const normal = { id: 'normal', type: 'note', color: '#000000', tags: [{ name: 'Existing' }] };
  const style = { color: '#ffd400', tags: [' bookmark ', 'BOOKMARK', 'Bookmarking'] };
  assert.deepEqual(stylePatch(normal, style), {
    id: 'normal', color: '#ffd400', tags: [{ name: 'Existing' }, { name: 'Bookmarking' }]
  });
  const bookmark = { ...normal, tags: [{ name: 'Bookmark' }] };
  assert.deepEqual(stylePatch(bookmark, style), {
    id: 'normal', tags: [{ name: 'Bookmark' }, { name: 'Bookmarking' }]
  });
  const highlight = { ...normal, type: 'highlight' };
  assert.deepEqual(stylePatch(highlight, { ...style, tags: ['Bookmark'] }).tags,
    [{ name: 'Existing' }, { name: 'Bookmark' }]);
});
