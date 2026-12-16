import test from 'node:test';
import assert from 'node:assert/strict';
import { ReaderState } from '../src/plugin.mjs';
import { ReaderUI } from '../src/reader-ui.mjs';
import { SerialQueue } from '../src/core.mjs';

globalThis.Components = { utils: { waiveXrays: x => x, cloneInto: x => structuredClone(x) } };
globalThis.Zotero = { locale: 'en-US', Prefs: new Map() };
function readerState(annotations = [], editable = true) {
  const page = { rotate: 0, getViewport: () => ({ width: 600, height: 800,
    convertToPdfPoint: (x, y) => [x, 800 - y] }) };
  const removed = [], created = [];
  const state = {
    queue: new SerialQueue(), reader: { _iframeWindow: {} }, canEdit: () => editable,
    annotations: () => annotations, changedAnnotations() {},
    unmarkBookmarks: ReaderState.prototype.unmarkBookmarks,
    internal: { _annotationManager: { updateAnnotations(patches) {
      for (const patch of patches) Object.assign(annotations.find(a => a.id === patch.id), patch);
    }, deleteAnnotations(ids) {
      removed.push(...ids); ids.forEach(id => annotations.splice(annotations.findIndex(a => a.id === id), 1));
    } }, deleteAnnotations(ids) { removed.push(...ids); } },
    activeView: () => ({ primeBookmark() {}, win: {}, viewer: { currentPageNumber: 1, pagesCount: 3 },
      app: { pdfDocument: { getPage: async () => page } }, naturalBounds: async () => [.1, .1, .9, .9],
      view: { _getPageLabel: () => 'i', _onAddAnnotation(a) {
        a.id = 'new'; a.dateCreated = new Date().toISOString(); created.push(a); annotations.push(a);
      } } })
  };
  return { state, removed, created };
}
const bookmark = (readOnly = false) => ({ id: 'bookmark', type: 'note', color: '#ff0000',
  comment: 'Lesezeichen · imported', position: { pageIndex: 0 }, readOnly });
test('read-only library and imported read-only bookmarks cannot be toggled', async () => {
  for (const [annotations, editable] of [[[bookmark()], false], [[bookmark(true)], true]]) {
    const { state, removed, created } = readerState(annotations, editable);
    await ReaderState.prototype.toggleBookmark.call(state);
    assert.deepEqual(removed, []); assert.deepEqual(created, []);
  }
});
test('an imported edited bookmark is unmarked without creating a duplicate or deleting its note', async () => {
  const note = bookmark();
  const { state, removed, created } = readerState([note]);
  await ReaderState.prototype.toggleBookmark.call(state);
  assert.deepEqual(removed, []); assert.equal(created.length, 0);
  assert.equal(note.comment, 'imported'); assert.equal(note.color, '#ff0000');
});
test('removing a canonical bookmark from the sidebar retains the note and its other tags', async () => {
  const note = { ...bookmark(), comment: 'Keep this text', tags: [{name:'Bookmark'},{name:'Research'}] };
  const { state, removed } = readerState([note]);
  await ReaderState.prototype.removeBookmark.call(state, note.id);
  assert.deepEqual(removed, []);
  assert.deepEqual(note.tags, [{name:'Research'}]);
  assert.equal(note.comment, 'Keep this text');
});
test('ordinary black notes survive bookmark creation and queued removal', async () => {
  const note = { id: 'note', type: 'note', color: '#000000', comment: 'ordinary', position: { pageIndex: 0 } };
  const { state, removed, created } = readerState([note]);
  await Promise.all([ReaderState.prototype.toggleBookmark.call(state), ReaderState.prototype.toggleBookmark.call(state)]);
  assert.equal(created.length, 1); assert.deepEqual(removed, ['new']);
  assert.deepEqual(state.annotations(), [note]);
});
test('delete shortcut rejects arbitrary annotation IDs and read-only markers', async () => {
  for (const annotation of [bookmark(true), { ...bookmark(), comment: 'ordinary' }]) {
    const { state, removed } = readerState([annotation]);
    await ReaderState.prototype.removeBookmark.call(state, annotation.id);
    assert.deepEqual(removed, []);
  }
});
test('closing a reader during async bookmark creation prevents a late write', async () => {
  const { state, created } = readerState();
  let editable = true;
  state.canEdit = () => editable;
  const original = state.activeView();
  original.naturalBounds = async () => { editable = false; return [0, 0, 1, 1]; };
  state.activeView = () => original;
  await ReaderState.prototype.toggleBookmark.call(state);
  assert.equal(created.length, 0);
});

