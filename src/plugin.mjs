import { SpeedReader } from './rsvp.mjs';
import { textView, caretAt } from './reading-dom.mjs';
import { SPEED_CSS } from './styles.mjs';
import { libraryTags } from './library-tags.mjs';
let removeTree;
import { initializeWords, learnCachedText } from './dictionaries.mjs';
import { appendPin, selectionTags, syncPalette, watchCreated, clearPalette } from './annotation-palette.mjs';
import { colors } from './colors.mjs';
import { settings, preferenceKey, pageBookmarks, bookmarkAnnotation, SerialQueue } from './core.mjs';
import { PDFView } from './pdf.mjs';
import { waive, contentData, signal } from './bridge.mjs';
import { element, flagIcon } from './ui.mjs';
import { listenForCopy, listenForOutline } from './reader-copy.mjs';
import { registerCopySettings } from './copy-settings.mjs';
import { ReaderUI } from './reader-ui.mjs';
import { bookmarkToggleOff, bookmarkTimestamp } from './vendor/motero/reader-bookmark.mjs';
export { signal as readerSignal } from './bridge.mjs';

const bookmarkColorPref = 'extensions.moteroCompliments.bookmarkColor';
let resources;
let removeCopySettings;
const states = new Map();
const bindings = [];
let active = false, pluginID, pluginRoot;
const t = (de, en) => Zotero.locale?.startsWith('de') ? de : en;
const enabled = key => Zotero.Prefs.get('extensions.moteroCompliments.enable'+key,true) !== false;
const observers = [];
const logError = error => Zotero.logError(error);

