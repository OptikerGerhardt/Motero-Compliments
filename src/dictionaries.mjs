const prefix = 'extensions.moteroCompliments.dict.';
export const enabled = key => Zotero.Prefs.get(prefix + key, true) !== false;
const installed = new Map();
let uri;
const normalize = word => word.normalize('NFC').toLowerCase();

export function parseDictionary(text) {
  const words = new Set();
  for (const line of text.split(/\r?\n/)) {
    const word = line.trim().split(/[\/\s]/, 1)[0];
    if (/^\p{L}[\p{L}\p{M}]{3,63}$/u.test(word)) words.add(normalize(word));
  }
  return words;
}

function sources() {
  try {
    const files = JSON.parse(Zotero.Prefs.get(prefix + 'files', true) || '[]');
    return Array.isArray(files) ? files.filter(f => typeof f === 'string') : [];
  }
  catch { return []; }
}

export async function initializeWords(root) {
  uri = root;
  for (const path of sources()) {
    try { installed.set(path, parseDictionary(await IOUtils.readUTF8(path))); }
    catch (error) { Zotero.logError(error); }
  }
}

export function dictionaryLookup(documentWords) {
  const sets = [];
  if (enabled('document')) sets.push(documentWords);
  for (const id of ['de','en','fr']) {
    if (!uri || !enabled(id)) continue;
    if (!installed.has(id)) installed.set(id, parseDictionary(Zotero.File.getContentsFromURL(uri + 'dictionaries/' + id + '/index.dic')));
    sets.push(installed.get(id));
  }
  for (const file of sources()) if (installed.has(file)) sets.push(installed.get(file));
  return word => sets.some(set => set?.has(normalize(word)));
}

export function learnWords(words, text) {
  if (!words || words.size >= 100000) return;
  for (const m of text.matchAll(/(?<!\p{L})[\p{L}\p{M}]{4,64}(?!\p{L})/gu)) words.add(normalize(m[0]));
}

// Reuse Zotero's own extracted text when available. Never force a PDF
// reindex, transmit text, or persist the document vocabulary.
export async function learnCachedText(state) {
  if (!enabled('document')) return;
  const file = Zotero.FullText?.getItemCacheFile?.(state.reader._item);
  if (!file || !(await IOUtils.exists(file.path))) return;
  const text = await IOUtils.readUTF8(file.path);
  for (let i = 0; i < text.length && !state.closed && state.words.size < 100000;) {
    let end = text.indexOf(' ', i + 65536);
    if (end < 0) end = text.length;
    learnWords(state.words, text.slice(i, end));
    i = end + 1;
    await Zotero.Promise.delay(20);
  }
}

export function mountDictionaries(doc, t) {
  const box = doc.getElementById('motero-dictionaries');
  if (!box || box.childElementCount) return;
  function button(label, fn) {
    const node = doc.createXULElement('button');
    node.setAttribute('label', label);
    node.addEventListener('command', fn);
    box.append(node);
  }
  function save(paths) {
    Zotero.Prefs.set(prefix + 'files', JSON.stringify(paths), true);
    box.replaceChildren();
    mountDictionaries(doc, t);
  }
  button(t('Wörterbuch hinzufügen…', 'Add dictionary…'), async () => {
    try {
      const { FilePicker } = ChromeUtils.importESModule('chrome://zotero/content/modules/filePicker.mjs');
      const picker = new FilePicker();
      picker.init(doc.defaultView, t('Wortliste auswählen', 'Select word list'), picker.modeOpen);
      picker.appendFilter('UTF-8', '*.txt;*.dic');
      if (await picker.show() !== picker.returnOK) return;
      const path = picker.file;
      const words = parseDictionary(await IOUtils.readUTF8(path));
      if (!words.size) throw Error(t('Keine Wörter erkannt', 'No words found'));
      installed.set(path, words);
      save([...new Set([...sources(), path])]);
    }
    catch (error) { doc.defaultView.alert(error.message); }
  });
  for (const file of sources()) {
    button((installed.has(file) ? '' : '⚠ ') + file.split(/[\\/]/).pop() + t(' entfernen', ' – Remove'), () => {
      installed.delete(file);
      save(sources().filter(path => path !== file));
    });
    box.lastChild.setAttribute('tooltiptext', file);
  }
}
