import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFDict, PDFName, PDFArray, PDFHexString, PDFNumber } from 'pdf-lib';
import { outlineEntries, outlineTree, parseOutlineJSON } from '../src/outline.mjs';
import { appendOutline } from '../src/outline-pdf.mjs';

test('annotation outline requires all conditions and keeps native PDF coordinates', () => {
  const match = { type: 'highlight', color: '#ffd400', text: '  Chapter one  ',
    tags: [{ name: 'Outline' }], position: { pageIndex: 1, rects: [[10, 40, 120, 51]] } };
  const rule = { type: 'highlight', tag: 'Outline', color: '#FFD400', title: 'text', prefix: 'Part', level: 2 };
  const source = [match, { ...match, tags: [{ name: 'outline' }] }, { ...match, color: '#111111' },
    { ...match, position: { pageIndex: 100 } }, { ...match, type: 'note' }];
  assert.deepEqual(outlineEntries(source, rule, 3), [{ title: 'Part Chapter one', level: 2, pageIndex: 1, x: 10, y: 51 }]);
  assert.equal(match.text, '  Chapter one  ');
  assert.throws(() => outlineTree([{ title: 'Invalid', level: 1, pageIndex: 3 }], 3), /Invalid/);
});

test('outline JSON accepts UTF-8 titles, physical pages and a one-based hierarchy', () => {
  const { entries } = parseOutlineJSON('\uFEFF' + JSON.stringify([
    { title: ' Einführung ', page: 1 },
    { title: 'Abbildungen', page: 3, level: 2 },
    { title: 'Anhang', page: 9, level: 1 }
  ]), 9);
  assert.deepEqual(entries, [
    { title: 'Einführung', pageIndex: 0, level: 1 },
    { title: 'Abbildungen', pageIndex: 2, level: 2 },
    { title: 'Anhang', pageIndex: 8, level: 1 }
  ]);
  assert.equal(outlineTree(entries, 9)[0].children[0].pageIndex, 2);
});

test('Coherent PDF JSON imports its zero-based hierarchy as local page destinations', () => {
  const input = JSON.stringify([
    { text: 'Grundlagen', page: 2, level: 0, open: false, target: [{ I: 2 }, { N: '/Fit' }] },
    { text: 'Details', page: 3, level: 1, italic: true }
  ]);
  assert.deepEqual(parseOutlineJSON(input, 3), { entries: [
    { title: 'Grundlagen', pageIndex: 1, level: 1 },
    { title: 'Details', pageIndex: 2, level: 2 }
  ] });
});

test('outline JSON identifies invalid entries and rejects a file that cannot fit in the preview', () => {
  const first = { title: 'First', page: 1 };
  assert.deepEqual(parseOutlineJSON('{', 6), { error: 'format' });
  assert.deepEqual(parseOutlineJSON(JSON.stringify({ entries: [first] }), 6), { error: 'format' });
  assert.deepEqual(parseOutlineJSON(JSON.stringify([first, first]), 6, 1), { error: 'limit' });
  for (const invalid of [null, { title: '  ', page: 1 }, { ...first, page: '2' },
    { ...first, page: 0 }, { ...first, page: 7 }, { ...first, level: 3 }, { ...first, level: null }]) {
    assert.deepEqual(parseOutlineJSON(JSON.stringify([first, invalid]), 6), { error: 'entry', row: 2 });
  }
  assert.deepEqual(parseOutlineJSON(JSON.stringify([{ text: 'External link', page: 0, level: 0 }]), 6),
    { error: 'entry', row: 1 });
});

test('PDF export appends a Unicode hierarchy while retaining existing outline entries and page annotations', async () => {
  const document = await PDFDocument.create();
  const page = document.addPage([300, 500]);
  document.addPage([300, 500]);
  const link = document.context.register(document.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [10, 20, 50, 65] }));
  page.node.set(PDFName.of('Annots'), document.context.obj([link]));
  const source = await document.save();
  const first = await appendOutline(source, [{ title: 'Original', level: 1, pageIndex: 0 }]);
  const second = await appendOutline(first, [
    { title: 'Kapitel Ä', level: 1, pageIndex: 1, x: 17, y: 370 },
    { title: 'Unterkapitel', level: 2, pageIndex: 1 }
  ]);
  const result = await PDFDocument.load(second);
  const name = PDFName.of;
  const root = result.catalog.lookup(name('Outlines'), PDFDict);
  const existing = root.lookup(name('First'), PDFDict);
  assert.equal(existing.lookup(name('Title'), PDFHexString).decodeText(), 'Original');
  const added = existing.lookup(name('Next'), PDFDict);
  assert.equal(added.lookup(name('Title'), PDFHexString).decodeText(), 'Kapitel Ä');
  const nested = added.lookup(name('First'), PDFDict);
  assert.equal(nested.lookup(name('Title'), PDFHexString).decodeText(), 'Unterkapitel');
  const dest = added.lookup(name('Dest'), PDFArray);
  assert.equal(dest.get(0), result.getPage(1).ref);
  assert.equal(dest.lookup(3, PDFNumber).asNumber(), 370);
  assert.equal(result.getPage(0).node.lookup(name('Annots'), PDFArray).size(), 1);
});

