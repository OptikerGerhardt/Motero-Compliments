import { completions } from './tag-tree.mjs';

let nextID = 0;

// The overlay never puts a proposed suffix in the input or its undo history.
// A transparent prefix mirrors the actual caret, including horizontal scroll.
export function suggest(input, names, onAccept) {
  const parent = input.parentElement;
  const doc = input.ownerDocument;
  const css = doc.defaultView.getComputedStyle(input);
  const old = parent.style.position;
  const relative = doc.defaultView.getComputedStyle(parent).position === 'static';
  if (relative) parent.style.position = 'relative';
  const ghost = doc.createElementNS('http://www.w3.org/1999/xhtml', 'span');
  ghost.className = 'motero-completion';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = 'position:absolute;display:flex;align-items:center;overflow:hidden;white-space:pre;opacity:.46;pointer-events:none;user-select:none;z-index:1;';
  const prefix = doc.createElementNS(ghost.namespaceURI, 'span');
  prefix.style.visibility = 'hidden';
  const tail = doc.createElementNS(ghost.namespaceURI, 'span');
  ghost.append(prefix, tail);
  parent.append(ghost);
  let candidate, choice=0, previous;
  const path = doc.createElementNS(ghost.namespaceURI,'span');
  path.style.cssText='position:absolute;top:100%;left:0;min-width:100%;width:max-content;max-width:230px;overflow-wrap:anywhere;z-index:20;background:Canvas;color:CanvasText;border:1px solid GrayText;border-radius:4px;padding:4px;font:inherit;pointer-events:none';
  parent.append(path);
  // The list lives in the top layer so six-row tag scrolling cannot clip it
  // or push the comment field down. The native tag editor keeps its own list.
  const dropdown = parent.classList.contains('mt-add-tag');
  let cachedNames, cachedValue, cachedList, limit=40;
  let matches = [], selectedByKey = false, dismissed = false, rendered;
  if (dropdown) {
    path.className = 'mt-suggestions';
    path.style.cssText = '';
    path.setAttribute('role','listbox');
    path.id = 'mt-options-' + (++nextID);
    if (path.showPopover) path.setAttribute('popover','manual');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','both');
    input.setAttribute('aria-controls',path.id);
    path.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
    path.addEventListener('click', e => {
      e.stopPropagation();
      const option = e.target.closest('[role=option]');
      if (option) choose(option.textContent,true);
    });
  }
  function hide() {
    if (dropdown) {
      if (path.hidePopover && path.matches(':popover-open')) path.hidePopover();
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
    }
    path.style.display='none';
    ghost.style.display='none';
  }
  function choose(name,commit) {
    hide();
    dismissed = true;
    onAccept(name,commit);
    previous = input.value;
  }
  function showList() {
    if (!matches.length || dismissed || doc.activeElement!==input || !input.isConnected) return hide();
    const box=input.getBoundingClientRect(), win=doc.defaultView;
    const below=win.innerHeight-box.bottom-6, above=box.top-6;
    const up=below<130 && above>below;
    const width=Math.min(win.innerWidth-10, Math.max(box.width,220));
    Object.assign(path.style,{display:'block',width:width+'px',
      left:Math.max(4,Math.min(box.left,win.innerWidth-width-5))+'px',
      maxHeight: Math.min(196,Math.max(36,up?above:below))+'px',
      top:up?'auto':(box.bottom+3)+'px', bottom:up?(win.innerHeight-box.top+3)+'px':'auto'});
    if (choice>=limit) limit=choice+40;
    const visible=matches.slice(0,limit);
    const signature=JSON.stringify(visible.map(m=>m.name));
    if (rendered!==signature) {
      rendered=signature;
      const frag=doc.createDocumentFragment();
      for (const [i,m] of visible.entries()) {
        const option=doc.createElementNS(ghost.namespaceURI,'div');
        option.setAttribute('role','option');
        option.id=path.id+'-'+i;
        option.textContent=m.name;
        frag.append(option);
      }
      path.replaceChildren(frag);
      if(limit===40) path.scrollTop=0;
    }
    if (path.showPopover && !path.matches(':popover-open')) path.showPopover();
    input.setAttribute('aria-expanded','true');
    path.querySelector('[aria-selected=true]')?.removeAttribute('aria-selected');
    const active=path.children[choice];
    active.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',active.id);
    if (selectedByKey) active.scrollIntoView({block:'nearest'});
  }
  if(dropdown) path.addEventListener('scroll',()=>{
    if(limit<matches.length && path.scrollTop+path.clientHeight>=path.scrollHeight-10) {
      limit+=40; selectedByKey=false; showList();
    }
  });
  function refresh(event) {
    const end = input.value.length;
    if (previous !== input.value) {limit=40;choice=0;selectedByKey=dismissed=false;previous=input.value;}
    const value=input.value;
    const pool=value ? names() : null;
    if(pool!==cachedNames || value!==cachedValue) {
      const narrow=pool && pool===cachedNames && cachedValue && value.startsWith(cachedValue);
      cachedList=pool ? completions(value,narrow?cachedList.map(m=>m.name):pool) : [];
      cachedValue=value;cachedNames=pool;
    }
    const list = !event?.isComposing && input.selectionStart === end && input.selectionEnd === end
      ? cachedList : [];
    matches = list;
    if (choice >= list.length) choice=0;
    candidate = list[choice];
    if (dropdown) showList();
    else {
      const hint = candidate && (!candidate.direct || list.length>1) && doc.activeElement===input
        ? candidate.name+(list.length>1?'  '+(choice%list.length+1)+'/'+list.length+'  ↓':'') : '';
      if (path.textContent!==hint) path.textContent=hint;
      path.style.display=hint?'block':'none';
    }
    if (!candidate?.suffix || dismissed || doc.activeElement!==input) {
      ghost.style.display = 'none';
      return;
    }
    const box = input.getBoundingClientRect(), host = parent.getBoundingClientRect();
    const left = input.clientLeft + parseFloat(css.paddingLeft);
    Object.assign(ghost.style, {
      font: css.font, fontSize:css.fontSize,fontFamily:css.fontFamily,fontWeight:css.fontWeight, letterSpacing: css.letterSpacing, color: css.color, display: 'flex',
      top: box.top - host.top - parent.clientTop + 'px', height: box.height + 'px',
      left: box.left - host.left - parent.clientLeft + left + 'px',
      width: Math.max(0, input.clientWidth - left - parseFloat(css.paddingRight)) + 'px'
    });
    if(dropdown) {
      // Use the input metrics for both spans.
      ghost.style.textIndent='0';
      prefix.style.font=tail.style.font='inherit';
    }
    prefix.style.marginLeft = -input.scrollLeft + 'px';
    if (prefix.textContent !== input.value) prefix.textContent = input.value;
    if (tail.textContent !== candidate.suffix) tail.textContent = candidate.suffix;
  }
  function accept(event) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (input.value!==previous) refresh();
    if (dropdown && event.key==='Escape' && input.getAttribute('aria-expanded')==='true') {
      dismissed=true; hide(); event.stopImmediatePropagation(); event.preventDefault(); return;
    }
    if ((event.key==='ArrowDown' || event.key==='ArrowUp') && matches.length) {
      choice=(choice+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
      selectedByKey=true; dismissed=false;
      refresh(); event.stopImmediatePropagation(); event.preventDefault(); return;
    }
    if (dropdown && event.key==='Enter' && !event.shiftKey && selectedByKey && candidate && !dismissed) {
      event.preventDefault(); event.stopImmediatePropagation(); choose(candidate.name,true); return;
    }
    if (!(event.shiftKey ? event.key==='Enter' : ['Tab','ArrowRight'].includes(event.key))) return;
    refresh();
    if (!candidate || dismissed) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const accepted=candidate.name;
    if (doc.activeElement !== input) input.focus();
    if (dropdown) choose(accepted,false);
    else {onAccept(accepted);refresh();}
  }
  if (dropdown) {doc.defaultView.addEventListener('resize',refresh); parent.closest('.mt-tag-scroll')?.addEventListener('scroll',refresh);}
  input.addEventListener('blur',hide);
  const events = ['input','click','focus','scroll','compositionend'];
  for (const type of events) input.addEventListener(type, refresh);
  // Intercept Tab before editable-text commits the partially typed tag.
  parent.addEventListener('keydown', accept, true);
  refresh();
  return { refresh, input, dispose() {
    if (dropdown) {
      doc.defaultView.removeEventListener('resize',refresh);
      parent.closest('.mt-tag-scroll')?.removeEventListener('scroll',refresh);
    }
    for (const type of events) input.removeEventListener(type, refresh);
    parent.removeEventListener('keydown', accept, true);
    input.removeEventListener('blur',hide); path.remove(); ghost.remove();
    if (relative) parent.style.position = old;
  } };
}

