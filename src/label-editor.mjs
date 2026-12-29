import { element } from './ui.mjs';
import { applyRange, inferLabels } from './page-labels.mjs';
import { writeOutlineInPlace, refreshAttachmentOutline } from './outline-file.mjs';
import { waive, signal } from './bridge.mjs';

export async function editLabels(state, view, source, parent) {
  const { doc, t } = state,
    pdf = waive(view.app.pdfDocument);
  const native = await pdf.getPageLabels();
  if (state.closed || (parent && !parent.open) || doc.querySelector('.mt-folios')) return;
  const labels = Array.from(
    { length: pdf.numPages },
    (_, i) => native?.[i] ?? view.view._pageLabels?.[i] ?? String(i + 1)
  );
  const readerLabels = view.view._pageLabels;
  const original = labels.slice(),
    manual = new Set(),
    guessed = new Set();
  const dialog = element(doc, 'dialog', undefined, { class: 'mt-folios', 'aria-label': t('Seitenzahlen','Page labels') });
  const el = (host, tag, text, attrs) => {
    const node = element(doc, tag, text, attrs);
    host.append(node);
    return node;
  };
  el(dialog, 'h2', t('Seitenzahlen', 'Page labels'));
  el(
    dialog,
    'p',
    native
      ? t('Quelle · PDF', 'Source · PDF')
      : t('Quelle · Zotero / PDF-Reihenfolge', 'Source · Zotero / PDF order')
  );
  const box = el(dialog, 'fieldset');
  const field = (title, value) =>
    el(el(box, 'label', title), 'input', undefined, { type: 'number', min: 1, max: pdf.numPages, value });
  const from = field(t('PDF-Seite', 'PDF page'), view.viewer.currentPageNumber);
  const to = field(t('bis', 'through'), pdf.numPages);
  const mode = el(box, 'select', undefined, { 'aria-label': t('Format', 'Format') });
  for (const [value, title] of [
    ['D', '1, 2, 3'],
    ['R', 'I, II, III'],
    ['r', 'i, ii, iii'],
    ['', t('Ohne', 'None')]
  ])
    el(mode, 'option', title, { value });
  const start = field(t('Ab', 'Start'), 1);
  start.max = 999999;
  const button = (host, title, fn) => {
    const b = el(host, 'button', title, { type: 'button' });
    b.addEventListener('click', fn);
    return b;
  };
  button(box, t('Anwenden', 'Apply'), () => {
    if (!applyRange(labels, +from.value, +to.value, mode.value, +start.value)) {
      status.textContent = t('Bereich prüfen', 'Check range');
      return;
    }
    for (let i = +from.value - 1; i < +to.value; i++) manual.add(i);
    render();
  });
  const status = el(dialog, 'p', '', { role: 'status' });
  const preview = el(dialog, 'div', undefined, { class: 'mt-folio-list' });
  const bottom = el(dialog, 'footer');
  let saving = false;
  const detect = button(bottom, t('Automatisch erkennen', 'Detect automatically'), async () => {
    box.disabled = save.disabled = detect.disabled = reset.disabled = true;
    try {
      const pages = [];
      for (let i = 0; i < labels.length; i++) {
        if (!dialog.open || state.closed) return;
        status.textContent = i + 1 + ' / ' + labels.length;
        const page = waive(await pdf.getPage(i + 1));
        const viewport = waive(page.getViewport(Components.utils.cloneInto({ scale: 1 }, view.win)));
        const data = waive(await page.getTextContent());
        const hits = [];
        for (const item of data.items) {
          if (!item.str || !item.transform) continue;
          const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
          const h = y / viewport.height;
          if (h > 0.15 && h < 0.85) continue;
          const text = item.str.trim().replace(/^[-–—]\s*|\s*[-–—]$/g, '');
          hits.push({ text, edge: Math.round(h * 20), column: Math.round((x / viewport.width) * 5) });
        }
        pages.push(hits);
      }
      for (const [i, text] of inferLabels(pages))
        if (text && !manual.has(i)) {
          labels[i] = text;
          guessed.add(i);
        }
      render();
      status.textContent =
        guessed.size + t(' erkannt · übrige Seiten prüfen', ' detected · check remaining pages');
    } catch (e) {
      status.textContent = String(e);
    } finally {
      box.disabled = detect.disabled = reset.disabled = false;
      save.disabled = labels.every((s, i) => s === original[i]);
    }
  });
  const reset = button(bottom, t('Zurücksetzen', 'Reset'), () => {
    manual.clear();
    guessed.clear();
    original.forEach((v, i) => (labels[i] = v));
    render();
  });
  const cancel = button(bottom, t('Schließen', 'Close'), () => dialog.close());
  cancel.setAttribute('data-close-labels','');
  const save = button(bottom, t('In PDF speichern', 'Save to PDF'), async () => {
    if (saving || !dialog.open) return;
    saving = true;
    box.disabled = save.disabled = cancel.disabled = detect.disabled = reset.disabled = true;
    try {
      await writeOutlineInPlace(state, source, [], labels.length, { pageLabels: labels });
      dialog.close();
      await refreshAttachmentOutline(state.reader._item.id);
    } catch (e) {
      if (!dialog.open) state.error(e);
      status.textContent = String(e);
      box.disabled = save.disabled = cancel.disabled = detect.disabled = reset.disabled = saving = false;
    }
  });
  function render() {
    const frag = doc.createDocumentFragment();
    const seen = new Set(),
      duplicates = new Set();
    for (const label of labels) {
      if (seen.has(label)) duplicates.add(label);
      seen.add(label);
    }
    labels.forEach((v, i) => {
      const row = el(frag, 'button', undefined, { type: 'button', 'data-page': i + 1 });
      if (i + 1 === view.viewer.currentPageNumber) row.setAttribute('aria-current','page');
      row.addEventListener('click', () => {
        preview.querySelector('[aria-current]')?.removeAttribute('aria-current');
        row.setAttribute('aria-current','page');
        view.viewer.currentPageNumber = i + 1;
      });
      el(row, 'span', 'PDF ' + (i + 1));
      el(row, 'strong', (v || '—') + (v && duplicates.has(v) ? ' *' : ''));
      const source = manual.has(i)
        ? t('Manuell', 'Manual')
        : guessed.has(i)
          ? t('Erkannt', 'Detected')
          : native
            ? 'PDF'
            : t('Prüfen', 'Check');
      const other = readerLabels?.[i];
      el(row, 'span', source + (other != null && other !== v ? ' · Zotero ' + (other || '—') : ''));
      if (v && duplicates.has(v)) row.title = t('Mehrfach vergeben', 'Repeated page label');
    });
    preview.replaceChildren(frag);
    save.disabled = labels.every((s, i) => s === original[i]);
    status.textContent = t(
      'Vorschau · Zuordnung vor dem Speichern prüfen',
      'Preview · check labels before saving'
    );
  }
  const followPage = signal(view.win, () => {
    if (state.closed || !dialog.open) return;
    const row = preview.children[view.viewer.currentPageNumber - 1];
    if (!row || row.hasAttribute('aria-current')) return;
    preview.querySelector('[aria-current]')?.removeAttribute('aria-current');
    row.setAttribute('aria-current','page');
    if (!preview.contains(doc.activeElement)) row.scrollIntoView({block:'nearest'});
  });
  dialog.addEventListener('cancel', (e) => {
    if (saving) e.preventDefault();
  });
  dialog.addEventListener(
    'close',
    () => {
      if (!view.closed) view.app.eventBus.off('pagechanging',followPage);
      state.dialogs.delete(dialog);
      dialog.remove();
    },
    { once: true }
  );
  const sidebar = state.ui.sidebar;
  parent?.close();
  if (!state.internal._state.sidebarOpen) state.internal.toggleSidebar(true);
  state.ui.sync();
  const host = doc.querySelector('#sidebarContent > .viewWrapper');
  if (!host) throw new Error(t('Miniaturansichten nicht verfügbar','Thumbnails unavailable'));
  if (!sidebar.visible('thumbnails')) sidebar.show('thumbnails',sidebar.lower.includes('thumbnails'));
  state.dialogs.add(dialog);
  host.append(dialog);
  render();
  view.app.eventBus.on('pagechanging',followPage);
  dialog.show();
  preview.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
