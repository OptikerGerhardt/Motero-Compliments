// Adapted from the supplied RSVP Reader 1.0.2 (dark adaptive strong).
import { element } from './ui.mjs';
import { waive } from './bridge.mjs';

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

export function extractWords(text) {
  return text
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length > 0 && /[\p{L}\p{N}]/u.test(w));
}

export function nextWpm(current, dir) {
  const idx = WPM_STEPS.indexOf(current);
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

  const extraChars = Math.max(0, cleanLength - ADAPTIVE_WORD_LENGTH_THRESHOLD);
  const multiplier = Math.min(
    ADAPTIVE_MAX_MULTIPLIER,
    1 + extraChars * ADAPTIVE_EXTRA_TIME_PER_CHAR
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
    this.blur = () => this.pause();
  }
  sync() {
    if (this.button?.isConnected) return;
    const appearance = this.doc.getElementById('appearance');
    if (!appearance) return;
    this.button = element(this.doc, 'button', 'RSVP', { type: 'button', class: 'toolbar-button motero-rsvp',
      title: this.state.t('Auswahl oder ab aktueller Seite lesen', 'Read selection or from current page'), 'data-tabstop': '1' });
    const selectedText = () => {
      const reader = this.state.internal;
      const key = reader._lastViewPrimary === false ? 'secondaryViewSelectionPopup' : 'primaryViewSelectionPopup';
      return reader.getSelection?.()?.text || reader._state[key]?.annotation?.text;
    };
    // Capture before the toolbar takes focus and dismisses the selection.
    let pending;
    this.button.addEventListener('pointerdown', () => { pending = selectedText(); });
    this.button.addEventListener('click', event => {
      const text = event.detail && pending || selectedText();
      pending = null;
      if (this.panel) this.close();
      else this.open(text);
    });
    appearance.before(this.button);
  }
  open(text) {
    if (this.state.closed) return;
    this.close();
    const { doc, state: { t } } = this;
    const panel = this.panel = element(doc, 'section', undefined, { class: 'motero-speed', tabindex: '-1',
      role: 'dialog', 'aria-label': 'RSVP' });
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
    button('⤴', t('Ab aktueller Seite (P)', 'From current page (P)'), this.fromPage);
    this.speed = button(this.wpm + ' wpm', t('Klick schneller, Rechtsklick langsamer (↑ ↓)', 'Click faster, right-click slower (↑ ↓)'), this.faster);
    this.speed.addEventListener('contextmenu', event => { event.preventDefault(); this.slower(); });
    button('×', t('Schließen (Esc)', 'Close (Esc)'), this.close);
    this.progress = element(doc, 'progress');
    panel.append(this.source, this.display, this.progress, controls);
    doc.body.append(panel);
    panel.addEventListener('keydown', this.key, true);
    this.win.addEventListener('blur', this.blur);
    panel.focus();
    if (text) {
      this.pdf = null;
      this.words = extractWords(text);
      this.reset();
    }
    else this.fromPage();
  }
  fromPage() {
    const view = this.state.activeView();
    if (!view) return;
    this.pdf = waive(view.app.pdfDocument);
    this.start = view.viewer.currentPageNumber;
    this.reset();
  }
  reset() {
    this.pause();
    this.idx = 0;
    if (this.pdf) this.load(this.start, 1);
    else this.render();
  }
  async load(number, direction) {
    const generation = ++this.generation;
    const pdf = this.pdf;
    this.words = [];
    this.source.textContent = '';
    this.display.textContent = '…';
    this.progress.value = 0;
    try {
      while (number >= 1 && number <= pdf.numPages) {
        const page = waive(await pdf.getPage(number));
        if (generation !== this.generation) return;
        const content = waive(await page.getTextContent());
        if (generation !== this.generation) return;
        const words = extractWords(Array.from(content.items, item => item.str || '').join(' '));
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
    const word = this.words[this.idx];
    if (!word) {
      this.display.textContent = t('Kein Text', 'No text');
      this.source.textContent = t('Textschicht oder OCR erforderlich', 'Text layer or OCR required');
      return;
    }
    const letters = Array.from(word);
    const i = getOrpIndex(letters);
    this.display.replaceChildren(element(this.doc, 'span', letters.slice(0, i).join('')),
      element(this.doc, 'strong', letters[i]), element(this.doc, 'span', letters.slice(i + 1).join('')));
    const available = this.display.clientWidth / 2;
    this.display.style.fontSize = Math.min(34, available / (.62 * Math.max(i + 1, letters.length - i))) + 'px';
    this.progress.max = this.words.length;
    this.progress.value = this.idx + 1;
    this.source.textContent = (this.pdf ? t('Seite ', 'Page ') + this.page : t('Auswahl', 'Selection'))
      + '  ·  ' + (this.idx + 1) + ' / ' + this.words.length;
  }
  move(direction) {
    if (!this.words.length) return;
    const idx = this.idx + direction;
    if (idx >= 0 && idx < this.words.length) {
      this.idx = idx;
      this.render();
      this.schedule();
    }
    else if (this.pdf && this.page + direction >= 1 && this.page + direction <= this.pdf.numPages) {
      this.load(this.page + direction, direction);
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
    const delay = getAdaptiveDelayMs({ intervalMs: Math.floor(60000 / this.wpm), currentWord: this.words[this.idx] });
    this.timer = this.win.setTimeout(() => this.move(1), delay);
  }
  toggle() {
    if (this.playing) return this.pause();
    if (!this.words.length) return;
    this.playing = true;
    this.playButton.textContent = '⏸';
    this.schedule();
  }
  pause() {
    this.playing = false;
    this.win.clearTimeout(this.timer);
    if (this.playButton) this.playButton.textContent = '▶';
  }
  close() {
    if (!this.panel) return;
    this.generation++;
    this.pause();
    this.win.removeEventListener('blur', this.blur);
    this.panel.remove();
    this.panel = this.pdf = this.playButton = this.display = this.source = this.speed = this.progress = null;
    this.words = [];
  }
  destroy() {
    this.close();
    this.button?.remove();
  }
}
