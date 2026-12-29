import {icon} from './icons.mjs';
import {pacing} from './pace.mjs';
import {traceText,mapTrace,followSentence,clearSentence,annotateSentence} from './sentence.mjs';
import { textView, startRange, sectionWords } from './reading-dom.mjs';
import { dictionaryLookup, learnWords } from './dictionaries.mjs';
// Adapted from the supplied RSVP Reader 1.0.2 (dark adaptive strong).
import { element } from './ui.mjs';
import { cleanWords, pageWords, ReadingModeText } from './reading-text.mjs';
import { waive, contentData } from './bridge.mjs';

const WPM_STEPS   = [150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900];
const DEFAULT_WPM = 300;
const ORP_TABLE   = [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3];

const ADAPTIVE_WORD_LENGTH_THRESHOLD = 4;
const ADAPTIVE_EXTRA_TIME_PER_CHAR   = 0.12;
const ADAPTIVE_MAX_MULTIPLIER        = 2.80;

export function getOrpIndex(word) {
  const len = word.length;
  return len > 13 ? 4 : (ORP_TABLE[len] ?? 0);
}

export const extractWords = cleanWords;
const pref = key => Zotero.Prefs.get('extensions.moteroCompliments.rsvp.' + key, true) ?? (key !== 'pair');

export function nextWpm(current, dir) {
  const idx = WPM_STEPS.indexOf(current);
  if(idx<0) return dir==='up' ? Math.min(1200,current+25) : dir==='down' ? Math.max(50,current-25) : current;
  if (dir === "up")   return WPM_STEPS[Math.min(idx + 1, WPM_STEPS.length - 1)] ?? current;
  if (dir === "down") return WPM_STEPS[Math.max(idx - 1, 0)] ?? current;
  return current;
}

export function getAdaptiveDelayMs(state) {
  const base = state.intervalMs;
  const word = state.currentWord || "";

  let cleanLength = 0;

  try {
    cleanLength = word.replace(/[^\p{L}\p{N}]/gu, "").length;
  } catch (_) {
    cleanLength = word.replace(/[^a-zA-Z0-9]/g, "").length;
  }

  if (!cleanLength) cleanLength = word.length;

  const extraChars = Math.max(0, cleanLength - (state.settings?.threshold ?? ADAPTIVE_WORD_LENGTH_THRESHOLD));
  const multiplier = Math.min(
    state.settings ? state.settings.cap/100 : ADAPTIVE_MAX_MULTIPLIER,
    1 + extraChars * (state.settings ? state.settings.extra/100 : ADAPTIVE_EXTRA_TIME_PER_CHAR)
  );

  return Math.max(50, Math.floor(base * multiplier));
}

