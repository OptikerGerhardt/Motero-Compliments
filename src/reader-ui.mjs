import { editLabels } from './label-editor.mjs';
import { snapshotOutlineSource } from './outline-file.mjs';
import { outlineRows } from './copy-format.mjs';
import { Sidebar } from './sidebar.mjs';
import { syncSidebarPins } from './annotation-palette.mjs';
import { SpeedReader } from './rsvp.mjs';
import { openOutlineEditor } from './outline-ui.mjs';
import { element, flagIcon, showEditor } from './ui.mjs';
import { isReaderBookmark } from './core.mjs';
import { READER_CSS } from './styles.mjs';
import { icon } from './icons.mjs';
import { removeLegacyBookmarkPrefix } from './vendor/motero/reader-bookmark.mjs';

export class ReaderUI {
  constructor(state) {
    this.speed = new SpeedReader(state);
    this.openLabels = async event => {
      if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (this.opening || state.doc.querySelector('.mt-folios')) return;
      this.opening = true;
      try {
        const view = state.activeView();
        if (view) await editLabels(state,view,await snapshotOutlineSource(state));
      } catch (error) { state.error(error); }
      finally { this.opening = false; }
    };
    this.chooseLabel = event => {
      if (event.target.id !== 'pageNumber' || event.key !== 'Enter' || event.isComposing) return;
      const view = state.activeView();
      const labels = view?.view._pageLabels;
      const label = event.target.value.trim();
      if (!labels || !label) return;
      const matches = [];
      labels.forEach((value,i) => { if (label === value) matches.push(i); });
      if (matches.length < 2) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // React's blur handler would otherwise navigate to the first match.
      const current = view.viewer.currentPageNumber;
      event.target.value = labels[current-1] || String(current);
      const dialog = element(state.doc,'dialog',undefined,{class:'motero-crop-editor'});
      const {t} = state;
      dialog.append(element(state.doc,'h2',t('Buchseite ','Book page ')+label));
      for (const index of matches) {
        const button = element(state.doc,'button','PDF '+(index+1)+' / '+labels.length,{type:'button'});
        button.addEventListener('click',()=>{
          dialog.close();
          state.reader.navigate({pageIndex:index}).catch(e=>state.error(e));
        });
        dialog.append(button);
      }
      const close = element(state.doc,'button',t('Abbrechen','Cancel'),{type:'button'});
      close.addEventListener('click',()=>dialog.close());
      dialog.append(close);
      dialog.addEventListener('close',()=>{state.dialogs.delete(dialog);dialog.remove();},{once:true});
      state.dialogs.add(dialog);
      state.doc.body.append(dialog);
      dialog.showModal();
    };
    state.doc.addEventListener('keydown',this.chooseLabel,true);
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
    this.state = state; this.doc = state.doc;
    this.style = element(this.doc, 'style', READER_CSS, { 'data-motero-style': '' });
    this.doc.head.append(this.style);
    this.sidebar = new Sidebar(this);
    // Zotero's selector event only supplies coordinates. Capture the target
    // before React builds the menu, including keyboard context-menu requests.
    this.captureTag = event => {
      state.tagArea = !!event.target.closest?.('#selector .tags');
      state.sidebarTag = event.target.closest?.('#selector .tags button.tag')?.textContent;
    };
    this.doc.addEventListener('contextmenu', this.captureTag, true);
    this.sync();
  }
  sync() {
    if (this.state.closed) return;
    this.speed.sync();
    syncSidebarPins(this.state);
    const outline = this.doc.getElementById('viewOutline');
    if (outline && !this.doc.getElementById('viewMoteroBookmarks')) this.attachSidebar(outline);
    if (this.search && !this.search.isConnected) this.doc.querySelector('.sidebar-toolbar .end')?.append(this.search);
    const end = this.doc.querySelector('.sidebar-toolbar .end');
    const native = end?.querySelector('.search-box:not(.motero-search):not(.expanded) .magnifier svg');
    if (native && this.search && native !== this.nativeSearch) {
      this.nativeSearch = native;
      this.search.querySelector('.magnifier').replaceChildren(native.cloneNode(true));
    }
    if (outline && end && !this.outlineTool?.isConnected) {
      const text = this.state.t('PDF-Inhaltsverzeichnis erstellen', 'Create PDF outline');
      this.outlineTool = element(this.doc, 'button', undefined, { type: 'button', class: 'toolbar-button motero-outline-tool',
        'aria-label': text, title: text, 'data-tabstop': '1' });
      this.outlineTool.append(icon(this.doc, 'plus'));
      this.outlineTool.addEventListener('click', () => openOutlineEditor(this.state));
      end.prepend(this.outlineTool);
    }
    this.sidebar.sync();
    const label = this.state.t('Seitenzahlen bearbeiten…','Edit page labels…');
    const counter = this.doc.getElementById('numPages');
    if (counter && counter !== this.counter) {
      this.counter = counter;
      counter.setAttribute('role','button');
      counter.tabIndex = 0;
      counter.title = label;
      counter.addEventListener('click',this.openLabels);
      counter.addEventListener('keydown',this.openLabels);
    }
    const host = this.sidebar.bottom === 'thumbnails' ? this.sidebar.bar : end;
    if (host && this.sidebar.visible('thumbnails')) {
      if (!this.gear) {
        this.gear = element(this.doc,'button',undefined,{class:'toolbar-button mt-gear',title:label,'aria-label':label,type:'button'});
        this.gear.append(icon(this.doc,'gear'));
        this.gear.addEventListener('click', this.openLabels);
      }
      if (this.gear.parentElement !== host) {
        if (host === end) host.prepend(this.gear);
        else this.sidebar.title.after(this.gear);
      }
    } else this.gear?.remove();
    const marks = new Map(this.state.bookmarksEnabled ? Array.from(this.state.annotations()).filter(isReaderBookmark).map(a=>[a.id,a.color]) : []);
    for (const row of this.doc.querySelectorAll('[data-sidebar-annotation-id]')) {
      const color = marks.get(row.dataset.sidebarAnnotationId);
      const slot = row.querySelector('header .icon');
      if (!slot) continue;
      let flag = slot.querySelector('.mt-flag');
      if (!color) { flag?.remove(); continue; }
      if (!flag) {
        flag = flagIcon(this.doc);
        flag.classList.add('mt-flag');
        slot.append(flag);
      }
      flag.style.color = color;
    }
    if (this.sidebar.visible('outline')) {
      const {outline, pageLabels} = this.state.internal._state;
      const rows = outlineRows(outline);
      for (const row of this.doc.querySelectorAll('.outline-view .item[data-id]')) {
        const item = rows[Number(row.dataset.id)];
        const index = item?.location?.position?.pageIndex;
        const label = Number.isInteger(index) && item.title === row.parentElement.getAttribute('aria-label')
          ? pageLabels?.[index] ?? String(index+1) : '';
        if (row.dataset.mtLabel !== label) row.dataset.mtLabel = label;
      }
    }
    const popup = this.doc.querySelector('.appearance-popup');
    if (popup && !popup.querySelector('[data-motero-crop-settings]')) {
      const reference = popup.querySelector('.group .option > label') || popup;
      this.font = this.doc.defaultView.getComputedStyle(reference).font;
      popup.append(this.cropControls()); this.syncControls();
    }
  }
  setActive(active) {
    this.active = active;
    this.doc.body.classList.toggle('motero-bookmarks-open', active);
    this.updateTabState();
    if (active) this.renderBookmarks();
  }
  updateTabState() {
    const tab = this.doc.getElementById('viewMoteroBookmarks');
    tab?.classList.toggle('active', !!this.active);
    tab?.setAttribute('aria-selected', String(!!this.active));
    const current = this.state.internal._state.sidebarView;
    for (const [id, view] of [['viewThumbnail', 'thumbnails'], ['viewAnnotations', 'annotations'], ['viewOutline', 'outline']]) {
      this.doc.getElementById(id)?.setAttribute('aria-selected', String(!this.active && current === view));
    }
    if (this.search) this.search.hidden = !this.active;
  }
  openBookmarks() {
    this.state.internal.toggleSidebar(true);
    this.sync(); this.sidebar.show('bookmarks');
  }
  openAppearance() {
    if (!this.doc.querySelector('.appearance-popup')) this.doc.getElementById('appearance')?.click();
    this.sync();
  }
  attachSidebar(outline) {
    const doc = this.doc, state = this.state, t = state.t;
    const tab = element(doc, 'button', undefined, { id: 'viewMoteroBookmarks', type: 'button',
      class: 'toolbar-button', role: 'tab', tabindex: '-1', 'data-tabstop': '1',
      'aria-controls': 'moteroBookmarksView', 'aria-selected': 'false',
      title: t('Lesezeichen', 'Bookmarks'), 'aria-label': t('Lesezeichen', 'Bookmarks') });
    tab.append(flagIcon(doc, true));
    outline.after(tab);
    const panel = element(doc, 'div', undefined, { id: 'moteroBookmarksView', role: 'tabpanel',
      'aria-labelledby': tab.id, 'data-motero-owned': '' });
    const search = element(doc, 'div', undefined, { class: 'search-box motero-search', 'data-motero-owned': '' });
    const magnifier = element(doc, 'button', undefined, { class: 'btn magnifier', type: 'button', title: t('Lesezeichen filtern', 'Filter bookmarks'), 'aria-label': t('Lesezeichen filtern', 'Filter bookmarks'), 'aria-expanded': 'false', 'data-tabstop': '1' });
    magnifier.append(icon(doc, 'search'));
    this.filter = element(doc, 'input', undefined, { type: 'text',
      'aria-label': t('Lesezeichen filtern', 'Filter bookmarks'),
      placeholder: t('Lesezeichen filtern', 'Filter bookmarks'), 'data-tabstop': '1' });
    this.filter.addEventListener('input', () => this.renderBookmarks());
    const expand = expanded => { search.classList.toggle('expanded', expanded); magnifier.setAttribute('aria-expanded', String(expanded)); };
    magnifier.addEventListener('click', () => { expand(true); this.filter.focus(); });
    this.filter.addEventListener('focus', () => expand(true));
    this.filter.addEventListener('blur', () => { if (!this.filter.value) expand(false); });
    this.filter.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation(); this.filter.value = ''; this.renderBookmarks(); expand(false); magnifier.focus();
    });
    search.append(magnifier, this.filter); this.search = search;
    doc.querySelector('.sidebar-toolbar .end').append(search);
    this.list = element(doc, 'div', undefined, { class: 'motero-bookmarks', 'aria-live': 'polite' });
    panel.append(this.list);
    doc.getElementById('sidebarContent').append(panel);
    this.renderBookmarks(); this.updateTabState();
  }
  renderBookmarks() {
    if (!this.list?.isConnected) return;
    const state = this.state, doc = this.doc, t = state.t;
    const query = this.filter.value.toLocaleLowerCase();
    const bookmarks = state.annotations().filter(isReaderBookmark)
      .filter(a => `${a.pageLabel} ${a.comment}`.toLocaleLowerCase().includes(query))
      .sort((a, b) => (a.sortIndex || '').localeCompare(b.sortIndex || ''));
    this.list.replaceChildren();
    for (const mark of bookmarks) {
      const card = element(doc, 'div', undefined, { class: 'annotation', 'data-motero-bookmark-id': mark.id });
      const header = element(doc, 'div', undefined, { class: 'motero-card-header' });
      const flag = flagIcon(doc, true); flag.style.color = mark.color || 'currentColor';
      const go = element(doc, 'button', `${t('Seite', 'Page')} ${mark.pageLabel || mark.position.pageIndex + 1}`,
        { class: 'motero-go', type: 'button', 'data-tabstop': '1' });
      go.addEventListener('click', () => state.reader.navigate({ pageIndex: mark.position.pageIndex }));
      const title = t('Lesezeichen entfernen', 'Remove bookmark');
      const remove = element(doc, 'button', undefined,
        { type: 'button', 'data-tabstop': '1', title, 'aria-label':title });
      remove.append(icon(doc,'delete'));
      remove.disabled = !state.canEdit() || !!mark.readOnly || !!mark.isExternal;
      remove.addEventListener('click', () => state.removeBookmark(mark.id).catch(error => state.error(error)));
      header.append(flag, go, remove);
      const comment = removeLegacyBookmarkPrefix(mark.comment);
      card.append(header, element(doc, 'div', comment, { class: 'motero-comment' }));
      this.list.append(card);
    }
    if (!bookmarks.length) this.list.append(element(doc, 'p', t('Keine Lesezeichen.', 'No bookmarks.'), { class: 'motero-empty' }));
  }
  cropControls() {
    const doc = this.doc, state = this.state, t = state.t;
    const section = element(doc, 'section', undefined, { class: 'group motero-crop-settings', 'data-motero-crop-settings': '' });
    if (this.font) section.style.font = this.font;
    section.setAttribute('aria-label', t('PDF-Zuschnitt', 'PDF cropping'));
    const field = (name, title, values) => {
      const row = element(doc, 'div', undefined, { class: 'option' });
      const label = element(doc, 'label', title, { id: 'motero-label-' + name });
      const group = element(doc, 'div', undefined, { class: 'split-toggle', role: 'group', 'data-motero-choice': name, 'data-tabstop': '1', 'aria-labelledby': label.id });
      for (const [value, text, glyph] of values) {
        const button = element(doc, 'button', undefined, { type: 'button', 'data-value': String(value), title: text, 'aria-label': title + ': ' + text, 'aria-pressed': 'false' });
        button.append(icon(doc, glyph));
        button.addEventListener('click', () => state.change({ ...state.options, [name]: value })); group.append(button);
      }
      row.append(label, group); section.append(row);
    };
    field('mode', t('PDF-Zuschnitt', 'PDF cropping'), [['off', t('Original', 'Original'), 'off'],
      ['automatic', t('Automatisch', 'Automatic'), 'automatic'], ['manual', t('Manuell', 'Manual'), 'manual']]);
    field('fit', t('Anpassen', 'Fit'), [['width', t('Breite', 'Width'), 'width'],
      ['height', t('Höhe', 'Height'), 'height'], ['page', t('Ganze Seite', 'Whole page'), 'page']]);
    const marginRow = element(doc, 'div', undefined, { class: 'option' });
    const marginLabel = element(doc, 'label', t('Rand', 'Margin'), { for: 'motero-margin' });
    const margin = element(doc, 'input', undefined, { type: 'range', min: '0', max: '15', step: '.5',
      name: 'margin', id: 'motero-margin', 'aria-label': t('Rand (%)', 'Margin (%)'), 'data-tabstop': '1' });
    margin.value = String(state.options.margin * 100);
    const value = element(doc, 'span', `${margin.value}%`, { class: 'value' });
    margin.addEventListener('input', () => { value.textContent = margin.value + '%'; });
    margin.addEventListener('change', () => state.change({ ...state.options, margin: Number(margin.value) / 100 }));
    const slider = element(doc, 'div', undefined, { class: 'motero-margin-control' });
    slider.append(margin, value); marginRow.append(marginLabel, slider); section.append(marginRow);
    const choices = [[false, t('Ausschließen', 'Exclude'), 'exclude'], [true, t('Einschließen', 'Include'), 'include']];
    field('includeMarginalia', t('Randnotizen', 'Marginal notes'), choices);
    field('includeReferences', t('Randverweise', 'References'), choices);
    const actions = element(doc, 'div', undefined, { class: 'motero-actions' });
    const action = (title, fn) => {
      const button = element(doc, 'button', title, { type: 'button', class: 'motero-action', 'data-tabstop': '1' });
      button.addEventListener('click', fn); actions.append(button); return button;
    };
    action(t('Rahmen bearbeiten…', 'Edit frame…'), () => {
      this.doc.getElementById('appearance')?.click();
      showEditor(state).catch(error => state.error(error));
    });
    action(t('Zurücksetzen', 'Reset'), () => {
      state.change({ ...state.options, mode: 'off', crops: {} });
    });
    section.append(actions); return section;
  }
  syncControls() {
    for (const group of this.doc.querySelectorAll('[data-motero-choice]')) {
      const key = group.getAttribute('data-motero-choice');
      const value = String(this.state.options[key]);
      const autoOnly = key === 'includeReferences' || key === 'includeMarginalia';
      for (const button of group.querySelectorAll('button')) {
        if (autoOnly) {
          button.disabled = this.state.options.mode !== 'automatic';
          if (button.disabled) button.title = this.state.t('Nur bei automatischem Zuschnitt', 'Only for automatic cropping');
          else button.title = button.getAttribute('aria-label');
        }
        const active = button.getAttribute('data-value') === value;
        button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
      }
    }
  }
  destroy() {
    syncSidebarPins(this.state, true);
    this.state.reader._popupset?.removeEventListener('popupshowing', this.orderMenu);
    this.doc.removeEventListener('keydown',this.chooseLabel,true);
    for(const node of this.doc.querySelectorAll('[data-mt-label]')) node.removeAttribute('data-mt-label');
    this.speed.destroy();
    this.setActive(false);
    this.doc.removeEventListener('contextmenu', this.captureTag, true);
    this.sidebar.destroy();
    this.doc.getElementById('viewMoteroBookmarks')?.remove();
    this.doc.getElementById('moteroBookmarksView')?.remove();
    this.search?.remove();
    this.gear?.remove();
    if (this.counter) {
      this.counter.removeEventListener('click',this.openLabels);
      this.counter.removeEventListener('keydown',this.openLabels);
      for (const key of ['role','title','tabindex']) this.counter.removeAttribute(key);
    }
    this.doc.querySelectorAll('.mt-flag').forEach(node=>node.remove());
    this.outlineTool?.remove();
    for (const node of this.doc.querySelectorAll('[data-motero-crop-settings]')) node.remove();
    this.style.remove();
  }
}
