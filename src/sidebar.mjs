import { element } from './ui.mjs';
import { TagPanel, tool } from './tag-panel.mjs';
import { TagCompletions } from './tag-completion.mjs';

const ids = {
  thumbnails: 'viewThumbnail', annotations: 'viewAnnotations', outline: 'viewOutline',
  bookmarks: 'viewMoteroBookmarks', tags: 'viewMoteroTags'
};
const native = name => ['thumbnails','annotations','outline'].includes(name);
const clamp = ratio => Math.max(.12, Math.min(.88, ratio));

export function placement(top, bottom, tab, below) {
  if (!below) return { top: tab, bottom: tab === bottom ? top : bottom };
  if (tab !== top) return { top, bottom: tab };
  return { top: bottom || (tab === 'annotations' ? 'tags' : 'annotations'), bottom: tab };
}

export class Sidebar {
  constructor(ui) {
    this.ui = ui;
    this.state = ui.state;
    const { doc, t, reader: { _item: item } } = this.state;
    this.doc = doc;
    this.pref = 'extensions.moteroCompliments.split.' + item.libraryID + '.' + item.key;
    this.completions = new TagCompletions(this.state);
    this.tags = new TagPanel(this.state, this.completions);
    this.top = this.state.internal._state.sidebarView || 'annotations';
    this.history=[];
    this.lower=[];
    this.ratio = .55;
    try {
      const layout = JSON.parse(Zotero.Prefs.get(this.pref, true) || 'null');
      if (layout && Object.hasOwn(ids, layout.top) && Object.hasOwn(ids, layout.bottom) && layout.top !== layout.bottom) {
        this.top = layout.top;
        this.bottom = layout.bottom;
        this.lower = [...new Set([...(Array.isArray(layout.lower)?layout.lower:[]),this.bottom])].filter(n=>Object.hasOwn(ids,n)&&n!==this.top);
        if (Number.isFinite(layout.ratio)) this.ratio = clamp(layout.ratio);
      }
    }
    catch { /* Invalid local preference. Use the native view. */ }
    this.tab = tool(doc, t('Tags','Tags'), 'tag', () => {});
    Object.entries({ id: ids.tags, role: 'tab', tabindex: -1, class: 'toolbar-button',
      'aria-controls': this.tags.panel.id }).forEach(([k,v]) => this.tab.setAttribute(k,v));
    this.divider = element(doc, 'div', undefined, { class: 'mt-divider', role: 'separator', tabindex: 0,
      'aria-orientation': 'horizontal', 'aria-label': t('Seitenleiste teilen','Resize sidebar panes'), 'aria-valuemin': 0, 'aria-valuemax': 100 });
    this.bar = element(doc, 'div', undefined, { class: 'mt-lower' });
    this.title = element(doc,'div',undefined,{class:'mt-switches',role:'tablist'});
    this.title.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      const i = this.lower.indexOf(this.key(event.target));
      if (i < 0) return;
      event.stopPropagation();
      event.preventDefault();
      const last = this.lower.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
        (i + (event.key === 'ArrowLeft' ? -1 : 1) + last + 1) % (last + 1);
      this.bottom = this.lower[next];
      this.apply();
      this.save();
      this.title.children[next].focus();
    });
    const max = tool(doc,t('Maximieren','Maximize'),'expand',()=>this.single(this.bottom));
    this.bar.append(this.title,max, tool(doc, t('Unteren Bereich schließen','Close lower pane'), 'close', () => this.single(this.top)));
    this.divider.addEventListener('keydown', e => {
      if (!['Home','End','ArrowUp','ArrowDown'].includes(e.key)) return;
      e.stopPropagation(); e.preventDefault();
      if (e.key === 'Home') this.single(this.bottom);
      else if (e.key === 'End') this.single(this.top);
      else { this.resize(this.ratio + (e.key === 'ArrowUp' ? -.05 : .05)); this.save(); }
    });
    this.divider.addEventListener('dblclick', () => { this.resize(.5); this.save(); });
    this.handlers = {
      contextmenu: e => {
        const name = this.key(e.target);
        if (!name) return;
        e.preventDefault(); e.stopPropagation();
        const commands = [];
        if (this.lower.includes(name)) commands.push({
          label: t('Nach oben verschieben','Move above'), onCommand: () => { if (!this.state.closed) this.show(name); }
        });
        else commands.push({
          label: t('Unten öffnen','Open below'), onCommand: () => { if (!this.state.closed) this.show(name,true); }
        });
        if (this.bottom) commands.push({
          label: t('Maximieren','Maximize'), onCommand: () => { if (!this.state.closed) this.single(name); }
        });
        this.state.reader._openContextMenu({ x:e.clientX, y:e.clientY, itemGroups:[commands] });
      },
      click: e => this.click(e), pointerdown: e => this.start(e), pointermove: e => this.move(e),
      pointerup: e => this.finish(e), pointercancel: () => this.cancel(),
      keydown: e => { if (this.drag && e.key === 'Escape') this.cancel(); }
    };
    for (const [type, fn] of Object.entries(this.handlers)) doc.addEventListener(type, fn, true);
  }
  key(target) {
    const button = target.closest?.('.sidebar-toolbar [role=tab]');
    if(target.closest?.('[data-mt-tab]'))return target.closest('[data-mt-tab]').getAttribute('data-mt-tab');
    return button && Object.keys(ids).find(name => ids[name] === button.id);
  }
  click(e) {
    if (this.blockClick && (this.key(e.target) || this.title.contains(e.target))) {
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    const name = this.key(e.target);
    if (!name) return;
    if(this.lower.includes(name)){
      e.preventDefault(); e.stopImmediatePropagation();
      this.bottom=name; this.apply();this.save();return;
    }
    const below = e.altKey || e.ctrlKey || e.metaKey;
    if (below) { e.preventDefault(); e.stopImmediatePropagation(); }
    this.show(name, below);
  }
  show(name, below = false) {
    if (below) {
      if(!this.lower.includes(name))this.lower.push(name);
      this.bottom=name;
      if(name===this.top) {
        this.top=[...this.history,'annotations','tags','outline','thumbnails','bookmarks'].find(n=>!this.lower.includes(n)&&this.allowed(n));
        if(!this.top) return this.single(name);
      }
    } else {
      this.lower=this.lower.filter(n=>n!==name);
      if(!this.lower.includes(this.bottom))this.bottom=this.history.find(n=>this.lower.includes(n)) || this.lower[0];
      this.top=name;
    }
    this.apply();
    this.save();
  }
  single(name) {
    this.top = name;
    this.lower=[]; this.bottom = null;
    this.apply();
    this.save();
  }
  save() {
    if (this.bottom) Zotero.Prefs.set(this.pref, JSON.stringify({
      top: this.top, bottom: this.bottom, lower:this.lower, ratio: this.ratio
    }), true);
    else if (Zotero.Prefs.get(this.pref, true)) Zotero.Prefs.clear(this.pref, true);
  }
  resize(ratio) {
    this.ratio = clamp(ratio);
    this.content.style.setProperty('--mt-ratio', this.ratio * 100 + '%');
    this.divider.setAttribute('aria-valuenow', Math.round(this.ratio * 100));
  }
  start(e) {
    if (e.button !== 0 || !this.content) return;
    const key = this.key(e.target);
    const lower = this.title.contains(e.target);
    const resize = this.divider.contains(e.target);
    if (!key && !lower && !resize) return;
    this.drag = { key: key || this.bottom, lower, resize, ratio: this.ratio,
      pointer: e.pointerId, y: e.clientY, target: e.target.closest('button') || this.divider };
    if (resize) e.preventDefault();
  }
  move(e) {
    const drag = this.drag;
    if (!drag || drag.pointer !== e.pointerId) return;
    if (!drag.active && Math.abs(e.clientY - drag.y) < 5) return;
    e.preventDefault();
    if (!drag.active) {
      drag.active = true;
      try { drag.target.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    }
    const r = this.content.getBoundingClientRect();
    drag.position = (e.clientY - r.top) / r.height;
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY <= r.bottom;
    if (drag.resize) this.resize(drag.position);
    drag.drop = drag.resize ? (drag.position < .07 ? 'up' : drag.position > .93 ? 'down' : '')
      : !inside ? '' : drag.position > (this.bottom ? this.ratio : .5) ? 'below' : (drag.lower || this.bottom) ? 'above' : '';
    this.content.setAttribute('data-mt-drop', drag.drop);
  }
  finish(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer) return;
    this.drag = null;
    if (!d.active) return;
    this.blockClick = true;
    this.doc.defaultView.setTimeout(() => { this.blockClick = false; }, 0);
    this.content.removeAttribute('data-mt-drop');
    if (d.drop === 'up' || d.drop === 'down') {
      this.ratio = d.ratio;
      this.single(d.drop === 'up' ? this.bottom : this.top);
    }
    else if (d.resize) this.save();
    else if (d.drop === 'below') this.show(d.key, true);
    else if (d.drop === 'above') this.show(d.key);
  }
  cancel() {
    if (this.drag?.resize) this.resize(this.drag.ratio);
    this.drag = null;
    this.content?.removeAttribute('data-mt-drop');
  }
  refresh() {
    this.tags.dirty = true;
    this.completions.fresh = false;
    if (this.visible('tags')) this.tags.refresh();
  }
  allowed(name) {return name!=='bookmarks'||this.state.bookmarksEnabled;}
  visible(name) { return this.top === name || this.bottom === name; }
  sync() {
    const content = this.doc.getElementById('sidebarContent');
    const bookmark = this.doc.getElementById(ids.bookmarks);
    if (!content || !bookmark) return;
    if (content !== this.content || !this.tab.isConnected) {
      this.content = content;
      bookmark.after(this.tab);
      content.append(this.tags.panel, this.divider, this.bar);
      this.tags.mount();
      this.apply();
    }
    if(this.enabled!==this.state.bookmarksEnabled) {
      this.enabled=this.state.bookmarksEnabled;
      if(!this.enabled) {
        this.lower=this.lower.filter(n=>this.allowed(n));
        if(!this.allowed(this.bottom))this.bottom=this.history.find(n=>this.lower.includes(n)) || this.lower[0];
        if(!this.allowed(this.top))this.top=Object.keys(ids).find(n=>this.allowed(n)&&!this.lower.includes(n));
        if(!this.top)this.single('annotations');
        else this.apply();
      }
    }
    const current = this.state.internal._state.sidebarView;
    if (current !== this.lastNative && native(current)) {
      this.lastNative = current;
      if (!this.visible(current)) this.show(current);
    }
    if (this.visible('tags')) this.tags.sync();
    this.highlight();
    this.syncOutline();
    const filtered = this.state.internal._state.filter?.tags?.length || 0;
    this.tab.classList.toggle('mt-filtered', !!filtered);
  }
  // PDF.js resolves outline destinations lazily only while its outline is
  // active. The React sidebar can still be showing annotations above it.
  syncOutline(dispose = false) {
    const { internal } = this.state;
    const view = internal._primaryView;
    if (!view?.setSidebarView || view._destroyed) return;
    if (!dispose && this.bottom === 'outline' && internal._state.sidebarView !== 'outline') {
      if (view._sidebarView !== 'outline' && view._documentData) view.setSidebarView('outline');
      this.overrideOutline = true;
    }
    else if (this.overrideOutline) {
      this.overrideOutline = false;
      if (view._documentData) view.setSidebarView(internal._state.sidebarView);
    }
  }
  highlight() {
    for (const [name,id] of Object.entries(ids)) {
      const tab = this.doc.getElementById(id);
      tab?.classList.toggle('mt-secondary', this.lower.includes(name)||!this.allowed(name));
      tab?.setAttribute('aria-selected', String(this.top === name));

    }
  }
  apply() {
    if (!this.content || this.state.closed) return;
    const { internal } = this.state;
    this.history = [...new Set([this.top,this.bottom,...this.history].filter(Boolean))];
    const target = native(this.top) ? this.top : native(this.bottom) ? this.bottom : 'thumbnails';
    if (target && internal._state.sidebarView !== target) internal.setSidebarView(target);
    this.lastNative = internal._state.sidebarView;
    this.ui.setActive(this.top === 'bookmarks');
    this.doc.body.classList.toggle('mt-tags-open', this.top === 'tags');
    this.tab.classList.toggle('active', this.top === 'tags');
    this.content.classList.toggle('mt-dual', !!this.bottom);
    const [thumbnails, annotations, outline] = this.content.querySelectorAll(':scope > .viewWrapper');
    const views = { thumbnails, annotations, outline,
      bookmarks: this.doc.getElementById('moteroBookmarksView'), tags: this.tags.panel };
    for (const [name, panel] of Object.entries(views)) {
      if (!panel) continue;
      if (this.bottom && this.visible(name)) panel.setAttribute('data-mt-pane', name === this.top ? 'top' : 'bottom');
      else panel.removeAttribute('data-mt-pane');
    }
    if (this.bottom) {
      this.resize(this.ratio);
      this.title.replaceChildren(...this.lower.map(name=>{
        const source=this.doc.getElementById(ids[name]);
        const tab=tool(this.doc,source.title || source.getAttribute('aria-label') || name,null,()=>{});
        tab.setAttribute('role','tab');
        tab.setAttribute('data-mt-tab',name);
        tab.setAttribute('aria-selected',String(name===this.bottom));
        const icon=source.querySelector('svg');
        if(icon)tab.append(icon.cloneNode(true));
        return tab;
      }));
      if (this.bottom === 'bookmarks') this.ui.renderBookmarks();
    }
    if (this.visible('tags')) this.tags.sync();
    this.highlight();
    this.syncOutline();
    for (const box of [this.tags.panel,this.bar]) {
      const shown = box === this.bar ? !!this.bottom : this.visible('tags');
      for (const item of box.querySelectorAll('button,input,.mt-tree')) item.toggleAttribute('data-tabstop', shown);
    }
  }
  destroy() {
    this.syncOutline(true);
    this.cancel();
    for (const [type, fn] of Object.entries(this.handlers)) this.doc.removeEventListener(type, fn, true);
    this.completions.destroy();
    this.doc.body.classList.remove('mt-tags-open');
    this.content?.classList.remove('mt-dual');
    this.content?.style.removeProperty('--mt-ratio');
    for (const panel of this.doc.querySelectorAll('[data-mt-pane]')) panel.removeAttribute('data-mt-pane');
    for (const button of this.doc.querySelectorAll('.mt-secondary')) button.classList.remove('mt-secondary');
    for (const node of [this.tab, this.tags.panel, this.divider, this.bar]) node.remove();
  }
}
