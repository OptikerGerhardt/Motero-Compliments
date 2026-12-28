import { editLabels } from './label-editor.mjs';
import { colors } from './colors.mjs';
import { contentData, waive } from './bridge.mjs';
import { element } from './ui.mjs';
import { HeadingScan } from './heading-scan.mjs';
import { MAX_OUTLINE_ENTRIES, outlineEntries, parseOutlineJSON, validOutlineEntry } from './outline.mjs';
import { canWriteOutline, refreshAttachmentOutline, snapshotOutlineSource, writeOutlineCopy, writeOutlineInPlace }
  from './outline-file.mjs';
import { getReadingTextLines } from './vendor/motero/reading-layout.mjs';

const MAX_OUTLINE_JSON_BYTES = 4 * 1024 * 1024;

async function saveCopy(state, entries) {
  const source = await state.reader._item.getFilePathAsync();
  if (!source) throw Error(state.t('PDF-Datei nicht gefunden', 'PDF file not found'));
  const { FilePicker } = ChromeUtils.importESModule('chrome://zotero/content/modules/filePicker.mjs');
  const picker = new FilePicker();
  picker.init(Zotero.getMainWindow(), state.t('PDF-Kopie speichern', 'Save PDF copy'), picker.modeSave);
  picker.appendFilter('PDF', '*.pdf');
  picker.defaultExtension = 'pdf';
  picker.defaultString = source.split(/[/\\]/).at(-1).replace(/\.pdf$/i, '') + '-outline.pdf';
  const selection = await picker.show();
  if (selection === picker.returnCancel) return false;
  if (selection !== picker.returnOK) throw Error(state.t('Wähle eine neue Datei', 'Choose a new file'));
  if (state.closed) return false;
  await writeOutlineCopy(state.rootURI, source, picker.file, entries);
  return true;
}

