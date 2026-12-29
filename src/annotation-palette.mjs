import { suggest } from './tag-completion.mjs';
import { colors } from './colors.mjs';
import { displayName } from './tag-tree.mjs';
import { contentData, waive, drawingHook, signal } from './bridge.mjs';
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

function tagRow(state, current, update, session = {}) {
  const { doc, reader } = state;
  const tags = getTags(reader._item);
  const colors = Zotero.Prefs.get('extensions.moteroCompliments.colorTags', true) === false ? [] : tags.colors;
  const pins = session.pins ??= Zotero.Prefs.get('extensions.moteroCompliments.documentTags', true) === false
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
  const {doc}=state;
  const draft=element(doc,'div',undefined,{class:'mt-draft'});
  const session={};
  const field=commentField(state,annotation.comment,value=>{annotation.comment=value;});
  const update=changes=>{
    annotation.tags=contentData(state.reader._iframeWindow,changes[0].tags);
    render();
  };
  function render() {
    const stack=tagStack(state,()=>[annotation],update,session);
    if (draft.firstChild) draft.firstChild.replaceWith(stack);
    else draft.append(stack,field);
  }
  render();
  draft.addEventListener('focusin',e=>e.stopPropagation());
  // Let Zotero own creation, undo and the selection's color controls. Keep the
  // same placement and pinned order when React switches to the saved preview.
  draft.mtSelection={annotation,session};
  append(draft);
}

function commentField(state,value,change) {
  const {doc,t}=state;
  const field=element(doc,'textarea',undefined,{class:'comment',rows:1,placeholder:t('Kommentar hinzufügen','Add Comment')});
  field.value=value || '';
  const fit=()=>{
    field.style.height='auto';
    field.style.height=Math.min(86,field.scrollHeight)+'px';
  };
  field.addEventListener('input',()=>{fit();change(field.value);});
  field.addEventListener('keydown',e=>e.stopPropagation());
  doc.defaultView.requestAnimationFrame(fit);
  return field;
}

function tagStack(state,current,update,session,scroll=0) {
  const {doc,t}=state;
  const a=current()[0];
  const button=(row,title,fn)=>{
    const b=element(doc,'button',undefined,{type:'button',title,'aria-label':title});
    b.addEventListener('pointerdown',e=>e.preventDefault());
    b.addEventListener('click',event=>{
      event.stopPropagation();
      if (!state.closed && current().length && state.canEdit())fn(event);
    });
    row.append(b);
    return b;
  };
  const quick = tagRow(state,current,update,session);
  const stack = element(doc,'div',undefined,{class:'mt-tag-stack motero-quick-tags'});
  const colorsRow = quick?.querySelector('.motero-color-tags');
  if (colorsRow) stack.append(colorsRow);
  const list = element(doc,'div',undefined,{class:'mt-tag-scroll','data-annotation':a.id || 'draft'});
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
  const shown = new Set([...stack.querySelectorAll('button')].map(b=>b.title));
  const extras=session.extras ||= new Set();
  for (const {name} of a.tags || []) if (!shown.has(name)) extras.add(name);
  for (const name of extras) {
    if (shown.has(name)) continue;
    const tag={name};
    const tile = button(nextRow(),tag.name,()=>update(tagChanges(current(),tag.name)));
    tile.textContent = displayName(tag.name);
    tile.setAttribute('aria-pressed',String(!!has(a,name)));
  }
  if (assigned?.childElementCount===3) assigned=null;
  const title=t('Tag hinzufügen','Add Tag');
  const box=element(doc,'div',undefined,{class:'mt-add-tag'});
  nextRow().append(box);
  const addTag=button(box,title,()=>{
    const input=element(doc,'input',undefined,{type:'text','aria-label':title,maxlength:255,placeholder:title});
    box.replaceChildren(input);
    input.focus();
    const completion=state.ui.sidebar.completions;
    const reset=()=>{
      hint.dispose();
      if (completion.inline===hint) completion.inline=null;
      box.replaceChildren(addTag);
    };
    const commit=value=>{
      const name=value.trim().normalize('NFC');
      if(!usable(name) || name.length>255)return;
      input.blur();
      if (current().length && !has(current()[0],name)) update(tagChanges(current(),name));
    };
    const used=new Set(Array.from(a.tags||[],tag=>tag.name));
    let source,available;
    const hint=completion.inline=suggest(input,()=>{
      const names=completion.names();
      if(source!==names) { source=names; available=names.filter(name=>!used.has(name)); }
      return available;
    },
      (name,save)=>{if(save)commit(name);else input.value=name;});
    completion.load();
    input.addEventListener('blur',reset,{once:true});
    input.addEventListener('keydown',e=>{
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key==='Escape') input.blur();
      if (e.key!=='Enter') return;
      e.preventDefault();
      commit(input.value);
    });
  });
  addTag.textContent=title;
  list.scrollTop = scroll;
  return stack;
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

  const place = () => {
    if (!menu.isConnected || !tip.isConnected) return;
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
  };
  menu.reposition = () => win.requestAnimationFrame(place);
  menu.place = place;
  if (menu.classList.contains('motero-palette')) menu.reposition();
  else place();
  return tip;
}