test('export counts existing visible entries when the original outline omits its total', async () => {
  const document = await PDFDocument.create();
  document.addPage();
  const initial = await appendOutline(await document.save(), [
    { title: 'Closed section', level: 1, pageIndex: 0 },
    { title: 'Hidden child', level: 2, pageIndex: 0 },
    { title: 'Open section', level: 1, pageIndex: 0 },
    { title: 'Visible child', level: 2, pageIndex: 0 }
  ]);
  const name = PDFName.of;
  const input = await PDFDocument.load(initial);
  const root = input.catalog.lookup(name('Outlines'), PDFDict);
  root.delete(name('Count'));
  root.lookup(name('First'), PDFDict).set(name('Count'), PDFNumber.of(-1));

  const exported = await appendOutline(await input.save(), [{ title: 'New section', level: 1, pageIndex: 0 }]);
  const output = (await PDFDocument.load(exported)).catalog.lookup(name('Outlines'), PDFDict);
  assert.equal(output.lookup(name('First'), PDFDict).lookup(name('Count'), PDFNumber).asNumber(), -1);
  assert.equal(output.lookup(name('Count'), PDFNumber).asNumber(), 4);
});

test('updating the source PDF rejects digital signatures and a mismatched page count', async () => {
  const document = await PDFDocument.create();
  document.addPage();
  const entries = [{ title: 'Chapter', level: 1, pageIndex: 0 }];
  await assert.rejects(appendOutline(await document.save(), entries, { inPlace: true, pageCount: 2 }), /page count/);
  const signature = document.context.obj({
    Type: 'Sig', ByteRange: [0, 100, 190, 60], Contents: PDFHexString.of('00')
  });
  const field = document.context.register(document.context.obj({ FT: 'Sig', V: signature }));
  document.catalog.set(PDFName.of('AcroForm'), document.context.obj({ Fields: [field] }));
  const signed = await document.save();
  await assert.rejects(appendOutline(signed, entries, { inPlace: true, pageCount: 1 }), { code: 'SIGNED_PDF' });
  assert.ok(await appendOutline(signed, entries), 'saving a separate copy remains available');
});

test('insert by page, rename, batch demote and delete with promotion, preserving PDF targets', async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 6; i++) doc.addPage();
  let bytes = await appendOutline(await doc.save(), [
    { title: 'A', pageIndex: 0, level: 1 }, { title: 'C', pageIndex: 4, level: 1, x: 30, y: 460 },
    { title: 'D', pageIndex: 5, level: 1 }
  ]);
  bytes = await appendOutline(bytes, [{ title: 'B', pageIndex: 2, level: 1 }]);
  const rows = ['A','B','C'].map((title, i) => ({ title, level: 1, pageIndex: i * 2, selected: i === 1 }));
  rows.push({ title: 'D', pageIndex: 5, level: 1, selected: false });
  const edit = changes => appendOutline(bytes, [], { pageCount: 6, inPlace: true, edit: { rows, ...changes } });
  await assert.rejects(edit({ rows: rows.slice(1), remove: true }), /changed/);
  bytes = await edit({ title: 'Überblick' });
  rows[1].title = 'Überblick';
  rows[2].selected = true;
  bytes = await edit({ level: 2 });
  rows[1].level = rows[2].level = 2;
  rows[0].selected = true;
  rows[2].selected = false;
  rows[3].selected = true;
  bytes = await edit({ remove: true });
  const result = await PDFDocument.load(bytes);
  const name = PDFName.of;
  const root = result.catalog.lookup(name('Outlines'), PDFDict);
  const last = root.lookup(name('First'), PDFDict);
  assert.equal(root.lookup(name('Count'), PDFNumber).asNumber(), 1);
  assert.equal(last.lookup(name('Title'), PDFHexString).decodeText(), 'C');
  assert.equal(last.lookup(name('Dest'), PDFArray).lookup(3, PDFNumber).asNumber(), 460);
  assert.equal(last.has(name('Prev')), false);
  bytes = await edit({ rows: [{ ...rows[2], level: 1, selected: true }], remove: true });
  assert.equal((await PDFDocument.load(bytes)).catalog.has(name('Outlines')), false);
});

test('editing a visible level accounts for Zotero hiding a PDF wrapper', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const bytes = await appendOutline(await doc.save(), ['Book', 'A', 'B', 'C'].map((title, i) =>
    ({ title, level: i ? 2 : 1, pageIndex: 0 })));
  const rows = ['A', 'B', 'C'].map(title => ({ title, pageIndex: 0, level: 1, selected: title === 'B' }));
  const result = await PDFDocument.load(await appendOutline(bytes, [], { edit: { rows, level: 2 } }));
  const first = node => node.lookup(PDFName.of('First'), PDFDict);
  const wrapper = first(result.catalog.lookup(PDFName.of('Outlines'), PDFDict));
  assert.equal(first(first(wrapper)).lookup(PDFName.of('Title'), PDFHexString).decodeText(), 'B');
});

test('Removing all visible children deletes the last hidden book wrapper', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const bytes = await appendOutline(await doc.save(), ['Book','A','B'].map((title,i)=>
    ({title,level:i?2:1,pageIndex:0})));
  const rows = ['A','B'].map(title=>({title,level:1,pageIndex:0,selected:true}));
  const result = await PDFDocument.load(await appendOutline(bytes,[],{edit:{rows,remove:true}}));
  assert.equal(result.catalog.has(PDFName.of('Outlines')),false);
});
