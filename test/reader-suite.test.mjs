import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName } from 'pdf-lib';
import { appendOutline } from '../src/outline-pdf.mjs';
import { applyRange, inferLabels, numberRanges } from '../src/page-labels.mjs';
import { renamePlan } from '../src/library-tags.mjs';
import { completion } from '../src/tag-tree.mjs';
import { bookmarkTimestamp, bookmarkToggleOff } from '../src/vendor/motero/reader-bookmark.mjs';

test('Renaming a virtual branch is segment-safe and refuses conflicting subtrees', () => {
  const names = ['#Kant/A', 'Kant/B/C', 'Kantian'];
  assert.equal(renamePlan([...names, 'Autor'], 'Kant', 'Autor'), null);
  assert.deepEqual(renamePlan(names, 'Kant', 'Autor'), [
    ['#Kant/A', '#Autor/A'],
    ['Kant/B/C', 'Autor/B/C']
  ]);
  assert.equal(renamePlan([...names, 'Autor/Z'], 'Kant', 'Autor'), null);
  assert.equal(renamePlan([...names, '#Autor/A'], 'Kant', 'Autor'), null);
  assert.equal(renamePlan(names, 'Kant', 'bad/name'), null);
  assert.deepEqual(renamePlan(names, 'Kant/B', 'Werk'), [['Kant/B/C', 'Kant/Werk/C']]);
  assert.equal(completion('Erhabene', ['Gefühl/ Erhabene']).name, 'Gefühl/ Erhabene');
});

test('Section boundaries, restarts and literal labels survive PDF serialization', async () => {
  assert.equal(numberRanges(['Mix'])[0].style, '');
  const labels = ['', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'S-1'];
  assert.equal(applyRange(labels, 2, 4, 'r', 4), true);
  assert.equal(applyRange(labels, 5, 7, 'D', 1), true);
  assert.equal(applyRange(labels, 8, 8, 'D', 1), true);
  assert.equal(applyRange(labels, 4, 10, 'D', 1), false);
  assert.deepEqual(labels, ['', 'iv', 'v', 'vi', '1', '2', '3', '1', 'S-1']);
  assert.deepEqual(
    numberRanges(labels).map((r) => r.index),
    [0, 1, 4, 7, 8]
  );
  const pdf = await PDFDocument.create();
  for (const _ of labels) pdf.addPage();
  const bytes = await appendOutline(await pdf.save(), [], {
    inPlace: true,
    pageCount: 9,
    edit: { pageLabels: labels }
  });
  const doc = await PDFDocument.load(bytes);
  const nums = doc.catalog.lookup(PDFName.of('PageLabels')).lookup(PDFName.of('Nums'));
  assert.equal(nums.size(), 10);
  assert.equal(nums.get(3).get(PDFName.of('S')).toString(), '/r');
  assert.equal(nums.get(3).get(PDFName.of('St')).asNumber(), 4);
  assert.equal(nums.get(9).get(PDFName.of('P')).decodeText(), 'S-1');
});

test('Folio detection rejects isolated numbers, ambiguous offsets and years', () => {
  const pages = ['i', 'ii', 'iii', '7', '8', '9', '30'].map((text, i) => [
    { text, edge: 1 },
    { text: String(2020 + i), edge: 19 }
  ]);
  assert.deepEqual([...inferLabels(pages).values()], ['i', 'ii', 'iii', '7', '8', '9']);
  pages.slice(0, 3).forEach((page, i) => page.push({ text: String(50 + i), edge: 19 }));
  assert.equal(inferLabels(pages).get(1), null);
  assert.equal(inferLabels([[], []]).size, 0);
});

test('Changing the timestamp format preserves comments, additional tags and highlights', () => {
  const date = new Date('2026-04-04T20:01:00Z');
  for (const format of ['iso', 'us', 'de', 'local']) {
    const note = {
      type: 'note',
      tags: [{ name: 'Bookmark' }],
      dateCreated: date.toISOString(),
      comment: 'Bookmark · ' + bookmarkTimestamp(date, 'de-DE', format)
    };
    assert.ok(bookmarkToggleOff(note, 'en-US').delete);
    for (const override of [
      { type: 'highlight' },
      { comment: note.comment + ' !' },
      { tags: [...note.tags, { name: 'Kant' }] },
      { dateCreated: '2025-01-01' }
    ])
      assert.equal(bookmarkToggleOff({ ...note, ...override }, 'en-US').delete, false);
  }
});

test('Full path and branch edits preserve descendants, prefixes and siblings', () => {
  const names = ['A/B', '#A/B/C', 'A/B2', 'D/B'];
  assert.deepEqual(renamePlan(names,'A/B','New/B',true),[['A/B','New/B'],['#A/B/C','#New/B/C']]);
  assert.deepEqual(renamePlan(names,'A/B','Other'),[['A/B','A/Other'],['#A/B/C','#A/Other/C']]);
  for (const invalid of ['D/B','New//B','A/B/C/D','/B','New/']) {
    assert.equal(renamePlan(names,'A/B',invalid,true),null);
  }
});
