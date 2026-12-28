import { dictionaryLookup, enabled } from './dictionaries.mjs';
import { joinOCR } from './reading-text.mjs';
import { formatAnnotation, outlineRows, readCopySettings } from './copy-format.mjs';
import { canWriteOutline } from './outline-file.mjs';
import { editHeadings } from './outline-ui.mjs';

function attachmentInfo(attachment) {
  const library = Zotero.Libraries.get(attachment.libraryID);
  return {
    library: library.libraryType === 'group' ? 'groups/' + library.groupID : 'library',
    attachmentKey: attachment.key
  };
}

function sourceInfo(attachment) {
  const item = attachment.parentItem || attachment;
  const extra = item.getField('extra') || '';
  const key = Zotero.ItemFields.getID('citationKey') && item.getField('citationKey');
  const year = item.getField('year');
  return {
    ...attachmentInfo(attachment), itemKey: item.key,
    author: item.getField('firstCreator')?.replace(/[\u2068\u2069]/g, '') || '',
    title: item.getField('title'), year: year === '0000' ? '' : year,
    citationKey: key || extra.match(/^Citation Key:[ \t]*(.+)$/im)?.[1].trim() || ''
  };
}

export function listenForCopy(state, win) {
  // Zotero fills this MIME type in a window capture listener, then stops
  // propagation in the PDF frame. Run on the same window, after the reader.
  function copy(event) {
    const data = event.clipboardData;
    if (!event.isTrusted || !data || !event.defaultPrevented) return;
    const settings = readCopySettings();
    try {
      const known = enabled('copy') && dictionaryLookup(state.words);
      const clean = text => known && text ? joinOCR(text, known).replace(/\u2060/g, '') : text;
      if (known && !event.target?.closest?.('input, textarea, [contenteditable=true]')) {
        const plain = data.getData('text/plain');
        const repaired = clean(plain);
        if (repaired !== plain) data.setData('text/plain', repaired);
      }
      if (!settings.enabled) return;
      const payload = data.getData('zotero/annotation');
      if (!payload) return;
      const annotations = JSON.parse(payload);
      if (!annotations.length || annotations.some(a => !a.id || a.attachmentItemID !== state.reader._item.id)) return;
      const book = sourceInfo(state.reader._item);
      const formatted = annotations.map(a => formatAnnotation({ ...a, text: clean(a.text) }, book, settings));
      // Leave the entire selection to Quick Copy if any part is unsupported.
      if (formatted.some(value => !value)) return;
      data.setData('text/plain', formatted.join('\n\n'));
      data.clearData('text/html');
    }
    catch (error) { Zotero.logError(error); }
  }
  win.addEventListener('copy', copy, true);
  return () => win.removeEventListener('copy', copy, true);
}

export function listenForOutline(state) {
  const { doc, reader, t } = state;
  const selected = new Set();
  const selector = '.outline-view .item[data-id]';
  let anchor;
  function paint(visible) {
    for (const row of doc.querySelectorAll(selector)) {
      row.classList.toggle('motero-selected', selected.has(visible[Number(row.dataset.id)]));
    }
  }
  function clear() {
    anchor = null;
    if (!selected.size) return;
    selected.clear();
    for (const row of doc.querySelectorAll('.outline-view .motero-selected')) row.classList.remove('motero-selected');
  }
  function onOutline(event) {
    const row = event.target.closest?.(selector);
    if (!row || !reader._openContextMenu) {
      if (event.type === 'pointerdown') clear();
      return;
    }
    const visible = outlineRows(state.internal._state.outline);
    const item = visible[Number(row.dataset.id)];
    if (!item || item.title !== row.parentElement.getAttribute('aria-label')) return;
    if (event.button === 0 && event.type !== 'contextmenu') {
      const toggle = event.ctrlKey || event.metaKey;
      if (!toggle && !event.shiftKey) {
        clear();
        anchor = row;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.type === 'click') return;
      if (event.shiftKey && anchor?.isConnected) {
        // Event targets and query results may be different Gecko wrappers
        // for the same row. The reader's numeric IDs follow display order.
        const a = Number(anchor.dataset.id), b = Number(row.dataset.id);
        if (!toggle) selected.clear();
        for (const node of doc.querySelectorAll(selector)) {
          const id = Number(node.dataset.id);
          if (id >= Math.min(a, b) && id <= Math.max(a, b) && visible[id]) selected.add(visible[id]);
        }
      }
      else {
        if (selected.has(item)) selected.delete(item);
        else selected.add(item);
        anchor = row;
      }
      paint(visible);
      return;
    }
    if (event.type !== 'contextmenu' && event.button !== 2) return;
    event.stopPropagation();
    if (event.type !== 'contextmenu') return;
    event.preventDefault();
    if (!selected.has(item)) {
      selected.clear();
      selected.add(item);
      anchor = row;
      paint(visible);
    }
    const rows = [];
    function collect(nodes, level, hidden = false) {
      for (const node of nodes || []) {
        rows.push({ title: node.title, pageIndex: node.location?.position?.pageIndex, level, selected: selected.has(node), cascade: hidden });
        collect(node.items, level + 1, hidden || (selected.has(node) && !node.expanded));
      }
    }
    collect(state.internal._state.outline, 1);
    const count = rows.filter(node => node.selected).length;
    if (!count) return;
    const commands = [];
    const index = item.location?.position?.pageIndex;
    if (count === 1 && Number.isInteger(index) && index >= 0 && index < state.activeView()?.viewer.pagesCount) {
      const settings = readCopySettings();
      const link = formatAnnotation({ type: 'outline', text: item.title, position: { pageIndex: index },
        pageLabel: state.activeView().view._getPageLabel(index, true) }, sourceInfo(reader._item), settings);
      if (link) commands.push({
        label: settings.templates.outline ? t('Überschrift kopieren', 'Copy heading')
          : t('Überschrift als Markdown-Link kopieren', 'Copy heading as Markdown link'),
        disabled: false, onCommand: () => Zotero.Utilities.Internal.copyTextToClipboard(link)
      });
    }
    if (canWriteOutline(state)) {
      const deletion = rows.map(r => ({...r, selected: r.selected || r.cascade}));
      const open = remove => { clear(); editHeadings(state, remove ? deletion : rows, remove).catch(error => state.error(error)); };
      commands.push({ label: count === 1 ? t('Titel und Ebene bearbeiten…', 'Edit title and level…')
        : t('Ebene ändern', 'Change level') + ' (' + count + ')…', disabled: false, onCommand: () => open(false) },
      { label: t('Löschen', 'Delete') + ' (' + deletion.filter(r => r.selected).length + ')…', disabled: false, onCommand: () => open(true) });
    }
    if (commands.length) reader._openContextMenu({ x: event.clientX, y: event.clientY, itemGroups: [commands] });
  }
  const escape = event => { if (event.key === 'Escape') clear(); };
  const events = ['pointerdown', 'click', 'contextmenu'];
  for (const name of events) doc.addEventListener(name, onOutline, true);
  doc.addEventListener('keydown', escape, true);
  return () => {
    clear();
    for (const name of events) doc.removeEventListener(name, onOutline, true);
    doc.removeEventListener('keydown', escape, true);
  };
}
