import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSnapshot, snapshotMarker, candidatePath, publishedReader
} from '../scripts/check-motero-upstream.mjs';

const main = 'a'.repeat(40);
const reader = 'b'.repeat(40);

test('monitor snapshot round-trips with exact SHAs', () => {
  assert.deepEqual(parseSnapshot('x\n' + snapshotMarker(main, reader)), { main, reader });
  assert.equal(parseSnapshot('irrelevant comment'), null);
  assert.equal(parseSnapshot('<!-- motero-upstream-snapshot main=abc reader=def -->'), null);
});

test('monitor rejects missing or malformed upstream commit SHAs', () => {
  assert.throws(() => snapshotMarker('short', reader), /Invalid SHA/);
  assert.throws(() => snapshotMarker(main, undefined), /Invalid SHA/);
});

test('candidate path filter is conservative and marks reader/QA changes for review', () => {
  assert.equal(candidatePath('reader/src/pdf/crop-bounds.ts'), true);
  assert.equal(candidatePath('src/annotations/BookmarkService.kt'), true);
  assert.equal(candidatePath('test/vendor/geometry.test.mjs'), true);
  assert.equal(candidatePath('docs/release-notes.md'), false);
});

test('a new published Reader pin changes the marker even when both branches stay put', () => {
  const release = { id: 25, android: 'c'.repeat(40), reader: 'd'.repeat(40) };
  const marker = snapshotMarker(main, reader, release);
  assert.deepEqual(parseSnapshot(marker), { main, reader, release });
  assert.notEqual(marker, snapshotMarker(main, reader));
  assert.notEqual(marker, snapshotMarker(main, reader, { ...release, reader: 'e'.repeat(40) }));
  assert.throws(() => snapshotMarker(main, reader, { ...release, reader: 'bad' }), /Invalid published/);
});

test('observes the newest published prerelease and resolves its actual Reader submodule', async () => {
  const android = 'c'.repeat(40), tree = 'd'.repeat(40), pin = 'e'.repeat(40);
  const requests = [];
  const replies = [
    [
      { id: 42, tag_name: 'stable', published_at: '2026-11-20T01:02:00Z' },
      { id: 44, tag_name: 'draft', draft: true, published_at: '2026-12-10T01:02:00Z' },
      { id: 43, tag_name: 'v1.1.11-beta.346', prerelease: true, published_at: '2026-12-01T01:02:00Z' }
    ],
    { sha: android, commit: { tree: { sha: tree } } },
    { tree: [{ path: 'reader', type: 'commit', mode: '160000', sha: pin }] }
  ];
  const release = await publishedReader(async path => {
    requests.push(path);
    return replies.shift();
  });
  assert.deepEqual(release, { id: 43, tag: 'v1.1.11-beta.346', android, reader: pin });
  assert.ok(requests[1].endsWith('/commits/v1.1.11-beta.346'));
  assert.ok(requests[2].endsWith('/git/trees/' + tree));
});

test('a release without a Reader gitlink fails visibly', async () => {
  const replies = [
    [{ id: 1, tag_name: 'v1', published_at: '2026-12-01T01:02:00Z' }],
    { sha: main, commit: { tree: { sha: reader } } },
    { tree: [{ path: 'reader', type: 'tree', mode: '040000', sha: reader }] }
  ];
  await assert.rejects(() => publishedReader(async () => replies.shift()), /no Reader submodule pin/);
});
