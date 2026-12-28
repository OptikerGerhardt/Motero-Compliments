import { watchPalette } from './annotation-palette.mjs';
import { learnWords } from './dictionaries.mjs';
import { constrainReadingFrame, sideNotes } from './crop-policy.mjs';
import { buildReadingModel, buildReadingProfiles, getReadingFit, getReadingSamples,
  getReadingMarginalia, localReadingPages, readingPageKind, resolveReadingBounds, rotateReadingBounds }
  from './vendor/motero/reading-layout.mjs';
import { CropCache } from './crop-cache.mjs';
import { Geometry } from './geometry.mjs';
import { WorkQueue, preparationPages } from './work-queue.mjs';
import { cropForPage, paddedBounds, isReaderBookmark } from './core.mjs';
import { waive, contentData, signal, drawingHook } from './bridge.mjs';
import { listenForCopy } from './reader-copy.mjs';
import { PDF_CSS } from './styles.mjs';
import { flagIcon } from './ui.mjs';
// Ignore isolated oversized sheets, then fit both sides of the spread.
export function spreadSize(samples) {
  function dimension(key) {
    return Math.max(...[0, 1].map(side => {
      const values = samples.filter(p => p.index % 2 === side).map(p => p[key]).sort((a, b) => a - b);
      return values[Math.floor((values.length - 1) / 2)] || 0;
    }));
  }
  return { width: dimension('width'), height: dimension('height') };
}

// Expand paper, not the text. Leave omitted side columns outside the
// measured frame even when this prevents reaching the target width.
export function standardFrame(bounds, target, excluded = []) {
  const [left, top, right, bottom] = bounds;
  if (!(target > right-left)) return bounds;
  const min = excluded.some(r=>r[2] <= left+.004) ? left : 0;
  const max = excluded.some(r=>r[0] >= right-.004) ? right : 1;
  const width = Math.min(max-min, target);
  const x = Math.max(min, Math.min(max-width, (left+right-width)/2));
  return [x,top,x+width,bottom];
}

// Motero Reader beta 351, reader-bookmark.mjs::bookmarkFlagRect.
// Use the cropped paper as the local viewport on Desktop.
export function flagSize(scale, width, height) {
  const inset = Math.min(16 * scale, width / 4);
  const w = Math.min(17.5 * scale, width - inset, height * .7);
  return { inset, width: w, height: w / .7 };
}

export function overviewSize(samples) {
  const typical = key => {
    const values = samples.map(page => page[key]).filter(n => n > 0).sort((a,b) => a-b);
    const median = values[Math.floor((values.length - 1) / 2)];
    // Winsorize title sheets and unusually short final pages.
    return values.reduce((sum, n) => sum + Math.max(.94 * median, Math.min(1.1 * median, n)), 0) / values.length;
  };
  return { width: typical('width'), height: typical('height') };
}

export function overviewFrame(b, w, h, size, reveal, preserveWidth=false) {
  function expand(lo, hi, target) {
    const width = Math.min(1, Math.max(hi - lo, target));
    const start = Math.max(0, Math.min(1 - width, (lo + hi - width) / 2));
    return [start, start + width];
  }
  const [left,right] = expand(b[0], b[2], preserveWidth ? 0 : size.width / w * reveal);
  const [top,bottom] = expand(b[1], b[3], size.height / h * reveal);
  const width = (right-left)*w, height = (bottom-top)*h;
  const zoom = Math.min(1, size.width/width, size.height/height);
  return { bounds: [left, top, right, bottom], zoom,
    dx: (size.width / zoom - width) / 2, dy: (size.height / zoom - height) / 2 };
}

const FULL = [0, 0, 1, 1];

function visiblePageIndexes(viewer) {
  try {
    if (typeof viewer._getVisiblePages !== 'function') return [];
    const views = viewer._getVisiblePages()?.views;
    if (!Array.isArray(views)) return [];
    return views.filter(entry => Number.isInteger(entry?.id)).map(entry => entry.id - 1);
  }
  catch { return []; }
}

