import { contentData, waive } from './bridge.mjs';
import { isReaderBookmark } from './core.mjs';
import { icon } from './icons.mjs';
import { element } from './ui.mjs';

export function quickTags(colored, annotations) {
  const available = new Map([...colored].sort((a, b) => a[1].position - b[1].position));
  const usage = new Map();
  for (const annotation of annotations) {
    for (const { name } of annotation.tags || []) {
      if (name && !available.has(name)) usage.set(name, (usage.get(name) || 0) + 1);
    }
  }
  for (const [name] of [...usage].sort((a, b) => b[1] - a[1])) available.set(name, {});
  return [...available].filter(([name]) => name.trim() && !/^(bookmark|lesezeichen)$/i.test(name.trim())).slice(0, 9);
}

const has = (annotation, name) => annotation.tags?.some(tag => tag.name === name);

export function tagChanges(items, name) {
  if (!items.length || items.some(item => item.readOnly || item.isExternal || isReaderBookmark(item))) return [];
  const remove = items.every(item => has(item, name));
  return items.filter(item => remove || !has(item, name)).map(item => {
    const tags = Array.from(item.tags || [], tag => ({ ...tag }));
    return { id: item.id, tags: remove ? tags.filter(tag => tag.name !== name) : [...tags, { name }] };
  });
}

function tagRow(state, current, update) {
  const { doc, reader } = state;
  const tags = quickTags(Zotero.Tags.getColors(reader._item.libraryID), state.annotations());
  if (!tags.length) return null;
  const row = element(doc, 'div', undefined, { class: 'motero-quick-tags', 'data-tabstop': '1' });
  for (const [name, { color }] of tags) {
    const button = element(doc, 'button', color ? '#' : name, { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(current().every(item => has(item, name))) });
    if (color) {
      button.className = 'motero-color-tag';
      button.style.setProperty('--tag-color', color);
    }
    button.addEventListener('pointerdown', event => event.preventDefault());
    button.addEventListener('click', event => {
      event.stopPropagation();
      if (state.closed || !state.canEdit()) return;
      const changes = tagChanges(current(), name);
      if (!changes.length) return;
      update(changes);
      button.setAttribute('aria-pressed', String(changes[0].tags.some(tag => tag.name === name)));
    });
    row.append(button);
  }
  return row;
}

// Zotero spreads this transient selection into the new annotation when
// the user clicks a color. Until then no library item has been created.
export function selectionTags(state, params, append) {
  const annotation = waive(params.annotation);
  if (!annotation || !state.canEdit()) return;
  const row = tagRow(state, () => [annotation], changes => {
    annotation.tags = contentData(state.reader._iframeWindow, changes[0].tags);
  });
  if (row) append(row);
}

function addActions(state, menu, groups, items) {
  const { doc, internal, t } = state;
  const buttons = groups.filter(group => !group.classList.contains('motero-palette-colors'))
    .flatMap(group => [...group.querySelectorAll('button.basic')]);
  const actions = element(doc, 'div', undefined, { class: 'motero-actions-row' });
  const commands = [
    ['highlight', 'reader-convert-to-highlight', t('Hervorheben', 'Highlight')],
    ['delete', 'general-delete', t('Löschen', 'Delete')],
    ['underline', 'reader-convert-to-underline', t('Unterstreichen', 'Underline')]
  ];
  for (const [type, key, title] of commands) {
    const label = internal._getString(key);
    const original = buttons.find(btn => btn.textContent === label);
    if (!original && type === 'delete') return;
    const button = element(doc, 'button', undefined, { type: 'button', title, 'aria-label': title });
    button.append(icon(doc, type));
    if (type !== 'delete') button.setAttribute('aria-pressed', String(items.every(item => item.type === type)));
    button.disabled = !original || original.disabled;
    if (original) {
      original.classList.add('motero-native-action');
      button.addEventListener('click', () => original.click());
    }
    actions.append(button);
  }
  if (buttons.some(button => !button.classList.contains('motero-native-action'))) {
    const more = element(doc, 'button', '…', { type: 'button', 'aria-expanded': 'false',
      title: t('Weitere Aktionen', 'More actions'), 'aria-label': t('Weitere Aktionen', 'More actions') });
    more.addEventListener('click', () => {
      more.setAttribute('aria-expanded', String(menu.classList.toggle('motero-expanded')));
      position(menu);
    });
    actions.append(more);
  }
  menu.classList.add('motero-compact');
  menu.append(actions);
}

function position(menu) {
  const win = menu.ownerDocument.defaultView;
  win.requestAnimationFrame(() => {
    if (!menu.isConnected) return;
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(0, Math.min(rect.left, win.innerWidth - rect.width)) + 'px';
    menu.style.top = Math.max(0, Math.min(rect.top, win.innerHeight - rect.height)) + 'px';
  });
}

export function syncPalette(state) {
  const ids = state.paletteIDs;
  if (!ids) return;
  const menu = state.doc.querySelector('.context-menu');
  if (!menu || menu.classList.contains('motero-palette')) return;
  const groups = [...menu.querySelectorAll(':scope > .group')];
  const colors = groups.find(group => group.querySelectorAll('.basic .icon').length >= 8);
  if (!colors) return;
  state.paletteIDs = null;
  const current = () => {
    const found = Array.from(state.annotations()).filter(item => ids.includes(item.id));
    return found.length === ids.length ? found : [];
  };
  const items = current();
  if (items.length !== ids.length || !items.length || items.some(isReaderBookmark)) return;
  // Retain Zotero's own color commands, sliders and any third-party actions.
  menu.classList.add('motero-palette');
  colors.classList.add('motero-palette-colors');
  for (const button of colors.querySelectorAll('button')) {
    button.title = button.textContent;
    button.setAttribute('aria-label', button.title);
  }
  if (state.canEdit() && items.every(item => !item.readOnly && !item.isExternal)) {
    const row = tagRow(state, current, changes => state.internal._annotationManager.updateAnnotations(
      contentData(state.reader._iframeWindow, changes)));
    if (row) colors.after(row);
  }
  if (typeof state.internal._getString === 'function') addActions(state, menu, groups, items);
  position(menu);
}
