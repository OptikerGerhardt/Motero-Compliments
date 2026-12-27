import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, completion, displayName, toggleFilter, visibleTags } from '../src/tag-tree.mjs';
import { placement } from '../src/sidebar.mjs';

const item = (...names) => ({ tags: names.map(name => ({ name })) });
const sample = [item('Zeno', 'Zeno/Logic', '#Zeno/Ethics', 'Zeno/Logic'), item('Zeno/Logic'), item('A', 'Zen')];

test('a branch counts annotations once across sibling paths, exact names survive', () => {
  const { tree, counts } = buildTree(sample, true);
  assert.equal(tree[0].count, 2);
  assert.deepEqual(tree[0].names, ['Zeno','Zeno/Logic','#Zeno/Ethics']);
  assert.deepEqual(tree[0].exact, ['Zeno']);
  assert.equal(counts.get('Zeno/Logic'), 2);
  assert.equal(tree[0].children[0].label,'Logic');
  assert.equal(tree[0].children[1].label,'Ethics');
  assert.equal(buildTree(sample).tree[0].label,'A');
  assert.equal(buildTree(sample).tree.at(-1).children[0].label,'Ethics');
});

test('collapsed search exposes matching paths without mutating expansion state', () => {
  const { tree, branches } = buildTree(sample);
  const closed = new Set(branches);
  const paths = query => visibleTags(tree,closed,query).map(r => r.node.path);
  assert.deepEqual(paths(''), ['A','Zen','Zeno']);
  assert.deepEqual(paths('eth'), ['Zeno','Zeno/Ethics']);
  assert.deepEqual(paths('Zeno/Lo'), ['Zeno','Zeno/Logic']);
  assert.deepEqual(paths(''), ['A','Zen','Zeno']);
});

test('hash aliases are grouped without modifying data or nesting literal slashes', () => {
  const { tree } = buildTree([item('# Test/Child','Test/Child','https://test.de/a','A/','C#','__proto__')]);
  const child = tree.find(x => x.label === 'Test').children[0];
  assert.deepEqual(child.exact, ['# Test/Child','Test/Child']);
  assert.equal(tree.length,5);
  assert.equal(displayName('C#'),'C#');
  assert.equal(displayName('#'),'#');
});

test('multi-select keeps other branches and can clear a partial subtree', () => {
  assert.deepEqual(toggleFilter(['A','B'], ['A','A/C'], true), ['A','B','A/C']);
  assert.deepEqual(toggleFilter(['A','A/C','B'], ['A','A/C'], true), ['B']);
  assert.deepEqual(toggleFilter(['B'], ['A'], false), ['A']);
  assert.deepEqual(toggleFilter(['A'], ['A'], false), []);
});

test('autocomplete prioritizes a full path and accepts the original legacy spelling', () => {
  const names = ['#Kant/Moral','Wille/Macht','Morgen','Moral'];
  assert.equal(completion('kan', names).suffix,'t/Moral');
  assert.equal(completion('Kan', names).name,'#Kant/Moral');
  assert.equal(completion('Mor', names).name,'Morgen');
  assert.equal(completion('Macht', names).name,'Wille/Macht');
  assert.equal(completion('willE/M', names).suffix,'acht');
  assert.equal(completion('Moral', names).name,'#Kant/Moral');
  assert.equal(completion('Wille/', names).suffix,'Macht');
  assert.equal(completion('', names),undefined);
});

test('placing any of five tabs keeps a single copy and preserves the other pane', () => {
  for (const tab of ['thumbnails','annotations','outline','bookmarks','tags']) {
    const pair = placement('annotations', null, tab, true);
    assert.notEqual(pair.top,pair.bottom);
    assert.equal(pair.bottom, tab);
    assert.deepEqual(placement(pair.top,pair.bottom,tab,false), { top: tab, bottom: pair.top });
    assert.deepEqual(placement(pair.top,pair.bottom,pair.top,true), { top: tab, bottom: pair.top });
  }
});