export class ReaderState {
  constructor(reader, doc) {
    this.reader = reader; this.doc = doc; this.t = t; this.rootURI = pluginRoot;
    this.internal = waive(reader._internalReader);
    this.key = preferenceKey(reader._item);
    try { this.options = settings(JSON.parse(Zotero.Prefs.get(this.key, true) || '{}')); }
    catch { this.options = settings({}); }
    this.words = new Set();
    this.views = new Map(); this.dialogs = new Set(); this.buttons = new Set();
    this.queue = new SerialQueue();
    this.closed = false;
    learnCachedText(this).catch(logError);
    this.unload = () => { this.destroy(); states.delete(reader); };
    doc.defaultView.addEventListener('unload', this.unload);
    this.observer = new doc.defaultView.MutationObserver(signal(doc.defaultView, () => this.discover()));
    this.observer.observe(doc.body, contentData(doc.defaultView, { childList: true, subtree: true }));
    this.removeCopy = listenForCopy(this, doc.defaultView);
    this.removeOutlineMenu = listenForOutline(this);
    this.ui = new ReaderUI(this);
    this.restoreCreated=watchCreated(this);
    this.discover();
  }
  discover() {
    if (this.closed) return;
    this.views.get(waive(this.internal._primaryView))?.syncPrintedLabels();
    this.ui?.sync();
    syncPalette(this);
    const current = [this.internal._primaryView, this.internal._secondaryView].filter(Boolean).map(waive);
    for (const [view, entry] of this.views) {
      if (!current.includes(view) || entry.closed) { entry.destroy(); this.views.delete(view); }
    }
    for (const view of current) {
      const app = view._iframeWindow?.PDFViewerApplication;
      if (view._destroyed || !app?.pdfDocument || !app?.pdfViewer?.pagesCount || this.views.has(view)) continue;
      try { this.views.set(view, new PDFView(view, this)); }
      catch (error) { this.error(error); }
    }
  }
  activeView() {
    this.discover();
    const focused = this.internal._lastView;
    return this.views.get(focused) || this.views.values().next().value;
  }
  get bookmarksEnabled() { return enabled('Bookmarks'); }
  canEdit() { return !this.closed && !this.internal._state.readOnly && this.reader._item.isEditable(); }
  annotations() { return this.internal._state.annotations || []; }
  change(value) {
    if (this.closed) return;
    const options = settings(value);
    Zotero.Prefs.set(this.key, JSON.stringify(options), true);
    // Other tabs/windows for this attachment share the saved view settings.
    for (const state of states.values()) {
      if (state.key !== this.key) continue;
      const previous = state.options;
      state.options = options;
      state.ui?.syncControls();
      for (const entry of state.views.values()) {
        entry.invalidate(previous);
      }
    }
  }
  flagButton(doc, index) {
    const node = element(doc, 'button', undefined, { type: 'button', title: t('Lesezeichen umschalten · Rechtsklick für Farbe', 'Toggle bookmark · Right-click for color'),
      'aria-label': t('Lesezeichen umschalten', 'Toggle bookmark') });
    node.append(flagIcon(doc));
    node.addEventListener('click', event => {
      event.preventDefault(); event.stopPropagation();
      this.toggleBookmark(index).catch(error => this.error(error));
    });
    node.addEventListener('contextmenu', event => {
      if (node.disabled || !this.reader._openContextMenu) return;
      event.stopPropagation();
      event.preventDefault();
      const frame = doc.defaultView.frameElement.getBoundingClientRect();
      const [current] = pageBookmarks(this.annotations(), index);
      const choices = Object.entries(colors).map(([color, names]) => ({
        label: t(...names), color, checked: current?.color === color, disabled: false,
        onCommand: () => this.toggleBookmark(index, color, current?.id).catch(error => this.error(error))
      }));
      const paint = event => {
        for (const item of event.target.querySelectorAll('menuitem')) {
          const choice = choices.find(c => c.label === item.getAttribute('label'));
          if (!choice) continue;
          const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="14" height="14" x="1" y="1" rx="2" fill="'+choice.color+'"/>' +
            (choice.checked ? '<path stroke="white" fill="none" d="M3 8l3 3 7-7"/>' : '')+'</svg>';
          const uri = 'data:image/svg+xml,'+encodeURIComponent(svg);
          item.setAttribute('image',uri);
          item.style.setProperty('list-style-image','url("'+uri+'")','important');
          item.style.setProperty('border-inline-start','4px solid '+choice.color,'important');
        }
      };
      this.reader._popupset?.addEventListener('popupshowing',paint,{once:true});
      this.reader._openContextMenu({ x: frame.left + event.clientX, y: frame.top + event.clientY,
        itemGroups: [choices] });
    });
    // Keep PDF.js/Zotero's annotation and selection gestures off this shortcut.
    node.addEventListener('pointerdown', event => event.stopPropagation());
    this.updateFlag(node, index); return node;
  }
  updateFlag(node, index) {
    node.setAttribute('aria-pressed', String(pageBookmarks(this.annotations(), index).length > 0));
    node.disabled = !this.canEdit() || pageBookmarks(this.annotations(), index).some(a => a.readOnly || a.isExternal);
  }
  updateButtons() {
    if (this.closed) return;
    this.ui?.updateTabState();
  }
  toggleBookmark(index, color, targetID) {
    return this.queue.run(async () => {
      const entry = this.activeView();
      if (!entry || !this.canEdit()) return;
      index ??= entry.viewer.currentPageNumber - 1;
      if (!Number.isInteger(index) || index < 0 || index >= entry.viewer.pagesCount) return;
      const existing = pageBookmarks(this.annotations(), index);
      if (existing.some(a => a.readOnly || a.isExternal)) return;
      if (color && !Object.hasOwn(colors, color)) return;
      if (color && (targetID || existing.length)) {
        const target = existing.find(mark => mark.id === targetID);
        if (!target) return;
        if (target.color === color) {
          Zotero.Prefs.set(bookmarkColorPref, color, true);
          return;
        }
        this.internal._annotationManager.updateAnnotations(contentData(this.reader._iframeWindow, [{ id: targetID, color }]));
      }
      else if (existing.length) {
        this.unmarkBookmarks(existing);
      }
      else {
        const page = waive(await entry.app.pdfDocument.getPage(index + 1));
        const bounds = await entry.naturalBounds(index);
        if (!this.canEdit()) return;
        const viewport = page.getViewport(contentData(entry.win, { scale: 1, rotation: page.rotate }));
        const annotation = bookmarkAnnotation(viewport, index, bounds,
          entry.view._getPageLabel(index, true), bookmarkTimestamp(new Date(),Zotero.locale,Zotero.Prefs.get('extensions.moteroCompliments.bookmarkDate',true)), Zotero.locale?.startsWith('de'));
        const chosen = color || Zotero.Prefs.get(bookmarkColorPref, true);
        if (Object.hasOwn(colors, chosen)) annotation.color = chosen;
        entry.primeBookmark(index);
        entry.view._onAddAnnotation(contentData(entry.win, annotation), false);
      }
      if (color) Zotero.Prefs.set(bookmarkColorPref, color, true);
      this.changedAnnotations();
    });
  }
  removeBookmark(id) {
    return this.queue.run(() => {
      const annotation = this.annotations().find(a => a.id === id);
      if (!this.canEdit() || !annotation || annotation.readOnly || annotation.isExternal
          || !pageBookmarks([annotation], annotation.position?.pageIndex).length) return;
      this.unmarkBookmarks([annotation]);
      this.changedAnnotations();
    });
  }
  unmarkBookmarks(annotations) {
    const deletions = [], updates = [];
    for (const annotation of annotations) {
      const action = bookmarkToggleOff(annotation, Zotero.locale);
      if (action.delete) deletions.push(annotation.id);
      else updates.push({ id: annotation.id, ...action.changes });
    }
    const manager = this.internal._annotationManager, win = this.reader._iframeWindow;
    if (updates.length) manager.updateAnnotations(contentData(win, updates));
    if (deletions.length) manager.deleteAnnotations(contentData(win, deletions));
  }
  changedAnnotations() {
    this.updateButtons(); this.ui?.renderBookmarks(); this.ui?.sidebar.refresh();
    for (const view of this.views.values()) view.schedule();
  }
  error(error) {
    logError(error);
    if (this.closed) return;
    const message = t('Motero: ', 'Motero: ') + String(error.message || error);
    // Inline status avoids a recurring modal when an unsupported reader changes.
    if (!this.status) {
      this.status = element(this.doc, 'div', '', { role: 'alert' });
      this.status.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:10000;'
        + 'background:Canvas;color:CanvasText;border:1px solid GrayText;padding:8px;max-width:420px';
      this.doc.body.append(this.status);
    }
    this.status.textContent = message;
    this.doc.defaultView.clearTimeout(this.errorTimer);
    this.errorTimer = this.doc.defaultView.setTimeout(() => { this.status?.remove(); this.status = null; }, 10000);
  }
  destroy() {
    if (this.closed) return;
    this.closed = true; this.observer.disconnect();
    this.doc.defaultView.removeEventListener('unload', this.unload);
    this.doc.defaultView.clearTimeout(this.errorTimer); this.status?.remove();
    this.removeCopy();
    this.removeOutlineMenu();
    this.restoreCreated?.(); clearPalette(this);
    if (this.doc.querySelector('.motero-palette')) this.internal.closeContextMenu();
    for (const row of this.doc.querySelectorAll('.motero-quick-tags,[data-mt-extra]')) row.remove();
    for (const node of this.doc.querySelectorAll('[data-mt-edit]')) node.removeAttribute('data-mt-edit');
    for (const dialog of this.dialogs) dialog.close();
    for (const entry of this.views.values()) entry.destroy();
    this.ui.destroy();
    this.views.clear(); this.buttons.clear(); this.dialogs.clear();
  }
}

