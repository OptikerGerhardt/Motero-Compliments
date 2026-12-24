import test from 'node:test';
import assert from 'node:assert/strict';
import { getAdaptiveDelayMs, nextWpm, getOrpIndex, extractWords } from '../src/rsvp.mjs';

test('RSVP keeps multilingual words and punctuation and drops standalone separators', () => {
  assert.deepEqual(extractWords(' Über \n — 世界  12. März! '), ['Über','世界','12.','März!']);
  assert.equal(getOrpIndex('a'), 0);
  assert.equal(getOrpIndex('Aufmerksamkeit'), 4);
});

test('adaptive strong timing slows down for long words with bounded speed and delay', () => {
  const delay = currentWord => getAdaptiveDelayMs({ intervalMs: 200, currentWord });
  assert.equal(delay('Kurz!'), 200);
  assert.equal(delay('Lesen'), 224);
  assert.equal(delay('a'.repeat(100)), 560);
  assert.equal(nextWpm(900,'up'), 900);
  assert.equal(nextWpm(150,'down'), 150);
  assert.equal(nextWpm(500,'up'), 600);
});

import { joinOCR, pageWords, ReadingModeText } from '../src/reading-text.mjs';

test('spaced OCR and edition bars retain reading mode offsets', () => {
  const text = 'Ein W o r t und Zei | chen, spä│ter. A B 2025';
  assert.equal(joinOCR(text).length, text.length);
  assert.deepEqual(extractWords(text), ['Ein','Wort','und','Zeichen,','später.','A','B','2025']);
  assert.deepEqual(extractWords('S a t z', false), ['S','a','t','z']);
  const node = { nodeType: 3, data: text };
  const root = { querySelectorAll: () => [{ childNodes: [node], firstChild: node }] };
  const mode = new ReadingModeText();
  mode.sync({ _primarySDTView: { _iframeDocument: { getElementById: () => root } } }, true);
  assert.equal(node.data, joinOCR(text));
  mode.sync(null, false);
  assert.equal(node.data, text);
});

test('filter on glyph centres and start at the exact occurrence inside a word', () => {
  const viewport = { width: 100, height: 100, convertToViewportPoint: (x,y) => [x,100-y] };
  const line = (s,y) => Array.from(s, (u,i) => ({ u, rect: [10+i,y,11+i,y+1], lineBreakAfter: i === s.length-1 }));
  const chars = [...line('Header',90), ...line('Noch ein Wort',60), ...line('Noch ein Wort und mehr',40), ...line('Note',5)];
  const crop = [0,.2,1,.8];
  const data = pageWords(chars,viewport,crop,[[20,40,21,41]],true);
  assert.deepEqual(data.words, ['Noch','ein','Wort','Noch','ein','Wort','und','mehr']);
  assert.equal(data.first,5);
  assert.equal(data.last,5);
  assert.equal(pageWords(chars,viewport,crop,[[19,40,26,41]],true).last,6);
  assert.equal(pageWords(chars,viewport,null,null,true).words.length,10);
});