test('protected mixed duplicates cannot be changed by corner or sidebar actions', async () => {
  for (const protection of [{readOnly:true}, {isExternal:true}]) {
    const ordinary = { ...bookmark(), id:'editable', comment:'Keep editable note',
      tags:[{name:'Bookmark'},{name:'Research'}] };
    const locked = { ...bookmark(), id:'protected', comment:'Keep protected note',
      tags:[{name:'Bookmark'},{name:'Private'}], ...protection };
    const marks = [ordinary, locked];
    const before = structuredClone(marks);
    const { state, removed, created } = readerState(marks);
    await ReaderState.prototype.toggleBookmark.call(state, 0);
    await ReaderState.prototype.removeBookmark.call(state, locked.id);
    assert.deepEqual(marks, before);
    assert.deepEqual(removed, []);
    assert.deepEqual(created, []);
    // The independently editable card may still be unmarked on its own.
    await ReaderState.prototype.removeBookmark.call(state, ordinary.id);
    assert.deepEqual(marks, [{ ...before[0], tags:[{name:'Research'}] }, before[1]]);
    assert.deepEqual(removed, []);
  }
});

// Minimal element double: exercise the actual UI construction and disabled
// properties without inventing a second implementation of bookmark policy.
function testElement(tag) {
  return { tag, style:{}, attrs:{}, children:[], disabled:false, isConnected:true,
    setAttribute(name, value) { this.attrs[name]=String(value); },
    addEventListener() {},
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children=children; }
  };
}
test('corner and sidebar controls disable protected bookmarks without hiding them', () => {
  const doc = { createElement:testElement, createElementNS:(_,tag)=>testElement(tag) };
  for (const [protection, editable] of [[{isExternal:true},true],[{readOnly:true},true],[{},false],[{},true]]) {
    const marks = [
      { ...bookmark(), id:'editable', tags:[{name:'Bookmark'}], readOnly:false },
      { ...bookmark(), id:'protected', tags:[{name:'Bookmark'}], readOnly:false, ...protection },
    ];
    const { state } = readerState(marks, editable);
    state.t = (_,en)=>en;
    const corner = testElement('button');
    ReaderState.prototype.updateFlag.call(state, corner, 0);
    assert.equal(corner.attrs['aria-pressed'], 'true');
    const protectedMark = !editable || !!protection.readOnly || !!protection.isExternal;
    assert.equal(corner.disabled, protectedMark, JSON.stringify({protection,editable}));
    const list=testElement('div');
    ReaderUI.prototype.renderBookmarks.call({ list, state, doc, filter:{value:''} });
    assert.equal(list.children.length,2);
    const cards = new Map(list.children.map(c=>[c.attrs['data-motero-bookmark-id'],c]));
    const remove = id=>cards.get(id).children[0].children.find(n=>n.textContent==='Remove bookmark');
    const navigate = id=>cards.get(id).children[0].children.find(n=>n.textContent?.startsWith('Page '));
    assert.equal(remove('editable').disabled,!editable);
    assert.equal(remove('protected').disabled,protectedMark);
    assert.equal(navigate('protected').disabled,false);
  }
});

test('flag color menu creates or recolors without toggling a changed or protected target', async () => {
  const { state, removed, created } = readerState();
  const choose = (color, id) => ReaderState.prototype.toggleBookmark.call(state, 0, color, id);
  await choose('#5fb236', 'deleted');
  assert.equal(created.length, 0);
  await choose('#5fb236');
  const [mark] = created;
  assert.equal(mark.color, '#5fb236');
  const before = structuredClone(mark);
  await choose('#ff6666', 'different');
  await choose('#ff6666');
  assert.deepEqual(mark, before);
  await choose('#aaaaaa', mark.id);
  assert.deepEqual(mark, { ...before, color: '#aaaaaa' });
  mark.isExternal = true;
  await choose('#000000', mark.id);
  assert.equal(mark.color, '#aaaaaa');
  assert.deepEqual(removed, []);
});

test('last chosen color is reused for a new bookmark without recoloring old notes', async () => {
  const { state, created } = readerState();
  await ReaderState.prototype.toggleBookmark.call(state, 0, '#ff6666');
  await ReaderState.prototype.toggleBookmark.call(state, 1);
  assert.deepEqual(created.map(mark => mark.color), ['#ff6666', '#ff6666']);
});
