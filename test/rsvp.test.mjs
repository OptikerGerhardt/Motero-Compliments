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

import { parseDictionary, learnWords } from '../src/dictionaries.mjs';
import { readFileSync } from 'node:fs';

test('German, English and French dictionary evidence joins mixed fragments and preserves offsets', () => {
  for (const [id, input, expected] of [['de','vom Gewissen der Met ho d e  aus','vom Gewissen der Methode  aus'],
    ['en','the met ho d e', 'the met ho d e'], ['en','met h o d','method'], ['fr','mé th o d e','méthode']]) {
    const words = parseDictionary(readFileSync('node_modules/dictionary-' + id + '/index.dic','utf8'));
    const output = joinOCR(input, word => words.has(word.toLowerCase()));
    assert.equal(output.length,input.length);
    assert.equal(output.replace(/\u2060/g,''),expected);
  }
  assert.equal(joinOCR('Met ho d e', () => false),'Met ho d e');
  assert.equal(joinOCR('in dem Haus', () => true),'in dem Haus');
  assert.equal(joinOCR('Met ho\nd e', () => true),'Met ho\nd e');
});

test('local and document vocabulary preserve historical spelling', () => {
  const words = parseDictionary('2\nAbrakadabra/X\nSprachform');
  learnWords(words,'Die Causalität.');
  const known = w => words.has(w.toLowerCase());
  assert.equal(extractWords('Causa li t ä t',true,known)[0], 'Causalität');
  assert.equal(extractWords('Sprach f o rm',true,known)[0], 'Sprachform');
  assert.deepEqual(extractWords('Causa li t ä t',false,known), ['Causa','li','t','ä','t']);
});

import { sectionWords, textView } from '../src/reading-dom.mjs';

function block(tag,...children) {
  children.forEach((child,i)=>{child.nextSibling=children[i+1];});
  return {nodeType:1,firstChild:children[0],matches:selectors=>selectors.split(',').includes(tag)};
}
const text = data => ({nodeType:3,data});
const range = (node,start,end) => ({startContainer:node,endContainer:node,startOffset:start,endOffset:end});

test('EPUB inline markup and hidden sections preserve the exact selected occurrence',()=>{
  const selected=text('thod');
  const root=block('section',block('p',text('The method')),block('script',text('not visible')),
    block('p',text('The me'),block('em',selected),text(' works.')));
  assert.deepEqual(sectionWords(root,range(selected,1,2),true),
    {words:['The','method','The','method','works.'],first:3,last:3});
});

test('Reading Mode cursor between words and OCR joiners keep a stable starting word',()=>{
  const page=text('The  M e t h o d  continues.');
  const result=sectionWords(block('p',page),range(page,3,3),true);
  assert.deepEqual(result,{words:['The','Method','continues.'],first:1,last:1});
});

test('The focused Reading Mode overlay takes precedence over the underlying document',()=>{
  const root=block('div');
  const view={_iframeDocument:{getElementById:id=>id==='sdt-content'&&root}};
  const primary={_sectionRenderers:[{body:block('section')},{body:root}]};
  assert.deepEqual(textView({_lastView:view,_primaryView:primary}),{view,roots:[root],mode:true});
  assert.equal(textView({_lastView:primary}).roots.length,2);
  assert.equal(textView({_lastView:{}}),null);
});
