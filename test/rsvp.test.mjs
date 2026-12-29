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

import { sentenceMap } from '../src/pace.mjs';
import { lineRects, mapTrace, traceText } from '../src/sentence.mjs';

test('RSVP sentence boundaries preserve abbreviations and separate paragraphs and headings',()=>{
  const words=['Dr.','Kant','schreibt.','Kapitel','I','Noch','ein','Satz!”'];
  const spans=sentenceMap(words,{4:'heading',7:'paragraph'});
  assert.deepEqual(spans[0],{first:0,last:2,kind:'sentence'});
  assert.equal(spans[1],spans[2]);
  assert.equal(spans[3].kind,'heading');
  assert.equal(spans[6].kind,'paragraph');
});
test('Custom RSVP timing obeys cap and per-character threshold',()=>{
  const settings={threshold:3,extra:25,cap:175};
  const delay=currentWord=>getAdaptiveDelayMs({settings,currentWord,intervalMs:200});
  assert.equal(delay('abc!'),200);
  assert.equal(delay('abcd'),250);
  assert.equal(delay('ABCDEFGHIJKL'),350);
  assert.equal(nextWpm(425,'up'),450);
});
test('Sentence mapping uses the selected occurrence even when the phrase repeats',()=>{
  const chars=Array.from('Echo. Echo.',(u,i)=>({u,rect:[i,0,i+1,1]}));
  const trace=traceText(false);
  const {words,first}=pageWords(chars,null,null,[[7,0,9,1]],true,null,trace);
  mapTrace(trace,words,first);
  assert.equal(trace.tokens[trace.spans[first].first].start,6);
  assert.deepEqual(lineRects(trace.nodes.slice(6)),[[6,0,11,1]]);
});
test('Heading skipping keeps explicit selections and does not change PDF offsets',()=>{
  const line=(s,h,y)=>Array.from(s,(u,i)=>({u,rect:[i,y,i+1,y+h],lineBreakAfter:i===s.length-1}));
  const chars=[...line('Title',22,50),...line('ordinary text '.repeat(12),10,10)];
  const read=rects=>pageWords(chars,null,null,rects,true,null,traceText(true)).words[0];
  assert.equal(read(null),'ordinary');
  assert.equal(read([[0,50,5,72]]),'Title');
});