export class TagCompletions {
  constructor(state) {
    this.state = state;
    this.popup = state.reader._popupset;
    this.library = [];
    state.doc.defaultView.setTimeout(()=>{if(!state.closed)this.load();},250);
    this.focus = event => {
      const field = event.target;
      if (!field.matches?.('.tags-popup editable-text input')) return;
      this.blur();
      this.native = suggest(field, () => this.names(), name => {
        field.value = name;
        field.dispatchEvent(new field.ownerDocument.defaultView.Event('input', { bubbles: true }));
      });
      this.load();
    };
    this.blur = event => {
      if (event?.type === 'popuphidden' && !event.target.matches?.('.tags-popup')) return;
      this.native?.dispose(); this.native = null;
    };
    this.popup?.addEventListener('focusin', this.focus);
    this.popup?.addEventListener('focusout', this.blur);
    this.popup?.addEventListener('popuphidden', this.blur);
  }
  names() {
    if (this.fromDocument !== this.local || this.fromLibrary !== this.library) {
      this.fromDocument = this.local;
      this.fromLibrary = this.library;
      this.candidates = [...new Set([...(this.local || []), ...this.library])];
    }
    return this.candidates;
  }
  async load() {
    if (this.loading || this.fresh) return;
    this.loading = true;
    try {
      const tags = await Zotero.Tags.getAll(this.state.reader._item.libraryID);
      if (this.state.closed) return;
      this.library = tags.map(t => t.tag).filter(Boolean);
      this.fresh = true;
      this.native?.refresh();
      this.search?.refresh();
      this.inline?.refresh();
    }
    catch (error) { Zotero.logError(error); }
    finally { this.loading = false; }
  }
  destroy() {
    this.blur();
    this.search?.dispose();
    this.inline?.dispose();
    this.popup?.removeEventListener('focusin', this.focus);
    this.popup?.removeEventListener('focusout', this.blur);
    this.popup?.removeEventListener('popuphidden', this.blur);
  }
}
