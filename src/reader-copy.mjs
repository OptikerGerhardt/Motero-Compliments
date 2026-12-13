import { formatAnnotation, markdownLabel, outlineEntry, pageLink, readCopySettings } from './copy-format.mjs';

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
    if (!settings.enabled) return;
    try {
      const payload = data.getData('zotero/annotation');
      if (!payload) return;
      const annotations = JSON.parse(payload);
      if (!annotations.length || annotations.some(a => !a.id || a.attachmentItemID !== state.reader._item.id)) return;
      const book = sourceInfo(state.reader._item);
      const formatted = annotations.map(a => formatAnnotation(a, book, settings));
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
  const { doc, reader } = state;
  function onOutline(event) {
    if (event.type === 'pointerdown' && event.button !== 2) return;
    const row = event.target.closest?.('.outline-view .item[data-id]');
    if (!row || !reader._openContextMenu) return;
    const item = outlineEntry(state.internal._state.outline, Number(row.dataset.id));
    const index = item?.location?.position?.pageIndex;
    if (!item?.title?.trim() || item.title !== row.parentElement.getAttribute('aria-label')
      || !Number.isInteger(index) || index < 0 || index >= state.activeView()?.viewer.pagesCount) return;
    // The title's native pointerdown navigates even for a secondary click.
    event.stopPropagation();
    if (event.type === 'pointerdown') return;
    event.preventDefault();
    const link = '[' + markdownLabel(item.title) + '](' + pageLink(attachmentInfo(reader._item), index) + ')';
    reader._openContextMenu({
      x: event.clientX, y: event.clientY,
      itemGroups: [[{
        label: state.t('Überschrift als Markdown-Link kopieren', 'Copy heading as Markdown link'),
        disabled: false,
        onCommand: () => Zotero.Utilities.Internal.copyTextToClipboard(link)
      }]]
    });
  }
  doc.addEventListener('pointerdown', onOutline, true);
  doc.addEventListener('contextmenu', onOutline, true);
  return () => {
    doc.removeEventListener('pointerdown', onOutline, true);
    doc.removeEventListener('contextmenu', onOutline, true);
  };
}
