import { colors } from './colors.mjs';
import { displayName } from './tag-tree.mjs';
import { contentData, waive } from './bridge.mjs';
import { isReaderBookmark } from './core.mjs';
import { icon } from './icons.mjs';
import { element } from './ui.mjs';

const PIN_LIMIT = 8;
const usable = name => typeof name === 'string' && name.trim() && !/^(bookmark|lesezeichen)$/i.test(name.trim());

export function pinKey({ libraryID, key }) {
  return `extensions.moteroCompliments.pins.${libraryID}.${key}`;
}

export function quickTags(colored, pinned = []) {
  const colors = [...colored].filter(([name]) => usable(name)).sort((a,b) => a[1].position - b[1].position);
  const pins = [...new Set(pinned)].filter(name => usable(name) && !colored.has(name)).slice(0, PIN_LIMIT);
  return { colors, pins };
}

export function documentTags({ colors, pins }, annotations) {
  const skip = new Set([...pins, ...colors.map(([name]) => name)]);
  const frequency = new Map();
  for (const item of annotations) {
    for (const { name } of item.tags || []) {
      if (usable(name) && !skip.has(name)) frequency.set(name, (frequency.get(name) || 0) + 1);
    }
  }
  return [...pins, ...[...frequency.keys()].sort((a,b) => frequency.get(b) - frequency.get(a)
    || a.localeCompare(b))].slice(0, PIN_LIMIT);
}

export function syncSidebarPins(state, cleanup = false) {
  if (!cleanup && state.doc.getElementById('viewMoteroTags')) return;
  const buttons = state.doc.querySelectorAll('#selector .tags button.tag');
  if (!buttons.length) return;
  const pins = cleanup ? [] : getTags(state.reader._item).pins;
  for (const button of buttons) {
    const index = pins.indexOf(button.textContent);
    button.classList.toggle('motero-pinned', index >= 0);
    if (index >= 0) button.style.order = index - PIN_LIMIT;
    else if (button.style.order) button.style.removeProperty('order');
  }
}

export function getTags(item) {
  let pins;
  try { pins = JSON.parse(Zotero.Prefs.get(pinKey(item), true) || '[]'); }
  catch { pins = []; }
  return quickTags(Zotero.Tags.getColors(item.libraryID), Array.isArray(pins) ? pins : []);
}

function pinCommand(state, name) {
  const { reader: { _item: item }, t } = state;
  const { pins, colors } = getTags(item);
  if (!usable(name) || colors.some(([key]) => key === name)) return;
  const remove = pins.includes(name);
  const full = !remove && pins.length >= PIN_LIMIT;
  return {
    label: remove ? t('Lösen', 'Unpin') : full ? t('Alle 8 Plätze belegt', 'All 8 slots in use') : t('Anheften', 'Pin'),
    disabled: full, persistent: true,
    onCommand() {
      if (state.closed || full) return;
      let { pins: latest } = getTags(item);
      if (remove) latest = latest.filter(tag => tag !== name);
      else if (!latest.includes(name) && latest.length < PIN_LIMIT) latest.push(name);
      Zotero.Prefs.set(pinKey(item), JSON.stringify(latest), true);
      if (state.doc) syncSidebarPins(state);
      state.ui?.sidebar?.refresh();
    }
  };
}

export function appendPin(state, append, name = state.sidebarTag, area = state.tagArea) {
  const command = pinCommand(state, name);
  if (command) append(command);
  if (area && getTags(state.reader._item).pins.length) append({
    label: state.t('Alle Pins lösen', 'Clear all pins'),
    onCommand() {
      if (state.closed) return;
      Zotero.Prefs.clear(pinKey(state.reader._item), true);
      syncSidebarPins(state);
      state.ui?.sidebar?.refresh();
    }
  });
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
  const tags = getTags(reader._item);
  const colors = Zotero.Prefs.get('extensions.moteroCompliments.colorTags', true) === false ? [] : tags.colors;
  const pins = Zotero.Prefs.get('extensions.moteroCompliments.documentTags', true) === false
    ? [] : documentTags(tags, state.annotations());
  if (!colors.length && !pins.length) return null;
  const row = element(doc, 'div', undefined, { class: 'motero-quick-tags', 'data-tabstop': '1' });
  function tagButton(name, color) {
    const button = element(doc, 'button', color ? undefined : displayName(name), { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(current().every(item => has(item, name))) });
    if (color) {
      button.className = 'motero-color-tag';
      button.append(icon(doc, 'tag'));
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
    if (!color) button.addEventListener('contextmenu', event => {
      event.preventDefault();
      event.stopPropagation();
      const command = pinCommand(state, name);
      if (command) reader._openContextMenu({ x: event.clientX, y: event.clientY, itemGroups: [[command]] });
    });
    return button;
  }
  if (colors.length) {
    const strip = element(doc, 'div', undefined, { class: 'motero-color-tags' });
    for (const [name, { color }] of colors) strip.append(tagButton(name, color));
    row.append(strip);
  }
  for (let i = 0; i < pins.length; i += 4) {
    const strip = element(doc, 'div', undefined, { class: 'motero-pin-row' });
    for (const name of pins.slice(i, i + 4)) strip.append(tagButton(name));
    row.append(strip);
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
      menu.reposition?.();
    });
    actions.lastElementChild.before(more);
  }
  menu.classList.add('motero-compact');
  menu.append(actions);
}

