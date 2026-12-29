import { mountPace } from './pace.mjs';
import { mountDictionaries } from './dictionaries.mjs';
import { colors } from './colors.mjs';
import { copyPref, fields, outlineTemplate, formatAnnotation, readCopySettings, templateError } from './copy-format.mjs';

function openEditor(doc, t) {
  const settings = readCopySettings();
  function html(tag, text, style) {
    const node = doc.createElementNS('http://www.w3.org/1999/xhtml', tag);
    if (text) node.textContent = text;
    if (style) node.style.cssText = style;
    return node;
  }
  function button(label, action) {
    const node = html('button', label, 'font:inherit;padding:4px 10px');
    node.addEventListener('click', action);
    return node;
  }
  const dialog = html('dialog', '', 'width:min(480px,85vw);padding:20px;border:1px solid GrayText;'
    + 'border-radius:8px;color:CanvasText;background:Canvas;font:inherit;overflow:auto;max-height:85vh');
  dialog.id = 'motero-copy-dialog';
  const heading = t('Anmerkungen kopieren', 'Copy annotations');
  dialog.setAttribute('aria-label', heading);
  dialog.append(html('h2', heading, 'margin:0 0 14px;font-size:1.2em'));
  const enabled = html('input');
  enabled.type = 'checkbox';
  enabled.checked = settings.enabled;
  const label = html('label');
  label.append(enabled, t(' Eigene Vorlagen für Strg+C / ⌘C im PDF-Reader verwenden',
    ' Use custom templates for Ctrl+C / ⌘C in the PDF reader'));
  dialog.append(label);

  const choices = html('div', '', 'display:flex;gap:14px;margin:16px 0');
  function select(name, options) {
    const label = html('label', name, 'flex:1');
    const control = html('select', '', 'display:block;width:100%;margin:4px 0 0;font:inherit');
    for (const [value, text] of Object.entries(options)) {
      const option = html('option', text);
      option.value = value;
      control.append(option);
    }
    label.append(control);
    choices.append(label);
    return control;
  }
  const colorOptions = { default: t('Standard', 'Default') };
  for (const [value, names] of Object.entries(colors)) colorOptions[value] = t(...names);
  colorOptions.outline = t('Gliederung', 'PDF outline');
  const color = select(t('Kopierregel für', 'Copy rule for'), colorOptions);
  const own = t('Eigene Regel', 'Custom rule');
  const inherit = t('Standard verwenden', 'Use default');
  const quote = select(t('Anführungszeichen für {{quote}}', 'Quotation marks for {{quote}}'), {
    de: '„…“', en: '“…”', fr: '«…»', guillemets: '»…«', straight: '"…"', none: t('Keine', 'None')
  });
  const inheritQuote = html('option', inherit);
  inheritQuote.value = '';
  quote.prepend(inheritQuote);
  dialog.append(choices);
  const template = html('textarea', '', 'display:block;width:100%;box-sizing:border-box;font:inherit;'
    + 'font-family:monospace;padding:8px;resize:vertical;margin:5px 0');
  template.rows = 3;
  template.maxLength = 4000;
  const templateLabel = html('label', t('Vorlage', 'Template'));
  templateLabel.append(template);
  dialog.append(templateLabel);
  const hint = html('div', '', 'flex:1');
  const reset = button(inherit, () => {
    template.value = '';
    quote.value = '';
    update();
  });
  const rule = html('div', '', 'display:flex;align-items:center;gap:8px;margin-bottom:10px');
  rule.append(hint, reset);
  dialog.append(rule);
  const insert = html('div', '', 'display:flex;flex-wrap:wrap;gap:4px');
  for (const key of fields) {
    const token = '{{' + key + '}}';
    const add = button(token, () => {
      template.setRangeText(token, template.selectionStart, template.selectionEnd, 'end');
      template.focus();
      update();
    });
    add.style.cssText = 'font:inherit;padding:2px 6px;margin:0';
    insert.append(add);
  }
  const preview = html('div', '', 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:7em;overflow:auto;'
    + 'padding:10px;border:1px solid GrayText;border-radius:4px;margin:5px 0 16px');
  preview.setAttribute('aria-live', 'polite');
  dialog.append(insert, html('strong', t('Vorschau', 'Preview'), 'display:block;margin-top:16px'), preview);
  const actions = html('div', '', 'display:flex;justify-content:end;gap:6px');
  const save = button(t('Speichern', 'Save'), () => {
    settings.enabled = enabled.checked;
    Zotero.Prefs.set(copyPref, JSON.stringify(settings), true);
    dialog.close();
  });
  actions.append(button(t('Abbrechen', 'Cancel'), () => dialog.close()), save);
  dialog.append(actions);
  function update() {
    const key = color.value;
    if (key === 'default') settings.quotes = quote.value;
    else if (quote.value) settings.colorQuotes[key] = quote.value;
    else delete settings.colorQuotes[key];
    settings.templates[color.value] = template.value.trim() ? template.value : '';
    for (const option of color.options) {
      const value = option.value;
      if (value === 'default') continue;
      const custom = settings.templates[value] || settings.colorQuotes[value];
      option.textContent = colorOptions[value] + ' · ' + (custom ? own : colorOptions.default);
    }
    reset.hidden = key === 'default' || !(settings.templates[key] || settings.colorQuotes[key]);
    const invalid = templateError(template.value) || (color.value === 'default' && !template.value.trim());
    template.setAttribute('aria-invalid', String(invalid));
    save.disabled = color.disabled = invalid;
    preview.textContent = invalid ? t('Vorlage und Platzhalter prüfen.', 'Check the template and its placeholders.')
      : formatAnnotation({
        type: key === 'outline' ? 'outline' : 'highlight', id: 'MARK1234', color: color.value, position: { pageIndex: 6 }, pageLabel: '5',
        text: t('Die Kunst des Lesens', 'The art of reading'), comment: t('Mein Kommentar', 'My comment')
      }, {
        author: 'Müller', title: 'Lesen', citationKey: 'mueller2024', year: '2024',
        library: 'library', itemKey: 'BOOK1234', attachmentKey: 'FILE1234'
      }, settings);
  }
  function showColor() {
    const base = color.value === 'default';
    inheritQuote.hidden = base;
    quote.value = base ? settings.quotes : settings.colorQuotes[color.value] || '';
    template.value = settings.templates[color.value] || '';
    const outline = color.value === 'outline';
    template.placeholder = base ? '' : outline ? outlineTemplate : settings.templates.default;
    for (const button of insert.children) {
      button.hidden = outline && ['{{comment}}', '{{annotationLink}}'].includes(button.textContent);
    }
    hint.textContent = outline
      ? t('Rechtsklick auf eine Überschrift. {{text}} ist der Titel, {{pageLink}} führt zur PDF-Seite.',
        'Right-click a heading. {{text}} is the heading and {{pageLink}} opens its PDF page.')
      : base
      ? t('Farbe wählen, Regel bearbeiten und zur nächsten Farbe wechseln. Speichern übernimmt alle Regeln.', 'Choose a color, edit its rule and switch colors. Save applies all rules.')
      : t('Leer lassen, um die Standardvorlage zu verwenden.', 'Leave blank to use the default template.');
    update();
  }
  color.addEventListener('change', showColor);
  quote.addEventListener('change', update);
  template.addEventListener('input', update);
  showColor();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  doc.documentElement.append(dialog);
  dialog.showModal();
}

