import test from 'node:test';
import assert from 'node:assert/strict';
import { HeadingScan } from '../src/heading-scan.mjs';

const viewport = { width: 600, height: 800, convertToPdfPoint: (x, y) => [x + 20, 800 - y] };
function row(text, top, size = 12, font = 'body') {
  return { text, rect: [.15, top / 800, .85, (top + size) / 800], font };
}
const body = Array.from({ length: 8 }, (_, i) =>
  row('Regular body text sets the usual font and line size.', 170 + 16 * i));

test('sparse chapter opener borrows body size from later pages and joins a wrapped title', () => {
  const scan = new HeadingScan();
  scan.add([row('Über das Lesen', 160, 20), row('in der Antike', 185, 20)], 0, viewport);
  scan.add(body, 1, viewport);
  assert.deepEqual(scan.entries(50), [{ title: 'Über das Lesen in der Antike', pageIndex: 0,
    level: 1, x: 110, y: 640 }]);
});

test('same-sized bold headings and nested section numbers survive, repeated headers do not', () => {
  const scan = new HeadingScan();
  scan.add([row('Running title 12', 30, 18), row('1.2.3 Methode', 120), ...body,
    row('Auswertung', 340, 12, 'bold'), row('Abbildung 1 Daten', 402, 20)], 1, viewport);
  scan.add([row('Running title 13', 30, 18), ...body, row('2. Text ...... 20', 450, 18)], 2, viewport);
  assert.deepEqual(scan.entries(10).map(item => [item.title, item.level]),
    [['1.2.3 Methode', 3], ['Auswertung', 2]]);
  assert.equal(scan.entries(1).length, 1);
});

test('body text, marginalia, footers, table of contents and empty pages are excluded', () => {
  const scan = new HeadingScan();
  scan.add([], 0, viewport);
  scan.add([...body, { ...row('Outer', 370, 24), sideCandidate: true },
    { ...row('Stempel', 430, 28), vertical: true }, row('Footer', 755, 19)], 1, viewport);
  scan.add(['I ..... 1', 'II ..... 2', 'III ..... 3', '4.4 Results 32']
    .map((text, index) => row(text, 80 + index * 60, 16)), 2, viewport);
  assert.deepEqual(scan.entries(20), []);
});

test('short lines supply a body baseline, centered headings survive and a plain contents list is skipped', () => {
  const scan = new HeadingScan();
  const lines = body.map(line => ({ ...line, text: 'Short body text.' }));
  scan.add([{ ...row('Ergebnisse', 110), rect: [.36, .1375, .64, .1525] }, ...lines, row('Details', 402, 16)], 0, viewport);
  scan.add(['1 Einleitung 4','2 Hinweise 7','3 Analyse 13','4 Diskussion 17']
    .map((text, i) => row(text, 80 + i * 50, 16)), 1, viewport);
  assert.deepEqual(scan.entries(20).map(item => item.title), ['Ergebnisse', 'Details']);
});