export function adopt(reader, doc) {
  if (!active || reader._type !== 'pdf' || !reader._internalReader || !reader._item?.key) return null;
  let state = states.get(reader);
  if (state?.closed) { states.delete(reader); state = null; }
  if (!state) { state = new ReaderState(reader, doc); states.set(reader, state); }
  return state;
}
// EPUB has no PDF.js lifecycle, page labels, crop state or bookmark overlays.
function adoptSpeed(reader,doc) {
  if (reader._type !== 'epub') return adopt(reader,doc);
  if (!active || !reader._internalReader) return null;
  if (states.has(reader)) return states.get(reader);
  const state = {reader,doc,t,internal:waive(reader._internalReader),words:new Set(),changedAnnotations(){}};
  const style = element(doc,'style',SPEED_CSS);
  doc.head.append(style);
  const speed = new SpeedReader(state);
  state.ui = {speed,sync:()=>speed.sync()};
  const observer = new doc.defaultView.MutationObserver(signal(doc.defaultView,()=>speed.sync()));
  observer.observe(doc.body,contentData(doc.defaultView,{childList:true,subtree:true}));
  state.destroy = () => {
    state.closed=true;
    observer.disconnect();
    doc.defaultView.removeEventListener('unload',state.destroy);
    speed.destroy();
    style.remove();
    states.delete(reader);
  };
  doc.defaultView.addEventListener('unload',state.destroy);
  states.set(reader,state);
  return state;
}
function toolbar({ reader, doc }) {
  try {
    const state = adoptSpeed(reader, doc);
    if (state) state.ui.sync();
    else if (['pdf','epub'].includes(reader._type)) {
      // React can dispatch renderToolbar from createReader(), before Zotero
      // assigns _internalReader. No injected toolbar node remains to retrigger it.
      reader._initPromise.then(() => {
        if (!doc.defaultView.closed) adoptSpeed(reader, doc)?.ui.sync();
      }).catch(logError);
    }
  }
  catch (error) { logError(error); }
}
export async function startup({ id, rootURI }) {
  // Reader event handlers are registered synchronously during plugin startup.
  active = true; pluginID = id; pluginRoot = rootURI;
  resources = Services.io.getProtocolHandler('resource').QueryInterface(Components.interfaces.nsIResProtocolHandler);
  resources.setSubstitution('motero-compliments', Services.io.newURI(rootURI));
  removeTree=libraryTags(t);
  const wordsReady = initializeWords(rootURI);
  removeCopySettings = registerCopySettings(t);
  Zotero.PreferencePanes.register({ pluginID: id, id: 'motero-rsvp', label: 'Motero Compliments',
    src: t('rsvp-de.xhtml', 'rsvp-en.xhtml') }).catch(logError);
  const register = (type, fn) => { Zotero.Reader.registerEventListener(type, fn, id); bindings.push([type, fn]); };
  register('renderToolbar', toolbar);
  register('renderTextSelectionPopup', ({ reader, doc, params, append }) => {
    const state = adopt(reader, doc);
    if (state) selectionTags(state, params, append);
  });
  register('createViewContextMenu', ({ reader, doc, params, append }) => {
    if (!enabled('RSVP')) return;
    const state = adoptSpeed(reader, doc);
    if (!state) return;
    const dom = textView(state.internal);
    const range = dom && caretAt(dom.view,params.x,params.y);
    if (!range && !(dom ? params.position : params.position?.rects?.length)) return;
    const position = params.position;
    append({ label: t('RSVP ab hier', 'RSVP from here'), onCommand: () => {
      if (!state.closed) state.ui.speed.open({ position, range, text: '', fromHere: true });
    } });
  });
  register('createSelectorContextMenu', ({ reader, doc, append }) => {
    const state = adopt(reader, doc);
    if (state?.tagArea) appendPin(state, append);
  });
  register('createAnnotationContextMenu', ({ reader, doc, params }) => {
    const state = adopt(reader, doc);
    if (state) {
      state.paletteIDs = Array.from(params.ids);
      state.paletteCurrent = params.currentID;
    }
  });
  await wordsReady;
  // Plugin enables/upgrades must also adopt already open tabs and reader windows.
  for (const reader of Zotero.Reader._readers) {
    await reader._initPromise;
    if (!['pdf','epub'].includes(reader._type)) continue;
    const doc = reader._iframeWindow?.document;
    if (doc) toolbar({ reader, doc });
  }
  for (const name of ['RSVP','Bookmarks']) observers.push(Zotero.Prefs.registerObserver(
    'extensions.moteroCompliments.enable'+name, () => {
      for (const state of states.values()) { state.ui.sync(); state.changedAnnotations(); }
    },true));
  observers.push(Zotero.Prefs.registerObserver('extensions.moteroCompliments.rsvp.pair',()=>{
    for (const state of states.values()) state.ui.speed.sync();
  },true));
  observerID = Zotero.Notifier.registerObserver({ notify: () => {
    for (const state of states.values()) state.changedAnnotations();
  } }, ['item'], 'moteroCompliments');
}
let observerID;
export function shutdown() {
  for (const id of observers.splice(0)) Zotero.Prefs.unregisterObserver(id);
  removeTree?.();
  removeCopySettings?.();
  removeCopySettings = null;
  active = false;
  if (observerID) Zotero.Notifier.unregisterObserver(observerID);
  observerID = null;
  // Some older Reader versions inverted unregisterEventListener's predicate.
  // Per-plugin removal is used by Zotero's own plugin shutdown path as well.
  if (Zotero.Reader._unregisterEventListenerByPluginID) Zotero.Reader._unregisterEventListenerByPluginID(pluginID);
  else for (const [type, fn] of bindings) Zotero.Reader.unregisterEventListener(type, fn);
  bindings.length = 0;
  for (const state of states.values()) state.destroy();
  states.clear();
  resources?.setSubstitution('motero-compliments', null);
}

export { writeOutlineCopy } from './outline-file.mjs';