export function registerCopySettings(t) {
  const windows = new Map();
  function attach(win) {
    const doc = win.document;
    if (doc.documentElement.getAttribute('windowtype') !== 'zotero:pref' || windows.has(win)) return;
    // Zotero loads the Cite pane only when selected or searched.
    const observer = new win.MutationObserver(mount);
    function mount() {
      mountDictionaries(doc, t);
      mountPace(doc,t);
      const section = doc.querySelector('#zotero-prefpane-cite #styles');
      if (!section || doc.getElementById('motero-copy-settings')) return;
      const row = doc.createXULElement('hbox');
      row.id = 'motero-copy-settings';
      const button = doc.createXULElement('button');
      button.setAttribute('label', t('Motero – Anmerkungen kopieren…', 'Motero – Copy annotations…'));
      button.addEventListener('command', () => openEditor(doc, t));
      row.append(button);
      section.append(row);
    }
    function cleanup() {
      observer.disconnect();
      doc.getElementById('mt-pace')?.remove();
      doc.getElementById('motero-copy-dialog')?.remove();
      doc.getElementById('motero-copy-settings')?.remove();
      win.removeEventListener('unload', cleanup);
      windows.delete(win);
    }
    windows.set(win, cleanup);
    win.addEventListener('unload', cleanup);
    observer.observe(doc.documentElement, { subtree: true, childList: true });
    mount();
  }
  const loaded = doc => {
    if (doc.documentURI === 'chrome://zotero/content/preferences/preferences.xhtml') attach(doc.defaultView);
  };
  Services.obs.addObserver(loaded, 'chrome-document-loaded');
  for (const win of Services.wm.getEnumerator('zotero:pref')) attach(win);
  return () => {
    Services.obs.removeObserver(loaded, 'chrome-document-loaded');
    for (const cleanup of windows.values()) cleanup();
  };
}
