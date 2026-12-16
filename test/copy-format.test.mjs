import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultTemplate, headingTemplate, formatAnnotation, outlineRows, templateError } from '../src/copy-format.mjs';
import { listenForCopy } from '../src/reader-copy.mjs';

const book = { library: 'library', attachmentKey: 'PDF12345', itemKey: 'BOOK6789',
  author: 'Klein', title: 'Lesen', year: '2021', citationKey: 'klein2021' };
const mark = { type: 'highlight', text: 'Ein Zitat', comment: 'Privat', color: '#5fb236', id: 'MARK1234',
  pageLabel: 'iii', position: { pageIndex: 4 } };
const settings = { quotes: 'de', templates: { default: defaultTemplate, '#aaaaaa': headingTemplate } };

test('default quotation links the source to the exact highlight and falls back to the title', () => {
  assert.equal(formatAnnotation(mark, book, settings),
    '„Ein Zitat“ — [Klein](zotero://open-pdf/library/items/PDF12345?page=5&annotation=MARK1234)');
  const noAuthor = { ...book, author: '' };
  assert.match(formatAnnotation(mark, noAuthor, settings), /— \[Lesen\]/);
  assert.match(formatAnnotation(mark, { ...noAuthor, title: '' }, settings), /— \[PDF\]/);
});

test('gray headings omit comments and escape Markdown in labels including malicious link boundaries', () => {
  const gray = { ...mark, type: 'underline', readOnly: true, color: '#AAAAAA', text: 'Teil [A](url)\n*B*' };
  assert.equal(formatAnnotation(gray, { ...book, library: 'groups/317' }, settings),
    '[Teil \\[A\\](url) \\*B\\*](zotero://open-pdf/groups/317/items/PDF12345?page=5&annotation=MARK1234)');
});

test('custom templates distinguish page labels, page URLs, item links and explicit comments', () => {
  const template = '{{ quote }}\n[{{title}}]({{itemLink}}) {{year}} @{{citationKey}} {{page}} / {{pageNumber}} {{pageLink}} {{comment}}';
  const options = { quotes: 'en', templates: { '#5fb236': template } };
  const entry = { ...mark, text: '{{comment}} — ü' };
  assert.equal(formatAnnotation(entry, { ...book, library: 'groups/42' }, options),
    '“{{comment}} — ü”\n[Lesen](zotero://select/groups/42/items/BOOK6789) 2021 @klein2021 iii / 5 zotero://open-pdf/groups/42/items/PDF12345?page=5 Privat');
  assert.equal(templateError(template), false);
  for (const invalid of ['{{Title}}', '{{ bad-field }}', '{{text}', '{{constructor}}']) assert.equal(templateError(invalid), true);
});

test('non-quote annotations and unanchored selections yield to Zotero', () => {
  for (const fields of [{ type: 'note' }, { type: 'image' }, { id: null }, { position: {} }, { text: '' }]) {
    assert.equal(formatAnnotation({ ...mark, ...fields }, book, settings), null);
  }
});

test('outline lookup follows expanded branches, skips hidden subtrees and counts filtered siblings', () => {
  const entry = { title: 'Same' };
  const root = [{ title: 'Same', items: [entry] },
    { matched: false, childMatched: false, expanded: true, items: [entry] },
    { title: 'Same', expanded: true, items: [entry] }];
  assert.equal(outlineRows(root)[3], entry);
  assert.equal(outlineRows(root)[4], undefined);
});

test('copy keeps Zotero metadata and falls back atomically for a mixed selection or disabled setting', t => {
  let enabled = false;
  globalThis.Zotero = {
    Prefs: { get: () => JSON.stringify({ enabled }) },
    Libraries: { get: () => ({ libraryType: 'user' }) },
    ItemFields: { getID: () => false }
  };
  t.after(() => { delete globalThis.Zotero; });
  let copy;
  const win = {
    addEventListener(type, handler) { assert.equal(type, 'copy'); copy = handler; },
    removeEventListener(type, handler) { assert.equal(handler, copy); copy = null; }
  };
  const attachment = { id: 12, key: book.attachmentKey, getField: name => name === 'firstCreator' ? book.author : '' };
  const detach = listenForCopy({ reader: { _item: attachment } }, win);
  const data = new Map([['text/html', 'HTML'], ['text/plain', 'native']]);
  const event = { isTrusted: true, defaultPrevented: true, clipboardData: {
    getData: name => data.get(name), setData: (name, value) => data.set(name, value), clearData: name => data.delete(name)
  } };
  const green = { ...mark, attachmentItemID: 12 };
  data.set('zotero/annotation', JSON.stringify([green]));
  copy(event);
  assert.equal(data.get('text/plain'), 'native');
  enabled = true;
  data.set('zotero/annotation', JSON.stringify([green, { ...green, type: 'note' }]));
  copy(event);
  assert.equal(data.get('text/plain'), 'native');
  assert.equal(data.get('text/html'), 'HTML');
  const payload = JSON.stringify([green, { ...green, color: '#aaaaaa', id: 'OTHER123' }]);
  data.set('zotero/annotation', payload);
  copy(event);
  assert.equal(data.get('zotero/annotation'), payload);
  assert.equal(data.has('text/html'), false);
  assert.match(data.get('text/plain'), /^„Ein Zitat“.*\n\n\[Ein Zitat\].*OTHER123\)$/);
  detach();
  assert.equal(copy, null);
});

test('a color can inherit the template and change only quotation marks', () => {
  const specific = { ...settings, colorQuotes: { '#5fb236': 'fr' } };
  assert.match(formatAnnotation(mark, book, specific), /^«Ein Zitat»/);
  assert.match(formatAnnotation({ ...mark, color: '#000000' }, book, specific), /^„Ein Zitat“/);
  assert.match(formatAnnotation(mark, book, settings), /^„Ein Zitat“/);
});

test('outline headings have independent defaults, quote overrides and page destinations', () => {
  const item = { type: 'outline', position: { pageIndex: 2 }, pageLabel: 'iii', text: 'Einleitung' };
  assert.equal(formatAnnotation(item, book, settings), '[Einleitung](zotero://open-pdf/library/items/PDF12345?page=3)');
  assert.equal(formatAnnotation(item, book, { ...settings, colorQuotes: { outline: 'fr' },
    templates: { outline: '{{quote}} · {{page}} · {{author}}' } }), '«Einleitung» · iii · Klein');
});
