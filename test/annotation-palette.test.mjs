import assert from 'node:assert/strict';
import test from 'node:test';
import { appendPin, quickTags, tagChanges, pinKey } from '../src/annotation-palette.mjs';

test('library colors stay separate from the first eight unique pins in click order', () => {
  const colored = new Map([['Second', { position: 1 }], ['First', { position: 0 }]]);
  const { colors, pins } = quickTags(colored, ['Second','Bookmark','Kant','Kant','Wille','C','D','E','F','G','H','I']);
  assert.deepEqual(colors.map(([name]) => name), ['First', 'Second']);
  assert.deepEqual(pins, ['Kant','Wille','C','D','E','F','G','H']);
  assert.deepEqual(quickTags(colored).pins, []);
  assert.notEqual(pinKey({libraryID: 1,key:'A'}),pinKey({libraryID: 1,key:'B'}));
  assert.notEqual(pinKey({libraryID: 1,key:'A'}),pinKey({libraryID: 2,key:'A'}));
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

test('eight pins per attachment, no eviction, unpin then append in order', () => {
  const values = new Map();
  globalThis.Zotero = {
    Tags: { getColors: () => new Map([['Green', { position: 0 }]]) },
    Prefs: { get: key => values.get(key), set: (key, value) => values.set(key, value) }
  };
  try {
    const item = { libraryID: 1, key: 'ABCDEF12' };
    const state = { reader: { _item: item }, t: (_, en) => en };
    function command(name) {
      state.sidebarTag = name;
      let command;
      appendPin(state, value => { command = value; });
      return command;
    }
    const names = ['Kant','Wille','Philosophie','Moral','A','B','C','D'];
    const pending = command('Ninth');
    for (const name of names) command(name).onCommand();
    assert.equal(command('Green'), undefined);
    assert.equal(command('Ninth').disabled, true);
    pending.onCommand();
    assert.deepEqual(JSON.parse(values.get(pinKey(item))), names);
    command('Kant').onCommand();
    command('Ninth').onCommand();
    assert.deepEqual(JSON.parse(values.get(pinKey(item))), [...names.slice(1),'Ninth']);
    item.key = 'XYZZY123';
    assert.equal(command('Ninth').label, 'Pin');
  }
  finally { delete globalThis.Zotero; }
});

test('pinned names take priority, frequent document tags fill remaining slots without duplicating colors', async () => {
  const { documentTags } = await import('../src/annotation-palette.mjs');
  const colored = new Map([['Color',{position:0}]]);
  const annotations = Array.from({length:12}, (_, i) => ({
    tags: [{name:'Frequent'},{name:'Color'},{name:'Bookmark'},{name:'Word ' + i}]
  }));
  const common = documentTags(quickTags(colored), annotations);
  assert.equal(common.length, 8);
  assert.equal(common[0], 'Frequent');
  assert.ok(!common.includes('Bookmark') && !common.includes('Color'));
  const pins = documentTags(quickTags(colored, ['Word 9','Word 3']), annotations);
  assert.deepEqual(pins.slice(0,3), ['Word 9','Word 3','Frequent']);
  assert.equal(new Set(pins).size, 8);
});