function anchor(state, item) {
  const internal = state.internal;
  const primary = internal._lastViewPrimary !== false;
  const sdt = primary ? internal._primarySDTView : internal._secondarySDTView;
  const view = sdt || (primary ? internal._primaryView : internal._secondaryView);
  const frame = view?._iframe?.getBoundingClientRect();
  if (!frame) return null;
  try {
    let box;
    if (sdt) {
      const r = sdt.toDisplayedRange(item.position)?.getBoundingClientRect();
      if (r) box = [r.left, r.top, r.right, r.bottom];
    }
    else box = view.getClientRectForPopup(item.position);
    if (!box || box[3] < 0 || box[1] > frame.height) return null;
    return { x: frame.left + (box[0] + box[2]) / 2, top: frame.top + box[1], bottom: frame.top + box[3] };
  }
  catch { return null; }
}

function position(menu, target) {
  const win = menu.ownerDocument.defaultView;
  const tip = element(menu.ownerDocument, 'div', '', { class: 'motero-palette-pointer' });
  menu.style.visibility='hidden'; tip.hidden=true;
  menu.after(tip);
  menu.reposition = () => win.requestAnimationFrame(() => {
    if (!menu.isConnected) return;
    const rect = menu.getBoundingClientRect();
    const above = target && target.bottom + 9 + rect.height > win.innerHeight && target.top > win.innerHeight - target.bottom;
    const x = target ? target.x - rect.width / 2 : rect.left;
    const y = target ? (above ? target.top - rect.height - 9 : target.bottom + 9) : rect.top;
    const left = Math.max(2, Math.min(x, win.innerWidth - rect.width - 2));
    const top = Math.max(6, Math.min(y, win.innerHeight - rect.height - 6));
    // React sets inline click coordinates after the initial layout pass.
    menu.style.setProperty('--motero-left', left + 'px');
    menu.style.setProperty('--motero-top', top + 'px');
    menu.style.visibility=''; tip.hidden = !target;
    if (!target) return;
    tip.style.left = Math.max(left + 12, Math.min(target.x, left + rect.width - 12)) + 'px';
    tip.style.top = top + (above ? rect.height : 0) + 'px';
    tip.style.transform = 'translate(-50%,-50%) rotate(' + (above ? 225 : 45) + 'deg)';
  });
  menu.reposition();
}

export function syncPalette(state) {
  syncLeft(state);
  const pointer = state.doc.querySelector('.motero-palette-pointer');
  if (pointer && !pointer.previousElementSibling?.classList.contains('motero-palette')) pointer.remove();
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
  position(menu, anchor(state, items.find(item => item.id === state.paletteCurrent) || items[0]));
}

// Use Zotero's editor for both existing tags and new entries. Its normal
// popup focuses the plus button when there are already tags on the item.
function openAnnotationTags(state, id, tile, create) {
  const { reader } = state;
  const item = Zotero.Items.getByLibraryAndKey(reader._item.libraryID, id);
  if (!item || item.parentID !== reader._item.id || !reader._openTagsPopup) return;
  const {left, top} = tile.getBoundingClientRect();
  reader._openTagsPopup(item, left, top);
  if (!create) return;
  const panel = reader._popupset?.lastElementChild;
  if (!panel?.matches('.tags-popup')) return;
  const start = () => {
    const box = panel.querySelector('tags-box');
    if (!state.closed && box?.count && !box.querySelector('[isNew]')) box.newTag();
  };
  if (panel.state === 'open') start();
  else panel.addEventListener('popupshown', start, {once:true});
}

