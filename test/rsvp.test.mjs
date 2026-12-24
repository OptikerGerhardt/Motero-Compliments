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