export function openOutlineEditor(state) {
  const view = state.activeView();
  if (!view || state.doc.querySelector('[data-motero-outline-editor]')) return;
  const { doc, t } = state;
  const pages = view.viewer.pagesCount;
  const entries = [];
  let source, saving = false, reading = false;
  const dialog = element(doc, 'dialog', undefined, { class: 'motero-crop-editor', 'data-motero-outline-editor': '' });
  dialog.append(element(doc, 'h2', t('PDF-Inhaltsverzeichnis', 'PDF outline')));
  const field = (parent, label, input) => {
    const row = element(doc, 'label', label);
    row.append(input);
    parent.append(row);
    return input;
  };
  const select = (parent, label, options) => {
    const select = field(parent, label, element(doc, 'select'));
    for (const [value, title] of options) select.append(element(doc, 'option', title, { value }));
    return select;
  };
  function button(parent, label, action) {
    const control = element(doc, 'button', label, { type: 'button' });
    control.addEventListener('click', action);
    parent.append(control);
    return control;
  }
  const input = (parent, label, attrs) => field(parent, label, element(doc, 'input', undefined, attrs));
  const group = label => {
    const box = element(doc, 'fieldset');
    box.append(element(doc, 'legend', label));
    dialog.append(box);
    return box;
  };
  const manual = group(t('Manueller Eintrag', 'Manual entry'));
  const labelsButton=button(manual,t('Seitenzahlen…','Page labels…'),()=>{
    if (!source || entries.length || reading || saving) {
      status.textContent=t('Zuerst Änderungen speichern und Schreibzugriff prüfen.', 'Save pending edits first and check write access.'); return;
    }
    editLabels(state,view,source,dialog).catch(e=>{status.textContent=String(e);});
  });
  const heading = input(manual, t('Titel', 'Title'), { type: 'text', maxlength: '240', name: 'outline-title' });
  const page = input(manual, t('PDF-Seite', 'PDF page'), { type: 'number', min: '1', max: String(pages), value: String(view.viewer.currentPageNumber) });
  const printed = input(manual,t('Buchseite','Book page'),{type:'text',size:'6',name:'book-page'});
  const bookLabel = () => view.view._pageLabels?.[Number(page.value)-1] ?? page.value;
  const syncPrinted = () => { printed.value = bookLabel(); printed.setCustomValidity(''); };
  syncPrinted();
  page.addEventListener('input',syncPrinted);
  printed.addEventListener('input',()=>{
    const label=printed.value.trim();
    const matches=[];
    for (let i=0;i<pages;i++) if ((view.view._pageLabels?.[i] ?? String(i+1)) === label) matches.push(i+1);
    page.value = matches.length===1 ? matches[0] : '';
    printed.setCustomValidity(matches.length===1 ? '' : matches.length
      ? t('PDF-Seite wählen: ', 'Choose PDF page: ')+matches.join(', ')
      : t('Unbekannte Buchseite','Unknown book page'));
  });
  const depth = input(manual, t('Ebene', 'Level'), { type: 'number', min: '1', max: '6', value: '1' });
  button(manual, t('Hinzufügen', 'Add entry'), () => {
    if (!printed.reportValidity()) return;
    const entry = { title: heading.value, pageIndex: Number(page.value) - 1, level: Number(depth.value) };
    if (!validOutlineEntry(entry, pages)) {
      status.textContent = t('Titel, Seite und Ebene prüfen.', 'Check the title, page and level.');
      return;
    }
    add([entry]);
    heading.value = '';
  });

  const rules = group(t('Aus Annotationen', 'From annotations'));
  const types = [['', t('Alle', 'Any')], ['highlight', t('Hervorhebung', 'Highlight')], ['underline', t('Unterstreichung', 'Underline')], ['note', t('Notiz', 'Note')], ['bookmark', t('Lesezeichen', 'Bookmark')], ['text', 'Text'], ['image', t('Bild', 'Image')], ['ink', t('Zeichnung', 'Drawing')]];
  const type = select(rules, t('Typ', 'Type'), types);
  const tag = input(rules, 'Tag', { type: 'text' });
  const palette = Object.entries(colors).map(([hex, names]) => [hex, t(...names)]);
  const extra = new Set(Array.from(state.annotations(), a => a.color?.toLowerCase()));
  for (const hex of extra) {
    if (/^#[0-9a-f]{6}$/.test(hex) && !colors[hex]) palette.push([hex, hex]);
  }
  const color = select(rules, t('Farbe', 'Color'), [['', t('Alle', 'Any')], ...palette]);
  color.name = 'outline-color';
  const titleField = select(rules, t('Titel aus', 'Title from'), [['comment', t('Kommentar', 'Comment')], ['text', t('Markierter Text', 'Highlighted text')], ['tag', t('Erster Tag', 'First tag')], ['page', t('Seitenlabel', 'Page label')]]);
  const prefix = input(rules, t('Titelpräfix', 'Title prefix'), { type: 'text', maxlength: '80' });
  const level = input(rules, t('Ebene', 'Level'), { type: 'number', min: '1', max: '6', value: '1' });
  button(rules, t('Treffer hinzufügen', 'Add matching annotations'), () => {
    const hex = color.value.trim();
    if ((hex && !/^#[\da-f]{6}$/i.test(hex)) || !level.checkValidity() || !level.value) {
      status.textContent = t('Farbe und Ebene prüfen.', 'Check color and level.');
      return;
    }
    const annotations = state.annotations();
    add(outlineEntries(annotations, { tag: tag.value, color: hex, title: titleField.value,
      prefix: prefix.value, type: type.value, level: Number(level.value) }, pages));
  });

  const sources = element(doc, 'div', undefined, { class: 'motero-outline-sources' });
  dialog.append(sources);
  const scan = button(sources, t('Überschriften im PDF suchen', 'Find headings in PDF'), () => readEntries(async () => {
    const headings = new HeadingScan();
    for (let index = 0; index < pages && dialog.open; index++) {
      status.textContent = t('Seite ', 'Page ') + (index + 1) + ' / ' + pages;
      const pdfPage = waive(await view.app.pdfDocument.getPage(index + 1));
      const viewport = waive(pdfPage.getViewport(contentData(view.win, { scale: 1 })));
      const text = await pdfPage.getTextContent();
      headings.add(getReadingTextLines(text, viewport, { preserveNumbering: true }), index, viewport);
      await Zotero.Promise.delay(0);
    }
    const existing = new Set(entries.map(entry => entry.pageIndex + ':' + entry.title));
    return headings.entries(MAX_OUTLINE_ENTRIES)
      .filter(entry => !existing.has(entry.pageIndex + ':' + entry.title));
  }));
  const jsonFile = element(doc, 'input', undefined, { type: 'file', accept: '.json,application/json', hidden: '' });
  const importOutline = button(sources, t('Gliederung aus JSON importieren…', 'Import outline from JSON…'), () => jsonFile.click());
  sources.append(jsonFile);
  jsonFile.addEventListener('change', () => {
    const file = jsonFile.files[0];
    jsonFile.value = '';
    if (!file) return;
    readEntries(async () => {
      if (file.size > MAX_OUTLINE_JSON_BYTES) throw Error(t('Wähle eine JSON-Datei bis 4 MB.', 'Choose a JSON file up to 4 MB.'));
      const text = await file.text();
      const result = parseOutlineJSON(text, pages, MAX_OUTLINE_ENTRIES - entries.length);
      if (result.entries) return result.entries;
      if (result.error === 'entry') throw Error(t(
        `Prüfe bei Eintrag ${result.row} Titel, PDF-Seite (1–${pages}) und Hierarchieebene.`,
        `Check the title, PDF page (1–${pages}) and outline level in entry ${result.row}.`));
      if (result.error === 'limit') throw Error(t(`Die Vorschau fasst höchstens ${MAX_OUTLINE_ENTRIES} Einträge.`,
        `The preview holds up to ${MAX_OUTLINE_ENTRIES} entries.`));
      throw Error(t('Wähle eine JSON-Liste mit Gliederungseinträgen.', 'Choose a JSON list of outline entries.'));
    });
  });
  const preview = element(doc, 'ol', undefined, { class: 'motero-outline-preview' });
  const status = element(doc, 'p', '', { role: 'status' });
  dialog.append(preview, status);
  const actions = element(doc, 'footer');
  dialog.append(actions);
  const save = button(actions, t('In dieser PDF speichern', 'Save to this PDF'), () => runSave(async data => {
    await writeOutlineInPlace(state, source, data, pages);
    refreshAttachmentOutline(state.reader._item.id).catch(error => {
      Zotero.logError(error);
      state.error(Error(t('Gliederung gespeichert. Öffne die PDF erneut, um sie anzuzeigen.',
        'Outline saved. Reopen the PDF to show it.')));
    });
    return true;
  }));
  const copy = button(actions, t('PDF-Kopie speichern…', 'Save PDF copy…'), () => runSave(data => saveCopy(state, data)));
  const close = button(actions, t('Schließen', 'Close'), () => dialog.close());

  async function readEntries(load) {
    if (saving || reading) return;
    reading = true;
    syncControls();
    try {
      const found = await load();
      if (dialog.open) add(found);
    }
    catch (error) { if (dialog.open) status.textContent = String(error.message || error); }
    finally { reading = false; syncControls(); }
  }

  async function runSave(action) {
    if (saving || reading || !entries.length) return;
    saving = true;
    syncControls();
    status.textContent = t('Gliederung wird gespeichert …', 'Saving outline…');
    try {
      if (await action(entries.map(entry => ({ ...entry })))) dialog.close();
      else status.textContent = '';
    }
    catch (error) {
      status.textContent = error.code === 'SIGNED_PDF'
        ? t('Die PDF ist digital signiert. Du kannst eine PDF-Kopie speichern.',
          'The PDF is digitally signed. You can save a PDF copy.')
        : String(error.message || error);
    }
    finally { saving = false; syncControls(); }
  }

  function syncControls() {
    labelsButton.disabled = saving || reading || !!entries.length || !source || !canWriteOutline(state);
    save.disabled = saving || reading || !entries.length || !source || !canWriteOutline(state);
    copy.disabled = saving || reading || !entries.length;
    scan.disabled = saving || reading;
    importOutline.disabled = saving || reading;
    close.disabled = saving;
    manual.disabled = saving;
    rules.disabled = saving;
    preview.inert = saving;
  }

  function render() {
    preview.replaceChildren();
    for (const [index, entry] of entries.entries()) {
      const item = element(doc, 'li');
      item.style.marginInlineStart = ((entry.level - 1) * 12) + 'px';
      const name = input(item, t('Titel', 'Title'), { type: 'text', value: entry.title, maxlength: '240' });
      name.addEventListener('input', () => { entry.title = name.value; });
      const level = select(item, t('Ebene', 'Level'), [1, 2, 3, 4, 5, 6].map(n => [String(n), String(n)]));
      level.value = String(entry.level);
      level.addEventListener('change', () => {
        entry.level = Number(level.value);
        item.style.marginInlineStart = ((entry.level - 1) * 12) + 'px';
      });
      button(item, t('Seite ', 'Page ') + (view.view._pageLabels?.[entry.pageIndex] || entry.pageIndex + 1), () => {
        view.viewer.scrollPageIntoView(contentData(view.win, { pageNumber: entry.pageIndex + 1,
          ...(entry.x == null && entry.y == null ? {} : { destArray: [null, { name: 'XYZ' }, entry.x, entry.y, null] }) }));
      });
      button(item, t('Entfernen', 'Remove'), () => { entries.splice(index, 1); render(); });
      preview.append(item);
    }
    syncControls();
  }
  function add(found) {
    const available = MAX_OUTLINE_ENTRIES - entries.length;
    entries.push(...found.slice(0, available));
    entries.sort((a, b) => a.pageIndex - b.pageIndex || (b.y ?? Infinity) - (a.y ?? Infinity));
    status.textContent = found.length ? entries.length + t(' Einträge', ' entries')
      : t('Keine passenden Einträge gefunden', 'No matching entries found');
    render();
  }

  dialog.addEventListener('close', () => { state.dialogs.delete(dialog); dialog.remove(); }, { once: true });
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  state.dialogs.add(dialog);
  doc.body.append(dialog);
  render();
  dialog.showModal();
  if (canWriteOutline(state)) snapshotOutlineSource(state).then(snapshot => {
    source = snapshot;
    syncControls();
  }, error => {
    save.title = String(error.message || error);
    if (dialog.open) status.textContent = save.title;
  });
  else save.title = t('Die PDF ist hier schreibgeschützt.', 'The PDF is read-only here.');
}

export async function editHeadings(state, rows, remove) {
  const { doc, t } = state;
  const pageCount = state.activeView().viewer.pagesCount;
  const source = await snapshotOutlineSource(state);
  if (state.closed) return;
  const selected = rows.filter(row => row.selected);
  const single = selected.length === 1;
  const dialog = element(doc, 'dialog', undefined, { class: 'motero-crop-editor motero-heading-editor' });
  const title = remove ? t('Aus der PDF-Gliederung löschen?', 'Delete from the PDF outline?') :
    t('PDF-Gliederung bearbeiten', 'Edit PDF outline');
  dialog.append(element(doc, 'h2', title));
  if (remove || !single) {
    dialog.append(element(doc, 'p', selected.slice(0, 3).map(row => row.title).join(' · ')
      + (selected.length > 3 ? ' … (' + selected.length + ')' : '')));
  }
  if (remove && selected.some(r => r.cascade)) dialog.append(element(doc, 'p',
    t('Eingeklappte Unterpunkte werden mitgelöscht.', 'Collapsed subheadings will also be deleted.')));
  else if (remove) dialog.append(element(doc, 'p', t('Nicht ausgewählte Unterpunkte bleiben erhalten.',
    'Unselected subheadings will be kept.')));
  const field = (text, attrs) => {
    const label = element(doc, 'label', text);
    const input = element(doc, 'input', undefined, attrs);
    label.append(input);
    dialog.append(label);
    return input;
  };
  const name = !remove && single && field(t('Titel', 'Title'), { type: 'text', value: selected[0].title, maxlength: '240' });
  const level = !remove && field(t('Ebene', 'Level'), { type: 'number', min: '1', max: '6', value: selected[0].level });
  const status = element(doc, 'div', '', { role: 'status' });
  const actions = element(doc, 'footer');
  const cancel = element(doc, 'button', t('Abbrechen', 'Cancel'));
  const save = element(doc, 'button', remove ? t('Löschen', 'Delete') : t('In PDF speichern', 'Save to PDF'));
  actions.append(cancel, save);
  dialog.append(status, actions);
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (save.disabled) event.preventDefault(); });
  save.addEventListener('click', async () => {
    if (save.disabled) return;
    if ((name && !name.value.trim()) || (level && (!level.value || !level.checkValidity()))) {
      status.textContent = t('Titel und Ebene prüfen.', 'Check the title and level.');
      return;
    }
    const edit = { rows, remove };
    if (name && name.value !== selected[0].title) edit.title = name.value;
    if (level && (!single || Number(level.value) !== selected[0].level)) edit.level = Number(level.value);
    if (edit.level > 1 + (rows[rows.indexOf(selected[0]) - 1]?.level || 0)) {
      status.textContent = t('Für diese Ebene fehlt eine übergeordnete Überschrift.',
        'There is no preceding parent heading for this level.');
      return;
    }
    cancel.disabled = save.disabled = true;
    try {
      await writeOutlineInPlace(state, source, [], pageCount, edit);
      dialog.close();
      await refreshAttachmentOutline(state.reader._item.id);
    }
    catch (error) {
      if (!dialog.open) state.error(error);
      else {
        status.textContent = String(error.message || error);
        cancel.disabled = save.disabled = false;
      }
    }
  });
  dialog.addEventListener('close', () => { state.dialogs.delete(dialog); dialog.remove(); }, { once: true });
  doc.body.append(dialog);
  state.dialogs.add(dialog);
  dialog.showModal();
}