export class Analysis {
  constructor(win, rootURI, attachment) {
    this.win = waive(win);
    this.pdf = waive(this.win.PDFViewerApplication.pdfDocument);
    this.attachment = attachment;
    this.rootURI = rootURI;
    this.raw = new Map();
    this.work = new WorkQueue(2);
  }
  content() {
    if (!this.api) {
      Services.scriptloader.loadSubScriptWithOptions(this.rootURI + 'analysis.js', {
        target: this.win, ignoreCache: true, allowUnsafeURL: true
      });
      this.api = waive(this.win.MoteroPageAnalysis);
    }
    return this.api;
  }
  start() {
    if (this.renderer) return this.renderer;
    this.renderer = waive(this.content().create());
    return this.renderer;
  }
  async extract(renderer, index, textOnly = false) {
    const result = await renderer.extract(contentData(this.win, { index, optimized: true, textOnly }));
    if (renderer !== this.renderer) throw Error('Analysis stopped');
    const page = Components.utils.cloneInto(waive(result), globalThis);
    if (page.lines) for (const line of page.lines) learnWords(this.words, line.text);
    return page;
  }
  async read(index, background = false) {
    const renderer = this.start();
    if (this.geometry?.crashed) {
      this.raw.clear();
      this.geometry.destroy();
      this.geometry = null;
    }
    if (this.raw.has(index)) {
      const value = this.raw.get(index);
      this.raw.delete(index);
      this.raw.set(index, value);
      return value;
    }
    return this.work.run(index, async () => {
      if (renderer !== this.renderer) throw Error('Analysis stopped');
      const value = await this.render(index, renderer);
      if (renderer !== this.renderer) throw Error('Analysis stopped');
      this.raw.set(index, value);
      if (this.raw.size > 64) {
        const oldest = this.raw.keys().next().value;
        this.raw.delete(oldest);
        this.geometry.forget(oldest);
      }
      return value;
    }, background);
  }
  async render(index, renderer = this.renderer) {
    const { pixels, ...page } = await this.extract(renderer, index);
    const geometry = this.geometry ??= new Geometry();
    if (pixels) await geometry.store(index, pixels);
    else await geometry.ready;
    if (renderer !== this.renderer) throw Error('Analysis stopped');
    return page;
  }
  policyKey(options) {
    return `width1:${options.includeMarginalia}:${options.includeReferences}`;
  }
  async buildProfile(options, keepGoing) {
    const renderer = this.start();
    const stillCurrent = () => renderer === this.renderer && keepGoing();
    const samples = [];
    for (const index of getReadingSamples(this.pdf.numPages)) {
      if (!stillCurrent()) return null;
      samples.push(await this.read(index, true));
    }
    const model = buildReadingModel(samples);
    const frames = [];
    for (const page of samples) {
      if (!stillCurrent()) return null;
      const bounds = await this.geometry.bounds(page.index, page.lines, model, options);
      frames.push({ index: page.index, bounds, kind: readingPageKind(page.lines, bounds) });
    }
    if (!stillCurrent()) return null;
    const profiles = buildReadingProfiles(frames);
    const sizes = samples.map(page => {
      const b = profiles.profiles[page.index%2] || profiles.profiles.find(Boolean);
      return { index:page.index, width:b && page.viewport?.width*(b[2]-b[0]) };
    }).filter(s=>s.width>0);
    return { key: this.policyKey(options), model, profiles, width:spreadSize(sizes).width };
  }
  async bounds(index, options, background = false) {
    const renderer = this.start();
    const key = this.policyKey(options);
    const profile = this.profile?.key === key ? this.profile : null;
    const cacheKey = `${index}:${key}`;
    this.cache ??= new CropCache(this.attachment, this.pdf);
    // File metadata and saved frames can arrive after the visible crop.
    const cached = this.cache.frames.get(cacheKey);
    if (cached) return cached;
    const page = await this.read(index, background);
    if (!profile) return await this.geometry.bounds(index, page.lines, buildReadingModel([page]), options) || FULL;

    // Global profiles refine provisional bounds after the current page is visible.
    // Only text is needed from nearby pages to classify running heads.
    if (!page.nearby) {
      const nearby = [page];
      for (let i = Math.max(0, index - 2); i <= Math.min(this.pdf.numPages - 1, index + 2); i++) {
        if (i !== index) nearby.push(this.raw.get(i) || await this.extract(renderer, i, true));
      }
      page.nearby = localReadingPages(nearby.sort((a, b) => a.index - b.index), index)
        .map(({ index, lines }) => ({ index, lines }));
    }
    if (renderer !== this.renderer) throw Error('Analysis stopped');
    const model = page.nearby.length >= 3 ? buildReadingModel(page.nearby) : profile.model;
    for (const text of profile.model.repeated) model.repeated.add(text);
    const bounds = await this.geometry.bounds(index, page.lines, model, options);
    if (renderer !== this.renderer) throw Error('Analysis stopped');
    const resolved = [...resolveReadingBounds(bounds, index, profile.profiles, readingPageKind(page.lines, bounds))];
    const refs = getReadingMarginalia(page.lines, model, index);
    const omitted = [...(options.includeReferences ? [] : refs), ...(options.includeMarginalia ? [] : sideNotes(page.lines, refs))];
    const standard=profile.profiles.profiles[index%2];
    if(standard && bounds && !['scan','columns'].includes(readingPageKind(page.lines,bounds))) {
      for(const axis of [0,1]) {
        if(resolved[axis+2]-resolved[axis] < .86*(standard[axis+2]-standard[axis])) {
          resolved[axis]=Math.min(resolved[axis],standard[axis]);
          resolved[axis+2]=Math.max(resolved[axis+2],standard[axis+2]);
        }
      }
    }
    const stable = standardFrame(constrainReadingFrame(bounds, resolved, omitted, false),
      profile.width / page.viewport?.width, omitted);
    this.cache.remember(cacheKey, stable);
    return stable;
  }
  stop() {
    this.renderer?.destroy();
    this.renderer = null;
    this.geometry?.destroy();
    this.geometry = null;
    this.raw.clear();
    this.work = new WorkQueue(2);
  }
  destroy() {
    this.stop();
    this.cache?.flush();
  }
}