function clearDraft(state) {
  state.draft?.resize.disconnect();
  state.draft?.tip.remove();
  state.draft?.menu.removeAttribute('data-mt-draft');
  state.draft=null;
}

export function syncPalette(state) {
  const draft=state.doc.querySelector('.selection-popup .mt-draft');
  if (state.draft && state.draft.node!==draft) clearDraft(state);
  if (draft?.mtSelection && !state.draft) {
    const menu=draft.closest('.selection-popup');
    menu.setAttribute('data-mt-draft','');
    const target=anchor(state,draft.mtSelection.annotation);
    const tip=position(menu,target);
    tip.classList.add('mt-single-tip');
    const win=state.doc.defaultView;
    const resize=new win.ResizeObserver(signal(win,()=>menu.place()));
    resize.observe(menu);
    state.draft={node:draft,menu,tip,resize,target,...draft.mtSelection};
  }
  syncLeft(state);
  const completion=state.ui.sidebar.completions;
  if (completion.inline && !completion.inline.input.isConnected) {
    completion.inline.dispose();
    completion.inline=null;
  }
  const pointer = state.doc.querySelector('.motero-palette-pointer:not(.mt-single-tip)');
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

function editable(state,a) {
  return a && ['highlight','underline','note','image'].includes(a.type) &&
    !a.readOnly && !a.isExternal && !isReaderBookmark(a) && state.canEdit();
}

function wrap(owner,key,win,handler) {
  const original=owner[key];
  const hook=drawingHook(win,(...args)=>handler(original,...args.map(waive)));
  owner[key]=hook;
  return ()=>{if(waive(owner[key])===waive(hook)) owner[key]=original;};
}

export function watchPalette(state,view) {
  const win=state.reader._iframeWindow;
  const restore=wrap(view,'_onOpenAnnotationContextMenu',win,(original,params)=>{
    const id=params.ids?.[0];
    const a=state.annotations().find(item=>item.id===id);
    if (!params.view || params.ids.length!==1 || !editable(state,a)) return original.call(view,params);
    if (state.internal._state.selectedAnnotationIDs[0]!==id)
      state.internal.setSelectedAnnotations(contentData(win,[id]),true);
    view._openAnnotationPopup();
    syncLeft(state);
  });
  const popup=wrap(view,'_onSetAnnotationPopup',win,(original,value)=>{
    original.call(view,value);
    if (!state.closed) syncLeft(state);
  });
  return ()=>{restore();popup();};
}

export function watchCreated(state) {
  const win=state.reader._iframeWindow;
  const manager=state.internal._annotationManager;
  // The reader handles both shortcuts on window capture, before field listeners.
  const reader=state.internal, focus=reader._focusManager;
  const restoreDelete=wrap(reader,'deleteAnnotations',win,(original,ids,...rest)=>{
    if (state.doc.activeElement?.closest?.('.comment,.mt-add-tag') &&
        ids===waive(reader._state.selectedAnnotationIDs)) return 0;
    return original.call(reader,ids,...rest);
  });
  const restoreTab=focus?.tabToGroup && wrap(focus,'tabToGroup',win,(original,reverse,...args)=>{
    if (!reverse && state.doc.activeElement?.matches('.mt-add-tag input[aria-expanded=true]')) return;
    return original.call(focus,reverse,...args);
  });
  const restoreAdd=wrap(manager,'addAnnotation',win,(original,value)=>{
    const added=original.call(manager,value);
    if (!state.markingSentence && added && ['highlight','underline'].includes(added.type)) {
      const view=state.internal._lastView || state.internal._primaryView;
      const id=added.id;
      const draft=state.draft;
      if (draft && draft.annotation.sortIndex===added.sortIndex) {
        state.creating={id,pins:draft.session.pins,extras:draft.session.extras,target:draft.target};
      }
      Promise.resolve().then(()=>{
        if (state.closed || view?._destroyed || !view?._openAnnotationPopup ||
          !state.annotations().some(a=>a.id===id)) return;
        state.internal.setSelectedAnnotations(contentData(win,[id]),true);
        view._openAnnotationPopup();
      });
    }
    return added;
  });
  return ()=>{restoreAdd();restoreTab?.();restoreDelete();};
}

export function clearPalette(state) {
  if (state.closed) clearDraft(state);
  const session=state.editSession;
  if (!session) return;
  session.resize?.disconnect();
  session.tip?.remove();
  session.extra?.remove();
  session.popup?.removeAttribute('data-mt-edit');
  session.popup?.querySelectorAll('[data-mt-extra]').forEach(n=>n.remove());
  session.menu?.removeAttribute('data-mt-single');
  state.editSession=null;
}

// Zotero omits the native preview when its annotations list is open.
// In that case provide the same controls with a compact comment editor.
function syncLeft(state) {
  const {doc,internal,reader,t}=state;
  const s=internal._state;
  const id=s.selectedAnnotationIDs?.[0];
  if (!id) { clearPalette(state); return; }
  const current=()=>Array.from(state.annotations()).filter(a=>a.id===id);
  const a=current()[0];
  const request = [s.primaryViewAnnotationPopup,s.secondaryViewAnnotationPopup].find(p=>p?.annotation?.id===id);
  if (!request || s.selectedAnnotationIDs.length!==1 || !editable(state,a)) {
    clearPalette(state); return;
  }
  const fallback=s.sidebarOpen && s.sidebarView==='annotations';
  let session=state.editSession;
  const native=doc.querySelector('.annotation-popup:not(.mt-extra-popup) .preview');
  if (session && (session.id!==id || !!session.extra!==fallback || (!fallback && session.popup!==native))) {
    clearPalette(state); session=null;
  }
  if (!session) {
    if (!fallback && !native) return;
    const pending=state.creating?.id===id ? state.creating : null;
    state.creating=null;
    session=state.editSession={id,pins:pending?.pins,extras:pending?.extras};
    if (fallback) {
      session.extra=element(doc,'div',undefined,{class:'annotation-popup mt-extra-popup'});
      session.popup=element(doc,'div',undefined,{class:'preview'});
      const field=commentField(state,a.comment,comment=>{
        if (editable(state,current()[0])) internal._annotationManager.updateAnnotations(contentData(reader._iframeWindow,[{id,comment}]));
      });
      session.popup.append(field);
      session.extra.addEventListener('focusin',event=>event.stopPropagation());
      session.extra.append(session.popup);
      doc.body.append(session.extra);
    } else session.popup=native;
    const menu=session.menu=session.popup.closest('.annotation-popup');
    menu.setAttribute('data-mt-single','');
    session.tip=position(menu,pending?.target || anchor(state,a));
    session.tip.classList.add('mt-single-tip');
    session.resize=new doc.defaultView.ResizeObserver(signal(doc.defaultView,()=>menu.reposition()));
    session.resize.observe(menu);
  }
  const popup=session.popup;
  const field=session.extra?.querySelector('textarea');
  if (field && field!==doc.activeElement && field.value!==(a.comment || '')) field.value=a.comment || '';
  const key=JSON.stringify([id,a.type,a.color,Array.from(a.tags||[],t=>t.name)]);
  if(popup.getAttribute('data-mt-edit')===key)return;
  const scroll=popup.querySelector('.mt-tag-scroll')?.scrollTop || 0;
  popup.querySelectorAll(':scope > [data-mt-extra]').forEach(n=>n.remove());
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
  const update=changes=>{
    if (!changes.length || !editable(state,current()[0])) return;
    internal._annotationManager.updateAnnotations(contentData(reader._iframeWindow,changes));
    syncLeft(state);
  };
  const strip=add('mt-swatches');
  for(const [color,names] of Object.entries(colors)){
    if(color==='#000000'&&!['text','ink'].includes(a.type))continue;
    const b=button(strip,t(...names),()=>{
      for (const swatch of strip.children) swatch.setAttribute('aria-pressed',String(swatch===b));
      update([{id,color}]);
    });
    b.style.setProperty('--swatch',color); b.setAttribute('aria-pressed',String(color===a.color));
  }
  const stack=tagStack(state,current,update,session,scroll);
  stack.setAttribute('data-mt-extra','');
  popup.append(stack);
  const actions=add('motero-actions-row');
  const ids=contentData(reader._iframeWindow,[id]);
  const convert=type=>{
    const b=button(actions,internal._getString('reader-convert-to-'+type),()=>internal.convertAnnotations(ids,type),type);
    b.disabled=!['highlight','underline'].includes(a.type)||type===a.type;
  };
  convert('highlight');
  button(actions,internal._getString('general-delete'),()=>internal.deleteAnnotations(ids),'delete');
  const more=button(actions,t('Weitere Aktionen','More actions'),()=>{
    const open=note.hidden;
    note.hidden=!open;
    more.setAttribute('aria-expanded',String(open));
  });
  more.textContent='…';
  more.setAttribute('aria-expanded','false');
  const note=add('mt-note');
  note.hidden=true;
  const label=internal._getString('reader-add-to-note');
  const send=button(note,label,()=>internal._onAddToNote(contentData(reader._iframeWindow,current())));
  send.textContent=label;
  send.disabled=!s.enableAddToNote;
  convert('underline');
  session.menu.place();
}