// Keep Zotero's editable comment and tag picker mounted, including rich text.
function syncLeft(state) {
  const {doc,internal,reader,t}=state;
  const popup=doc.querySelector('.annotation-popup .preview');
  if(!popup)return;
  const s=internal._state;
  const id=s.selectedAnnotationIDs?.[0];
  const current=()=>Array.from(state.annotations()).filter(a=>a.id===id);
  const a=current()[0];
  const enabled=a && s.selectedAnnotationIDs.length===1 && !a.readOnly && !a.isExternal &&
    state.canEdit() && !isReaderBookmark(a) && !(s.sidebarOpen && state.ui.sidebar.visible('annotations'));
  const key=enabled?JSON.stringify([id,a.type,a.color,Array.from(a.tags||[],t=>t.name)]):'';
  if((popup.getAttribute('data-mt-edit')||'')===key)return;
  const previous = popup.querySelector('.mt-tag-scroll');
  const scroll = previous?.dataset.annotation === id ? previous.scrollTop : 0;
  popup.querySelectorAll(':scope > [data-mt-extra]').forEach(n=>n.remove());
  popup.removeAttribute('data-mt-edit');
  if(!key)return;
  popup.setAttribute('data-mt-edit',key);
  const add=cls=>{
    const row=element(doc,'div',undefined,{class:cls,'data-mt-extra':''});
    popup.append(row); return row;
  };
  const button=(row,title,fn,glyph)=>{
    const b=element(doc,'button',undefined,{type:'button',title,'aria-label':title});
    if(glyph)b.append(icon(doc,glyph));
    b.addEventListener('pointerdown',e=>e.preventDefault());
    b.addEventListener('click',event=>{if(current().length && state.canEdit())fn(event);});
    row.append(b); return b;
  };
  const update=changes=>internal._annotationManager.updateAnnotations(contentData(reader._iframeWindow,changes));
  const strip=add('mt-swatches');
  for(const [color,names] of Object.entries(colors)){
    if(color==='#000000'&&!['text','ink'].includes(a.type))continue;
    const b=button(strip,t(...names),()=>update([{id,color}]));
    b.style.setProperty('--swatch',color); b.setAttribute('aria-pressed',String(color===a.color));
  }
  const quick = tagRow(state,current,update);
  const stack = add('mt-tag-stack motero-quick-tags');
  const colorsRow = quick?.querySelector('.motero-color-tags');
  if (colorsRow) stack.append(colorsRow);
  const list = element(doc,'div',undefined,{class:'mt-tag-scroll','data-annotation':id});
  stack.append(list);
  if (quick) list.append(...quick.children);
  // Each group of four has its own sizing context, just like document pins.
  let assigned;
  const nextRow = () => {
    if (!assigned || assigned.childElementCount === 4) {
      assigned = element(doc,'div',undefined,{class:'motero-pin-row mt-assigned-tags'});
      list.append(assigned);
    }
    return assigned;
  };
  for (const tag of a.tags || []) {
    const tile = button(nextRow(),tag.name,e=>openAnnotationTags(state,id,e.currentTarget,false));
    tile.textContent = displayName(tag.name);
    if (tag.color) tile.style.color = tag.color;
  }
  const addTag = button(nextRow(),t('Tag hinzufügen','Add Tag'),
    e=>openAnnotationTags(state,id,e.currentTarget,true),'plus');
  addTag.className = 'mt-add-tag';
  addTag.append(element(doc,'span','Tag'));
  list.scrollTop = scroll;
  const actions=add('motero-actions-row');
  const ids=contentData(reader._iframeWindow,[id]);
  const convert=type=>{
    const b=button(actions,internal._getString('reader-convert-to-'+type),()=>internal.convertAnnotations(ids,type),type);
    b.disabled=!['highlight','underline'].includes(a.type)||type===a.type;
  };
  convert('highlight');
  button(actions,internal._getString('general-delete'),()=>internal.deleteAnnotations(ids),'delete');
  button(actions,t('Weitere Aktionen','More actions'),event=>{
    const win=doc.defaultView;
    const rect=event.currentTarget.getBoundingClientRect();
    popup.querySelector('header .more')?.dispatchEvent(new win.MouseEvent('click',contentData(win,{
      bubbles:true,detail:1,clientX:rect.left,clientY:rect.bottom
    })));
  }).textContent='…';
  convert('underline');
}