// Only the page's visible frame and layout margins change. Its full coordinate
// plane, PDF.js viewport, text layer and annotation coordinates remain intact.
export class PDFView {
  constructor(view, state) {
    this.view = waive(view);
    this.state = state;
    this.win = waive(view._iframeWindow);
    this.app = waive(this.win.PDFViewerApplication);
    this.viewer = waive(this.app.pdfViewer);
    this.labels = new Map();
    this.restorePalette=watchPalette(state,view);
    if (view === waive(state.internal._primaryView)) {
      this.loadPrintedLabels().catch(error => { if (!this.closed) Zotero.logError(error); });
    }
    const pref='extensions.moteroCompliments.scrollMode';
    const mode=Zotero.Prefs.get(pref,true);
    if(!this.viewer.spreadMode && this.viewer.pagesCount<=10000)
      this.view.setScrollMode?.(Number.isInteger(mode)?mode:2);
    this.jump=e=>{
      if(!this.overview || e.button!==0 || e.defaultPrevented || e.ctrlKey || e.shiftKey || e.metaKey ||
        e.target.closest?.('button,a,.motero-page-corner,.annotationLayer,.annotationEditorLayer') ||
        !this.win.getSelection()?.isCollapsed || state.internal._state.tool?.type!=='pointer')return;
      const div=e.target.closest?.('.page');
      const number=Number(div?.getAttribute('data-page-number'));
      if(!number || this.state.internal._state.selectedAnnotationIDs?.length)return;
      e.stopPropagation();
      e.preventDefault();
      // Finish dispatching the page gesture before PDF.js recycles its canvases.
      const sourceScale = this.viewer.currentScale;
      const request = this.jumpTarget = { number };
      const valid = () => !this.closed && request === this.jumpTarget && this.viewer.scrollMode === 2;
      this.win.requestAnimationFrame(() => {
        if (!valid() || this.viewer.currentScale !== sourceScale || !div.isConnected) return;
        this.viewer.currentScaleValue = this.readScale || 'page-width';
        this.gridOrigin = number - 1;
        const reading = this.viewer.currentScale;
        this.win.requestAnimationFrame(() => {
          if (!valid() || this.viewer.currentScale !== reading) return;
          this.viewer.scrollPageIntoView(contentData(this.win, { pageNumber: number }));
        });
      });
    };
    this.viewer.container.addEventListener('click',this.jump,true);
    this.analysis = new Analysis(this.win, state.rootURI, state.reader._item);
    this.analysis.words = state.words;
    this.bounds = new Map();
    this.busHandlers = [];
    this.saved = new Map();
    this.corners = new Map();
    this.dirty = new Set();
    this.noteHooks = new Map();
    // Ignore the backing note only for pointer hit testing. Zotero still
    // owns the original PDF position and its annotation list.
    const original = view.getSelectableAnnotations;
    if (typeof original === 'function') {
      const hook = drawingHook(state.reader._iframeWindow, position => {
        const hits = original.call(view,waive(position));
        if (this.closed || !state.bookmarksEnabled || !hits?.length) return hits;
        for (let i=hits.length-1;i>=0;i--)
          if (isReaderBookmark(hits[i])) hits.splice(i,1);
        return hits;
      });
      view.getSelectableAnnotations=hook;
      this.restoreHitTest=()=>{ if (waive(view.getSelectableAnnotations)===waive(hook)) view.getSelectableAnnotations=original; };
    }
    this.generation = 0;
    this.nextPage = 0; this.autoFit = true; this.warmQueue = []; this.warmWorkers = 0; this.preparationErrors = new Set();
    this.style = this.win.document.createElement('style');
    this.style.textContent = PDF_CSS;
    this.win.document.head.append(this.style);
    for (const name of ['pagerendered', 'rotationchanging', 'scrollmodechanged', 'spreadmodechanged']) {
      this.on(name, () => {
        this.notePagesDirty = true;
        if (name !== 'pagerendered') this.rescale = true;
        if (name === 'scrollmodechanged') {
          this.gridOrigin = this.viewer.currentPageNumber - 1;
          if (!this.viewer.spreadMode) Zotero.Prefs.set(pref,this.viewer.scrollMode,true);
        }
        this.schedule(name === 'rotationchanging');
      });
    }
    this.on('scalechanging', () => {
      for (const badge of this.labels.values()) badge.remove();
      this.labels.clear();
      for (const corner of this.corners.values()) corner.style.visibility='hidden';
      if (this.viewer.scrollMode === 2) this.gridOrigin ??= this.viewer.currentPageNumber - 1;
      if (!this.settingScale && this.state.options.mode !== 'off') {
        this.autoFit = ['page-width', 'auto'].includes(this.viewer.currentScaleValue);
        this.fitWanted ||= this.autoFit;
      }
      this.rescale = true;
      this.schedule();
    });
    this.on('pagechanging', () => { this.notePagesDirty = true; this.schedule(); state.updateButtons(); });
    this.scroll = () => {
      this.lastScroll = this.win.performance.now();
      if (!this.scrollFrame && this.overview) this.scrollFrame = this.win.requestAnimationFrame(() => {
        this.scrollFrame = null;
        if (this.closed || this.rescale || !this.overview) return;
        const visible = visiblePageIndexes(this.viewer);
        this.updateBookmarks(visible);
        this.numberPages(visible);
      });
      if (this.state.options.mode !== 'off' || this.overview) this.schedule();
    };
    this.viewer.container.addEventListener('scroll', this.scroll);
    this.resize = new this.win.ResizeObserver(signal(this.win, () => this.schedule(true)));
    this.resize.observe(this.viewer.container);
    this.unload = () => this.destroy();
    this.win.addEventListener('unload', this.unload);
    this.removeCopy = listenForCopy(state, this.win);
    this.previousScale = this.viewer.currentScaleValue;
    this.schedule(true);
  }
  async loadPrintedLabels() {
    // Desktop 10 can infer a different sequence from the first 25 pages.
    // Wait for that pass before comparing against the actual PDF number tree.
    const pdf = waive(this.app.pdfDocument);
    const labels = await pdf.getPageLabels?.();
    if (!Array.isArray(labels) || labels.length !== pdf.numPages) return;
    await this.view._pageLabelsPromise;
    if (this.closed || this.view._destroyed || waive(this.app.pdfDocument) !== pdf) return;
    this.printedLabels = Array.from(labels);
    this.syncPrintedLabels();
  }
  syncPrintedLabels() {
    const {view,state,printedLabels} = this;
    if (!printedLabels || this.closed || view._destroyed || view !== waive(state.internal._primaryView)) return;
    if (this.checkedLabels === view._pageLabels) return;
    this.checkedLabels = view._pageLabels;
    if (typeof view._onSetPageLabels !== 'function' ||
        printedLabels.every((label,i) => label === view._pageLabels?.[i])) return;
    view._onSetPageLabels(contentData(state.reader._iframeWindow,printedLabels));
    this.checkedLabels = view._pageLabels;
    view._updateViewStats?.();
    this.schedule();
  }
  on(name, fn) {
    const handler = signal(this.win, fn);
    this.app.eventBus.on(name, handler);
    this.busHandlers.push([name, handler]);
  }
  schedule(fit = false) {
    if (this.closed || this.failed) return;
    this.fitWanted ||= fit;
    if (this.timer) return;
    this.timer = this.win.setTimeout(() => {
      this.timer = null;
      const wanted = this.fitWanted; this.fitWanted = false;
      const generation = this.generation;
      this.refresh(wanted).catch(error => {
        if (!this.closed && generation === this.generation) { this.failed = true; this.state.error(error); }
      });
    }, 60);
  }
  invalidate(previous) {
    const options = this.state.options;
    this.failed = false;
    this.autoFit = true;
    if (previous?.mode === 'off' && options.mode !== 'off') this.previousScale = this.viewer.currentScaleValue;
    this.generation++;
    this.win.clearTimeout(this.warmTimer);
    this.warmTimer = null;
    this.warmQueue = [];
    this.preparationErrors.clear();
    this.nextPage = 0;
    if (!previous || previous.mode !== options.mode || previous.margin !== options.margin
        || previous.includeMarginalia !== options.includeMarginalia || previous.includeReferences !== options.includeReferences
        || (options.mode === 'manual' && JSON.stringify(previous.crops) !== JSON.stringify(options.crops))) {
      this.bounds.clear();
      this.dirty.clear();
      this.resetFrames = true;
      this.preview = null;
    }
    if (options.mode !== 'automatic') this.analysis.stop();
    if (this.analysis.profile?.key !== this.analysis.policyKey(options)) {
      this.analysis.profile = null;
      this.profileFailed = false;
    }
    if (options.mode === 'off' && this.layout) {
      const anchor = this.captureAnchor();
      this.clearCrops();
      this.restoreScale();
      this.restoreAnchor(anchor);
    }
    this.schedule(true);
  }
  captureAnchor() {
    const page = this.viewer.getPageView(this.viewer.currentPageNumber - 1);
    const div = page?.div;
    if (!div?.isConnected) return null;
    const { top, left } = div.getBoundingClientRect();
    return { div, top, left: this.rescale && !this.autoFit ? left : null };
  }
  restoreAnchor(anchor) {
    if (!anchor?.div.isConnected) return;
    const rect = anchor.div.getBoundingClientRect();
    // Negative margins change a second time when the new viewport is ready.
    if (anchor.left != null) this.viewer.container.scrollLeft += rect.left - anchor.left;
    const delta = rect.top - anchor.top;
    if (delta) this.viewer.container.scrollTop += delta;
  }
  clearCrops() {
    const host = this.viewer.viewer;
    host.removeAttribute('data-motero-cropping');
    this.layout?.destroy();
    this.layout = null;
    for (const [div, { original }] of this.saved) {
      for (const [key, [value, priority]] of original) {
        if (value) div.style.setProperty(key, value, priority);
        else div.style.removeProperty(key);
      }
      div.removeAttribute('data-motero-crop');
    }
    this.saved.clear();
    this.gridSize = null;
    this.standard = null;
    this.resetFrames = false;
    this.rescale = false;
  }
  async naturalBounds(index, background = false) {
    const options = this.state.options;
    if (options.mode === 'off') return FULL;
    if (options.mode === 'manual') {
      const page = waive(await this.app.pdfDocument.getPage(index + 1));
      // Manual crops are stored before user view rotation, like Motero.
      return rotateReadingBounds(cropForPage(options.crops, index) || FULL, page.rotate);
    }
    if (!background) this.preparationErrors.delete(index);
    return paddedBounds(await this.analysis.bounds(index, options, background), options.margin);
  }
  hasWork() {
    return this.warmQueue.length || this.nextPage < this.viewer.pagesCount || this.needsProfile();
  }
  prepareAhead(current) {
    if (this.closed || this.state.options.mode !== 'automatic') return;
    if (this.warmCenter === current && this.warmGeneration === this.generation) {
      if (!this.warmWorkers && this.hasWork()) this.scheduleWarm();
      return;
    }
    const direction = this.warmCenter !== undefined && current < this.warmCenter ? -1 : 1;
    this.warmCenter = current; this.warmGeneration = this.generation;
    this.warmQueue = preparationPages(current, this.viewer.pagesCount, direction)
      .filter(index => !this.bounds.has(index) && !this.preparationErrors.has(index));
    this.scheduleWarm();
  }
  scheduleWarm() {
    if (this.warmTimer) return;
    this.warmTimer = this.win.setTimeout(() => {
      this.warmTimer = null;
      if (!this.warmWorkers && this.hasWork()) this.warm();
    }, 150);
  }
  needsProfile() {
    return this.state.options.mode === 'automatic' && !this.analysis.profile && !this.profileFailed;
  }
  idle() {
    return !this.closed && !this.busy && this.win.performance.now() - (this.lastScroll ?? -Infinity) >= 150;
  }
  async warm() {
    this.warmWorkers++;
    const generation = this.generation;
    const current = this.viewer.currentPageNumber;
    try {
      if (this.needsProfile() && this.idle()) {
        const options = this.state.options;
        const keepGoing = () => this.idle() && generation === this.generation && this.viewer.currentPageNumber === current;
        try {
          const profile = await this.analysis.buildProfile(options, keepGoing);
          if (profile && keepGoing()) {
            this.analysis.profile = profile;
            this.bounds.clear();
            this.dirty.clear();
            // The old queue was filtered against provisional frames. Rebuild
            // it so all look-ahead pages are prepared under the final profile.
            this.preview = null;
            this.nextPage = 0;
            this.warmCenter = undefined;
            this.warmQueue = [];
            this.schedule(true);
            return;
          }
        }
        catch (error) {
          // Keep using the measured local frame when sampling another page fails.
          if (generation === this.generation && !this.closed) {
            this.profileFailed = true;
            Zotero.logError(error);
          }
        }
      }
      while (!this.closed && generation === this.generation && (this.warmQueue.length || this.nextPage < this.viewer.pagesCount)) {
        if (!this.idle()) break;
        const index = this.warmQueue.shift() ?? this.nextPage++;
        if (this.bounds.has(index) || this.preparationErrors.has(index)) continue;
        try {
          const bounds = await this.naturalBounds(index, true);
          if (this.closed || generation !== this.generation) continue;
          this.bounds.set(index, bounds);
          this.dirty.add(index);
          this.viewer.viewer.setAttribute('data-motero-prepared-pages', String(this.bounds.size));
          this.viewer.viewer.setAttribute('data-motero-analysis-cache', String(this.analysis.raw.size));
          this.schedule();
        }
        catch (error) {
          if (!this.closed && generation === this.generation) this.preparationErrors.add(index);
        }
      }
    }
    finally {
      this.warmWorkers--;
      if (!this.closed && this.state.options.mode === 'automatic' && this.hasWork()) {
        this.scheduleWarm();
      }
    }
  }
  prepareDocument(current) {
    const options = this.state.options;
    const profile = this.analysis.profile?.profiles.profiles;
    const fallback = profile?.find(Boolean) || this.bounds.get(current) || FULL;
    this.preview = [0, 1].map(side => profile?.[side] ? paddedBounds(profile[side], options.margin) : fallback);
    // PDF.js creates page shells before rendering canvases. Give every shell
    // its frame once, including destinations far outside the look-ahead window.
    for (let i = 0; i < this.viewer.pagesCount; i++) {
      const cached = this.analysis.cache?.frames.get(i + ':' + this.analysis.policyKey(options));
      if (options.mode === 'automatic' && cached) this.bounds.set(i, paddedBounds(cached, options.margin));
      this.dirty.add(i);
    }
    this.viewer.viewer.setAttribute('data-motero-prepared-pages', String(this.bounds.size));
  }
  displayed(index, pageView) {
    const options = this.state.options;
    if (options.mode === 'manual') {
      return rotateReadingBounds(cropForPage(options.crops, index) || FULL, pageView.viewport.rotation);
    }
    const bounds = this.bounds.get(index) || this.preview?.[index % 2] || FULL;
    return rotateReadingBounds(bounds, pageView.viewport.rotation - (pageView.pdfPage?.rotate || 0));
  }
  async refresh(fit = false) {
    if (this.closed) return;
    if (this.busy) { this.again = true; this.fitWanted ||= fit; return; }
    this.busy = true;
    const generation = this.generation;
    try {
      const current = this.viewer.currentPageNumber - 1;
      const visible = visiblePageIndexes(this.viewer);
      const indexes = [...new Set([current, ...visible])].filter(i => i >= 0 && i < this.viewer.pagesCount);
      const mode = this.state.options.mode;
      if (mode !== 'off') {
        // A failed background measurement must not disable later pages.
        if (mode === 'automatic' && indexes.includes(current) && !this.bounds.has(current)) {
          let bounds;
          try { bounds = await this.naturalBounds(current); }
          catch (error) {
            if (this.closed || generation !== this.generation) return;
            Zotero.logError(error);
            bounds = FULL;
          }
          if (this.closed || generation !== this.generation) return;
          this.bounds.set(current, bounds);
          this.dirty.add(current);
        }
        if (this.viewer.currentPageNumber !== current + 1) {
          this.again = true;
          this.fitWanted ||= fit;
          return;
        }
        if (!this.preview) this.prepareDocument(current);
        const changes = this.dirty.size || this.rescale || indexes.some(index => {
          const page = this.viewer.getPageView(index);
          return this.saved.get(page.div)?.viewport !== page.viewport;
        });
        if (changes || this.resetFrames || fit && this.autoFit) {
          const anchor = this.captureAnchor();
          const reset = this.resetFrames;
          if (reset) this.clearCrops();
          if (fit) this.fit();
          const changed = this.applyPages(indexes);
          if (reset || changed) this.restoreAnchor(anchor);
        }
        this.prepareAhead(current);
      }
      if (mode === 'off') this.rescale = false;
      if (this.gridOrigin != null) {
        const page = this.viewer.getPageView(this.gridOrigin)?.div;
        this.gridOrigin = null;
        if (page && this.gridSize && this.viewer.scrollMode === 2) {
          const container = this.viewer.container, paper = page.getBoundingClientRect();
          const r = container.getBoundingClientRect();
          const [top, , bottom] = this.saved.get(page)?.trims || [0,0,0];
          const zoom = Number(page.style.zoom) || 1;
          const y = paper.top + top * zoom - r.top;
          const end = paper.bottom - bottom * zoom - r.top;
          if (end - y <= container.clientHeight) {
            if (y < 0) container.scrollTop += y - 3;
            else if (end > container.clientHeight) container.scrollTop += end - container.clientHeight + 3;
          }
        }
      }
      this.updateBookmarks(indexes);
      const paper=this.viewer.scrollMode===2 && this.viewer.getPageView(current);
      const fullWidth=paper?.viewport?.width || Infinity;
      this.overview=this.viewer.scrollMode===2 && !this.viewer.spreadMode &&
        (this.viewer.currentScale<.6 || (this.gridSize?.width || fullWidth)*2+16<=this.viewer.container.clientWidth);
      if(!this.overview && this.viewer.currentScale>=.6) this.readScale=this.viewer.currentScaleValue;
      this.numberPages?.(indexes);
      const active = this.overview ? paper?.div : null;
      if (active !== this.activePaper) {
        this.activePaper?.removeAttribute('data-motero-current');
        this.activePaper = active;
        active?.setAttribute('data-motero-current', '');
      }
      if (mode === 'automatic') {
        this.viewer.viewer.setAttribute('data-motero-analysis-worker', String(!!this.analysis.geometry?.worker));
        this.viewer.viewer.setAttribute('data-motero-profile', this.analysis.profile ? 'ready' : 'local');
      }
      else {
        this.viewer.viewer.removeAttribute('data-motero-profile');
        this.viewer.viewer.removeAttribute('data-motero-analysis-worker');
      }
      this.viewer.viewer.setAttribute('data-motero-generation', String(this.generation));
    }
    finally {
      this.busy = false;
      if (this.again) { this.again = false; this.schedule(this.fitWanted); }
    }
  }
  applyPages(visible) {
    const host = this.viewer.viewer;
    if (!this.layout) this.layout = waive(this.analysis.content().installLayout());
    host.setAttribute('data-motero-cropping', '');
    const wrapped = this.viewer.scrollMode === 2 && !this.viewer.spreadMode;
    if (this.preview && (this.rescale || !this.standard || this.gridPreview !== this.preview || !!this.gridSize !== wrapped)) {
      this.gridPreview = this.preview;
      const samples = getReadingSamples(this.viewer.pagesCount).map(i => {
        const page = this.viewer.getPageView(i);
        const b = this.state.options.mode === 'manual' ? this.displayed(i, page)
          : rotateReadingBounds(this.preview[i % 2], this.viewer.pagesRotation || 0);
        return { index:i, width: page.viewport.width * (b[2]-b[0]), height: page.viewport.height * (b[3]-b[1]) };
      });
      this.standard = spreadSize(samples);
      if (wrapped) {
        this.gridSize = overviewSize(samples);
        // Keep explicit odd/even manual frames on their existing grid.
        if (this.state.options.mode === 'automatic') this.gridSize.width = this.standard.width;
      }
      this.rescale = true;
    }
    if (!wrapped) this.gridSize = null;
    const indexes = new Set([...this.dirty, ...visible]);
    if (this.rescale) {
      for (const { index } of this.saved.values()) indexes.add(index);
    }
    this.dirty.clear();
    this.rescale = false;
    let changed = false;
    for (const index of indexes) {
      if (!this.preview && !this.bounds.has(index)) continue;
      const page = waive(this.viewer.getPageView(index));
      if (!page?.div) continue;
      const { div, viewport } = page;
      let b = this.displayed(index, page);
      const { width: w, height: h } = viewport;
      if (this.state.options.mode === 'automatic' && !this.bounds.has(index) && this.standard)
        b = standardFrame(b,this.standard.width/w);
      const grid = this.gridSize && (this.viewer.currentScale<.6 || this.gridSize.width*2+16<=this.viewer.container.clientWidth) && overviewFrame(b, w, h, this.gridSize,
        this.state.options.mode === 'manual' ? 0 : Math.min(1, this.viewer.container.clientHeight / this.gridSize.height),this.bounds.has(index));
      if (grid) b = grid.bounds;
      const trims = [b[1] * h, (1 - b[2]) * w, (1 - b[3]) * h, b[0] * w];
      const signature = [...trims, grid?.zoom, grid?.dx, grid?.dy].join(' ');
      let saved = this.saved.get(div);
      if (saved?.signature === signature) {
        saved.viewport = viewport;
        continue;
      }
      if (!saved) {
        const keys = ['zoom', '--motero-inset', 'clip-path', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left'];
        const original = keys.map(key => [key, [div.style.getPropertyValue(key), div.style.getPropertyPriority(key)]]);
        saved = { index, original };
        this.saved.set(div, saved);
      }
      Object.assign(saved, { signature, viewport, trims });
      div.setAttribute('data-motero-crop', trims.join(' '));
      div.style.setProperty('--motero-inset', trims.map(n => n + 'px').join(' '));
      if (grid) div.style.setProperty('zoom', String(grid.zoom));
      else div.style.removeProperty('zoom');
      div.style.setProperty('clip-path', `inset(${trims.map(n => `${n}px`).join(' ')})`, 'important');
      ['top', 'right', 'bottom', 'left'].forEach((side, i) => {
        const extra = grid ? (i % 2 ? grid.dx : grid.dy) : 0;
        div.style.setProperty(`margin-${side}`, `${extra-trims[i]}px`, 'important');
      });
      changed = true;
    }
    return changed;
  }
  numberPages(visible) {
    if(!this.labels)return;
    const show=new Set(this.overview?visible:[]);
    for(const [index,badge] of this.labels) if(!show.has(index)||!badge.isConnected){
      badge.remove();this.labels.delete(index);
    }
    if(!show.size)return;
    const container = this.viewer.container;
    const frame = container.getBoundingClientRect();
    for(const index of show){
      const div=this.viewer.getPageView(index)?.div;
      if(!div)continue;
      let badge=this.labels.get(index);
      if(!badge){
        badge=this.win.document.createElement('span');
        badge.className='mt-folio';container.append(badge);this.labels.set(index,badge);
      }
      const [top,right,bottom,left]=this.saved.get(div)?.trims || [0,0,0,0];
      const rect=div.getBoundingClientRect(), zoom=Number(div.style.zoom)||1;
      const center=(rect.left+rect.right+(left-right)*zoom)/2;
      const width = Math.min(70,Math.floor(rect.width-(left+right)*zoom)-4);
      badge.hidden = width < 16 || rect.height-(top+bottom)*zoom < 17;
      if (badge.hidden) continue;
      badge.style.width=width+'px';
      badge.style.top=Math.round(rect.bottom-bottom*zoom-frame.top+container.scrollTop-15)+'px';
      badge.style.left=Math.round(center-frame.left+container.scrollLeft-width/2)+'px';
      const text=this.view._pageLabels?.[index] || String(index+1);
      if(badge.textContent!==text)badge.textContent=text;
    }
  }
  updateBookmarks(visible) {
    if(this.state.bookmarksEnabled===false){
      for(const node of this.corners.values())node.remove();
      this.corners.clear();this.hideNativeBookmarkNotes(new Map());return;
    }
    const bookmarks = new Map();
    for (const mark of this.state.annotations()) {
      if (!isReaderBookmark(mark)) continue;
      const index = mark.position?.pageIndex;
      if (!Number.isInteger(index)) continue;
      if (bookmarks.has(index)) bookmarks.get(index).push(mark);
      else bookmarks.set(index, [mark]);
    }
    this.hideNativeBookmarkNotes(bookmarks);
    const indexes = new Set(visible);
    for (const [div, corner] of this.corners) {
      if (div.isConnected && corner.isConnected && indexes.has(Number(corner.dataset.pageIndex))) continue;
      corner.remove();
      this.corners.delete(div);
    }
    for (const index of indexes) {
      const page = waive(this.viewer.getPageView(index));
      if (!page?.div?.isConnected || !page.pdfPage) continue;
      const { div, viewport } = page;
      let corner = this.corners.get(div);
      if (!corner) {
        corner = this.win.document.createElement('div');
        corner.className = 'motero-page-corner';
        corner.dataset.pageIndex = String(index);
        const marker = flagIcon(this.win.document);
        marker.classList.add('motero-bookmark-marker');
        const toggle = this.state.flagButton(this.win.document, index);
        toggle.className = 'motero-page-toggle';
        corner.append(marker, toggle);
        div.append(corner);
        this.corners.set(div, corner);
      }
      const [top, right, bottom, left] = this.saved.get(div)?.trims || [0, 0, 0, 0];
      const { width, height, inset } = flagSize(viewport.scale, viewport.width - left - right, viewport.height - top - bottom);
      corner.style.visibility='';
      const marks = bookmarks.get(index) || [];
      const color = marks[0]?.color || '#000000';
      const disabled = !this.state.canEdit() || marks.some(a => a.readOnly || a.isExternal);
      const key = [top, right, inset, width, height, !!marks.length, color, disabled].join(' ');
      if (corner.dataset.state === key) continue;
      corner.dataset.state = key;
      Object.assign(corner.style, { top: `${top}px`, right: `${right + inset}px`, width: `${width}px`, height: `${height}px` });
      const [marker, button] = corner.children;
      marker.style.display = marks.length ? '' : 'none';
      marker.style.color = color;
      button.setAttribute('aria-pressed', String(!!marks.length));
      button.disabled = disabled;
    }
  }
  hideNativeBookmarkNotes(bookmarks) {
    if (!bookmarks.size && !this.noteHooks.size) return;
    const native = this.view._pages;
    const signature = [...bookmarks.keys()].sort((a, b) => a - b).join(',');
    if (!this.notePagesDirty && native === this.notePages && native?.length === this.notePagesLength
        && signature === this.noteSignature) return;
    this.notePagesDirty = false;
    this.notePages = native;
    this.notePagesLength = native?.length;
    this.noteSignature = signature;
    const current = new Set(Array.from(native || [], waive));
    for (const [page, { original, hook, own, restoreSelection }] of this.noteHooks) {
      if (current.has(page) && bookmarks.has(page.pageIndex)) continue;
      restoreSelection?.();
      if (waive(page._pushNote) === waive(hook)) {
        if (own) page._pushNote = original; else delete page._pushNote;
      }
      this.noteHooks.delete(page);
      if (current.has(page)) page.render();
    }
    for (const page of current) {
      if (bookmarks.has(page.pageIndex)) this.hookNote(page, true);
    }
  }
  primeBookmark(index) {
    for (const page of Array.from(this.view._pages || [], waive)) {
      if (page.pageIndex === index) this.hookNote(page, false);
    }
    this.notePagesDirty = true;
  }
  hookNote(page, redraw) {
    if (this.noteHooks.has(page) || typeof page._pushNote !== 'function') return;
    const original = page._pushNote;
    const own = Object.hasOwn(page, '_pushNote');
    const hook = drawingHook(this.win, (items, annotation) => {
      const mark = waive(annotation);
      if (this.closed || !isReaderBookmark(mark)) original.call(page, waive(items), mark);
    });
    page._pushNote = hook;
    let restoreSelection;
    const outlines = page._pushSelectedOutlines;
    if (typeof outlines==='function') {
      const draw = drawingHook(this.state.reader._iframeWindow,(items,annotations)=>{
        const list=waive(annotations).slice();
        for (let i=list.length-1;i>=0;i--) if (isReaderBookmark(list[i])) list.splice(i,1);
        outlines.call(page,waive(items),list);
      });
      page._pushSelectedOutlines=draw;
      restoreSelection=()=>{if (waive(page._pushSelectedOutlines)===waive(draw)) page._pushSelectedOutlines=outlines;};
    }
    this.noteHooks.set(page, { original, hook, own, restoreSelection });
    if (redraw) page.render();
  }
  fit() {
    if (!this.autoFit) return;
    const c = this.viewer.container;
    const samples = getReadingSamples(this.viewer.pagesCount).map(index => {
      const page = this.viewer.getPageView(index);
      // The reference never depends on which pages have finished rendering.
      const bounds = this.state.options.mode === 'manual' ? this.displayed(index, page)
        : rotateReadingBounds(this.preview[index % 2], this.viewer.pagesRotation || 0);
      return { index, width: page.viewport.width * (bounds[2] - bounds[0]) / this.viewer.currentScale,
        height: page.viewport.height * (bounds[3] - bounds[1]) / this.viewer.currentScale };
    });
    const size = spreadSize(samples);
    if(this.viewer.spreadMode && this.viewer.scrollMode!==2) size.width*=2;
    // Fitting can toggle a scrollbar, which itself fires ResizeObserver.
    // Keep the larger gutter until the *outer* reader size changes.
    const outer = [c.offsetWidth, c.offsetHeight].join(':');
    if (this.fitArea?.outer !== outer) this.fitArea = { outer, width: Infinity, height: Infinity };
    this.fitArea.width = Math.min(this.fitArea.width, c.clientWidth);
    this.fitArea.height = Math.min(this.fitArea.height, c.clientHeight);
    const { scale } = getReadingFit({
      mode: this.state.options.fit, reference: 'cropped-content', bounds: FULL,
      width: this.fitArea.width - 24, height: this.fitArea.height - 24, pageWidth: size.width, pageHeight: size.height
    });
    this.settingScale = true;
    try { if (Math.abs(scale - this.viewer.currentScale) > .002) this.viewer.currentScaleValue = scale; }
    finally { this.settingScale = false; }
    this.appliedScale = this.viewer.currentScaleValue;
  }
  restoreScale() {
    if (this.appliedScale !== undefined && this.viewer.currentScaleValue === this.appliedScale) {
      this.viewer.currentScaleValue = this.previousScale;
    }
    this.appliedScale = undefined;
  }
  destroy() {
    if (this.closed) return;
    this.closed = true; this.generation++; this.warmQueue = [];
    this.win.clearTimeout(this.timer);
    this.win.clearTimeout(this.warmTimer);
    this.activePaper?.removeAttribute('data-motero-current');
    this.removeCopy?.();
    this.restorePalette?.();
    this.restoreHitTest?.();
    this.analysis.destroy(); this.resize.disconnect();
    this.clearCrops();
    this.viewer.container.removeEventListener('scroll', this.scroll);
    this.viewer.container.removeEventListener('click',this.jump,true);
    for(const badge of this.labels?.values()||[])badge.remove();
    this.win.removeEventListener('unload', this.unload);
    for (const [name, fn] of this.busHandlers) this.app.eventBus.off(name, fn);
    for (const corner of this.corners.values()) corner.remove();
    this.corners.clear();
    for (const [page, { original, hook, own, restoreSelection }] of this.noteHooks) {
      restoreSelection?.();
      if (waive(page._pushNote) !== waive(hook)) continue; // Another extension now owns it.
      if (own) page._pushNote = original; else delete page._pushNote;
      if (!this.view._destroyed) page.render();
    }
    this.noteHooks.clear();
    this.viewer.viewer.removeAttribute('data-motero-prepared-pages');
    this.viewer.viewer.removeAttribute('data-motero-analysis-cache');
    this.viewer.viewer.removeAttribute('data-motero-analysis-worker');
    this.viewer.viewer.removeAttribute('data-motero-profile');
    this.viewer.viewer.removeAttribute('data-motero-cropping');
    this.viewer.viewer.removeAttribute('data-motero-generation');
    this.saved.clear(); this.restoreScale(); this.style.remove();
  }
}