export class SpeedReader {
  constructor(state) {
    this.state = state;
    this.doc = state.doc;
    this.win = this.doc.defaultView;
    this.wpm = DEFAULT_WPM;
    this.generation = 0;
    this.mode = new ReadingModeText();
    this.pendingViews = new WeakSet();
    this.repair = pref('repair');
    this.words = [];
    this.key = event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const action = { ' ': this.toggle, ArrowLeft: this.previous, ArrowRight: this.next,
        ArrowUp: this.faster, ArrowDown: this.slower, p: this.fromPage, P: this.fromPage, Escape: this.close }[event.key];
      if (!action) return;
      event.stopPropagation();
      event.preventDefault();
      action.call(this);
    };
    this.orderMenu = event => {
      const items = [...event.target.querySelectorAll('menuitem')];
      const byLabel = label => items.find(node => node.getAttribute('label') === label);
      const command = byLabel(state.t('RSVP ab hier', 'RSVP from here'));
      if (!command) return;
      const aloud = byLabel(state.internal._getString('reader-read-aloud-from-here'));
      if (!aloud) return;
      const previous = command.previousElementSibling;
      if (previous?.localName === 'menuseparator' && !command.nextElementSibling) previous.remove();
      aloud.after(command);
    };
    state.reader._popupset?.addEventListener('popupshowing', this.orderMenu);
    this.blur = () => this.pause();
  }
  sync() {
    const reader = this.state.internal;
    if (!reader._primarySDTView && !reader._secondarySDTView) this.modeKnown = null;
    if (reader._primarySDTView || reader._secondarySDTView || this.mode.roots.size) {
      // Reading Mode builds its content in a separate iframe after mounting.
      for (const view of [reader._primarySDTView, reader._secondarySDTView]) {
        if (!view?.initializedPromise || this.pendingViews.has(view)) continue;
        this.pendingViews.add(view);
        Promise.resolve(view.initializedPromise).then(() => {
          if (!this.state.closed) this.mode.sync(reader, pref('repair'), this.modeKnown ||= dictionaryLookup(this.state.words));
        }).catch(error => Zotero.logError(error));
      }
      this.mode.sync(reader, pref('repair'), this.modeKnown ||= dictionaryLookup(this.state.words));
    }
    if (Zotero.Prefs.get('extensions.moteroCompliments.enableRSVP',true) === false) {
      this.close(); this.button?.remove(); return;
    }
    if (this.panel && this.pair !== pref('pair')) {
      this.pair = pref('pair');
      if (this.words.length) { this.render(); this.schedule(); }
    }
    if (this.button?.isConnected) return;
    const appearance = this.doc.getElementById('appearance');
    if (!appearance) return;
    this.button = element(this.doc, 'button', 'RSVP', { type: 'button', class: 'toolbar-button motero-rsvp',
      title: this.state.t('Auswahl oder ab aktueller Position lesen', 'Read selection or from current position'), 'data-tabstop': '1' });
    const selectedText = () => {
      const reader = this.state.internal;
      const dom = textView(reader);
      const selection = dom?.view._iframeDocument.getSelection();
      if (selection?.rangeCount && !selection.isCollapsed)
        return { range: selection.getRangeAt(0).cloneRange(), text: selection.toString() };
      const key = reader._lastViewPrimary === false ? 'secondaryViewSelectionPopup' : 'primaryViewSelectionPopup';
      const a = reader.getSelection?.() || reader._state[key]?.annotation;
      return a?.text ? { text: a.text, position: a.position } : null;
    };
    // Capture before the toolbar takes focus and dismisses the selection.
    let pending;
    this.button.addEventListener('pointerdown', () => { pending = selectedText(); });
    this.button.addEventListener('click', event => {
      const text = (event.detail && pending) || selectedText();
      pending = null;
      if (this.panel) this.close();
      else this.open(text);
    });
    appearance.before(this.button);
  }
  open(selection) {
    if (this.state.closed) return;
    this.close();
    const { doc, state: { t } } = this;
    const panel = this.panel = element(doc, 'section', undefined, { class: 'motero-speed', tabindex: '-1',
      role: 'dialog', 'aria-label': 'RSVP' });
    this.settings=pacing();
    if(this.lastTempo!==this.settings.tempo)this.wpm=this.lastTempo=this.settings.tempo;
    if(this.settings.accent)panel.style.setProperty('--mt-accent',this.settings.accent);
    this.source = element(doc, 'div');
    this.display = element(doc, 'div', '', { class: 'motero-word' });
    const controls = element(doc, 'div', '', { class: 'motero-speed-controls' });
    const button = (label, title, action) => {
      const btn = element(doc, 'button', label, { type: 'button', title, 'aria-label': title });
      btn.addEventListener('click', action.bind(this));
      controls.append(btn);
      return btn;
    };
    button('‹', t('Zurück (←)', 'Previous (←)'), this.previous);
    this.playButton = button('▶', t('Start / Pause (Leertaste)', 'Play / Pause (Space)'), this.toggle);
    button('›', t('Weiter (→)', 'Next (→)'), this.next);
    button('■', t('Zum Anfang', 'Reset'), this.reset);
    button('⤴', t('Ab aktueller Position (P)', 'From current position (P)'), this.fromPage);
    this.speed = button(this.wpm + ' wpm', t('Klick schneller, Rechtsklick langsamer (↑ ↓)', 'Click faster, right-click slower (↑ ↓)'), this.faster);
    this.speed.addEventListener('contextmenu', event => { event.preventDefault(); this.slower(); });
    button('×', t('Schließen (Esc)', 'Close (Esc)'), this.close);
    const paths=['M6 5v10M15 5l-7 5 7 5Z','M6 4l10 6-10 6Z','M14 5v10M5 5l7 5-7 5Z','M5 5h10v10H5Z','M4 16v-5q0-5 5-5h7m-4-4 4 4-4 4',null,'M5 5l10 10M15 5 5 15'];
    paths.forEach((d,i)=>{
      if(!d)return;
      const b=controls.children[i],svg=icon(doc,'close');
      svg.firstChild.setAttribute('d',d);
      b.classList.add('mt-speed-icon');
      b.append(svg);
      if(i===1)this.playIcon=svg;
    });
    this.progress = element(doc, 'progress');
    panel.append(this.source, this.display, this.progress, controls);
    this.annotate=button('',t('Satz markieren','Annotate sentence'),annotateSentence);
    this.annotate.append(icon(doc,'highlight'));
    this.annotate.disabled=true;
    const gear=button('',t('RSVP-Einstellungen','RSVP settings'),()=>{
      this.pause();
      const prefs=Zotero.Utilities.Internal.openPreferences('motero-rsvp');
      let tries=0;
      const reveal=()=>{
        if(prefs.closed)return;
        const box=prefs.document.getElementById('motero-rsvp-settings');
        if(box)box.scrollIntoView({block:'start'});
        else if(++tries<30)prefs.setTimeout(reveal,100);
      };
      reveal();
    });
    gear.className='mt-speed-gear';
    gear.append(icon(doc,'gear'));
    panel.append(gear);
    this.context=element(doc,'div','',{class:'mt-speed-context'});
    this.display.after(this.context);
    doc.body.append(panel);
    panel.addEventListener('keydown', this.key, true);
    this.win.addEventListener('blur', this.blur);
    panel.focus();
    this.pair = pref('pair');
    this.center = pref('center');
    this.adaptive = pref('adaptive');
    this.repair = pref('repair');
    this.known = this.repair && dictionaryLookup(this.state.words);
    this.crop = pref('crop');
    this.enableLayout();
    this.begin(selection);
  }
  enableLayout() {
    const panel = this.panel;
    const clamp = (x, y) => {
      panel.style.left = Math.max(0, Math.min(x, this.win.innerWidth - panel.offsetWidth)) + 'px';
      panel.style.top = Math.max(0, Math.min(y, this.win.innerHeight - panel.offsetHeight)) + 'px';
      panel.style.transform = 'none';
      panel.style.bottom = 'auto';
    };
    let drag;
    this.source.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const rect = panel.getBoundingClientRect();
      drag = [e.clientX - rect.x, e.clientY - rect.y];
      this.source.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    this.source.addEventListener('pointermove', e => {
      if (drag) clamp(e.clientX - drag[0], e.clientY - drag[1]);
    });
    this.source.addEventListener('lostpointercapture', () => { drag = null; });
    this.resize = new this.win.ResizeObserver(() => {
      if (panel !== this.panel) return;
      const r = panel.getBoundingClientRect();
      if (panel.style.top || r.y < 0) clamp(r.x, r.y);
      if (this.words.length) this.render();
    });
    this.resize.observe(panel);
    this.resize.observe(this.doc.documentElement);
  }
  fromPage() { this.begin(null); }
  begin(selection) {
    this.dom = textView(this.state.internal);
    if (this.dom) {
      const { roots } = this.dom;
      this.pdf = null;
      this.range = startRange(this.dom,selection);
      const index = node => roots.findIndex(root => root.contains(node));
      this.start = this.range ? Math.max(0,index(this.range.startContainer)) + 1 : 1;
      this.end = this.range ? index(this.range.endContainer) + 1 : this.start;
      this.selection = selection || {};
      this.reset();
      return;
    }
    const view = this.state.activeView?.();
    if (!view) return;
    this.view = view;
    this.pdf = waive(view.app.pdfDocument);
    this.selection = selection;
    this.start = (selection?.position?.pageIndex ?? this.state.internal.getCurrentPosition?.()?.pageIndex
      ?? view.viewer.currentPageNumber - 1) + 1;
    this.reset();
  }
  reset() {
    this.pause();
    this.stop = -1;
    this.atStop = false;
    this.nextSelection = null;
    this.load(this.start, 1, this.selection);
  }
  async load(number, direction, selection = null) {
    const generation = ++this.generation;
    clearSentence(this);
    const pdf = this.pdf;
    this.words = [];
    this.source.textContent = '';
    this.display.textContent = '…';
    this.progress.value = 0;
    try {
      while (number >= 1 && number <= (pdf?.numPages ?? this.dom.roots.length)) {
        const trace=traceText(this.settings.skip);
        if (this.dom) {
          const selected = selection && this.range;
          const part = sectionWords(this.dom.roots[number-1], selected, this.repair, this.known,trace);
          const first = Math.max(0,part.first);
          this.trace=mapTrace(trace,part.words,first);
          this.words = part.words.slice(first);
          this.stop = -1;
          this.nextSelection = null;
          if (selected && number < this.end) this.nextSelection = selection;
          else if (selected && selection.text && !selection.fromHere && (part.last > first || number > this.start))
            this.stop = part.last - first;
          if (this.words.length) {
            this.page = number;
            this.idx = direction < 0 ? this.words.length - 1 : 0;
            this.render();
            this.schedule();
            return;
          }
          selection = this.nextSelection;
          number += direction;
          continue;
        }
        const page = waive(await pdf.getPage(number));
        if (generation !== this.generation) return;
        const index = number - 1;
        const bounds = this.crop && this.state.options.mode !== 'off'
          ? await this.view.naturalBounds(index) : null;
        if (generation !== this.generation) return;
        const rects = selection?.position?.rects;
        const nextRects = selection?.position?.nextPageRects;
        const data = waive(await pdf.getPageData(contentData(this.view.win, { pageIndex: index })));
        if (generation !== this.generation) return;
        learnWords(this.state.words, Array.from(data.chars, c => c.u + (c.spaceAfter || c.lineBreakAfter || c.paragraphBreakAfter ? ' ' : '')).join(''));
        const { words, first, last } = pageWords(data.chars, waive(page.getViewport(contentData(this.view.win, { scale: 1 }))), bounds, rects, this.repair, this.known,trace);
        this.trace=mapTrace(trace,words.slice(),0);
        const selected = selection && cleanWords(selection.text, this.repair, this.known);
        this.stop = -1;
        if (first >= 0) {
          this.trace.offset=first; words.splice(0, first);
          if (!selection.fromHere && !nextRects && (last > first || selection.continued)) this.stop = last - first;
        }
        else if (selected?.length && !rects?.length) {
          const match = words.findIndex((_, i) => selected.every((w,j) => words[i+j] === w));
          if (match >= 0) {
            this.trace.offset=match; words.splice(0, match);
            if (selected.length > 1) this.stop = selected.length - 1;
          }
        }
        this.nextSelection = nextRects
          ? { position: { rects: nextRects }, text: '', continued: true } : null;
        selection = this.nextSelection;
        if (words.length) {
          this.words = words;
          this.page = number;
          this.idx = direction < 0 ? words.length - 1 : 0;
          this.render();
          this.schedule();
          return;
        }
        number += direction;
      }
      this.pause();
      this.render();
    }
    catch (error) {
      if (generation !== this.generation) return;
      this.pause();
      this.display.textContent = this.state.t('Lesefehler', 'Read error');
      Zotero.logError(error);
    }
  }
  render() {
    const { t } = this.state;
    const index=this.idx+(this.trace?.offset||0);
    const segment=this.trace?.spans[index];
    const size=Math.min(this.pair?2:this.settings.group,
      segment?segment.last-index+1:1,this.stop>=this.idx?this.stop-this.idx+1:Infinity);
    followSentence(this,segment);
    if(segment && this.settings.context) this.context.textContent=this.trace.words.slice(segment.first,segment.last+1).join(' ');
    this.chunk = this.words.slice(this.idx, this.idx + size);
    const word = this.chunk.join(' ');
    if (!word) {
      this.display.textContent = t('Kein Text', 'No text');
      this.source.textContent = t('Textschicht oder OCR erforderlich', 'Text layer or OCR required');
      return;
    }
    const letters = Array.from(word);
    const i = getOrpIndex(letters);
    if (this.pair || size>1) {
      // A single text run keeps the space visible even at a flex boundary.
      this.display.textContent = word;
    }
    else this.display.replaceChildren(element(this.doc, 'span', letters.slice(0, i).join('')),
      element(this.doc, 'strong', letters[i]), element(this.doc, 'span', letters.slice(i + 1).join('')));
    const center = this.center || this.pair || size>1;
    this.display.classList.toggle('center', center);
    const width = center ? letters.length : 2 * Math.max(i + 1, letters.length - i);
    this.display.style.fontSize = Math.min(this.settings.size,this.display.clientHeight * .48, this.display.clientWidth / (.64 * width)) + 'px';
    this.progress.max = this.words.length;
    this.progress.value = this.idx + 1;
    this.source.textContent = (this.pdf ? t('Seite ', 'Page ') + this.page : this.dom?.mode ? t('Lesemodus','Reading Mode') : t('Abschnitt ','Section ') + this.page)
      + '  ·  ' + (this.idx + 1) + ' / ' + this.words.length
      + (this.atStop ? t('  ·  Auswahlende – ▶ weiter', '  ·  End of selection – ▶ continue') : '');
  }
  move(direction) {
    if (!this.words.length) return;
    const idx = direction > 0 ? this.idx + this.chunk.length
      : this.idx === 0 ? -1 : Math.max(0, this.idx - (this.pair ? 2 : this.settings.group));
    if (!this.atStop && direction > 0 && this.playing && this.stop >= 0 && idx > this.stop) {
      this.atStop = true;
      this.pause();
      this.render();
      return;
    }
    if (this.atStop || idx > this.stop) this.stop = -1;
    this.atStop = false;
    if (idx >= 0 && idx < this.words.length) {
      this.idx = idx;
      this.render();
      this.schedule();
    }
    else if (this.page + direction >= 1 && this.page + direction <= (this.pdf?.numPages ?? this.dom?.roots.length)) {
      this.load(this.page + direction, direction, direction > 0 ? this.nextSelection : null);
    }
    else this.pause();
  }
  previous() { this.pause(); this.move(-1); }
  next() { this.pause(); this.move(1); }
  faster() { this.changeSpeed('up'); }
  slower() { this.changeSpeed('down'); }
  changeSpeed(direction) {
    this.wpm = nextWpm(this.wpm, direction);
    this.speed.textContent = this.wpm + ' wpm';
    this.schedule();
  }
  schedule() {
    this.win.clearTimeout(this.timer);
    if (!this.playing || !this.words.length) return;
    const intervalMs = Math.floor(60000 / this.wpm);
    let delay = this.chunk.reduce((sum, currentWord) => sum + (this.adaptive
      ? getAdaptiveDelayMs({ intervalMs, currentWord,settings:this.settings }) : intervalMs), 0);
    const last=this.trace.offset+this.idx+this.chunk.length-1;
    const span=this.trace.spans[last];
    if(span?.last===last && span.kind)delay+=this.settings[span.kind];
    else if(/[,;:，；]$/u.test(this.chunk.at(-1)))delay+=this.settings.comma;
    this.timer = this.win.setTimeout(() => this.move(1), delay);
  }
  toggle() {
    if (this.playing) return this.pause();
    if (!this.words.length) return;
    this.playing = true;
    this.panel.classList.add('mt-playing');
    this.playButton.firstChild.data='⏸';
    this.playIcon.firstChild.setAttribute('d','M7 4v12M13 4v12');
    if (this.atStop) return this.move(1);
    this.schedule();
  }
  pause() {
    this.playing = false;
    this.win.clearTimeout(this.timer);
    this.panel?.classList.remove('mt-playing');
    if (this.playButton) {
      this.playButton.firstChild.data='▶';
      this.playIcon.firstChild.setAttribute('d','M6 4l10 6-10 6Z');
    }
  }
  close() {
    if (!this.panel) return;
    this.generation++;
    this.pause();
    this.win.removeEventListener('blur', this.blur);
    clearSentence(this);
    this.playIcon=this.annotate=this.context=this.trace=null;
    this.resize?.disconnect();
    this.dom = this.range = this.view = this.selection = this.nextSelection = this.chunk = null;
    this.panel.remove();
    this.panel = this.pdf = this.playButton = this.display = this.source = this.speed = this.progress = null;
    this.words = [];
  }
  destroy() {
    this.state.reader._popupset?.removeEventListener('popupshowing', this.orderMenu);
    this.close();
    this.mode.sync(null, false);
    this.button?.remove();
  }
}
