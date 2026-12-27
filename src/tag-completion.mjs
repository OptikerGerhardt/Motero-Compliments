import { completions } from './tag-tree.mjs';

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
  function refresh(event) {
    const end = input.value.length;
    if (previous !== input.value) {choice=0;previous=input.value;}
    const list = !event?.isComposing && input.selectionStart === end && input.selectionEnd === end
      ? completions(input.value,names()) : [];
    candidate = list[choice % list.length];
    const hint = candidate && (!candidate.direct || list.length>1) && doc.activeElement===input
      ? candidate.name+(list.length>1?'  '+(choice%list.length+1)+'/'+list.length+'  ↓':'') : '';
    if (path.textContent!==hint) path.textContent=hint;
    path.style.display=hint?'block':'none';
    if (!candidate?.suffix) {
      ghost.style.display = 'none';
      return;
    }
    const box = input.getBoundingClientRect(), host = parent.getBoundingClientRect();
    const left = input.clientLeft + parseFloat(css.paddingLeft);
    Object.assign(ghost.style, {
      font: css.font, letterSpacing: css.letterSpacing, color: css.color, display: 'flex',
      top: box.top - host.top - parent.clientTop + 'px', height: box.height + 'px',
      left: box.left - host.left - parent.clientLeft + left + 'px',
      width: Math.max(0, input.clientWidth - left - parseFloat(css.paddingRight)) + 'px'
    });
    prefix.style.marginLeft = -input.scrollLeft + 'px';
    if (prefix.textContent !== input.value) prefix.textContent = input.value;
    if (tail.textContent !== candidate.suffix) tail.textContent = candidate.suffix;
  }
  function accept(event) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key==='ArrowDown' && completions(input.value,names()).length>1) {
      choice++; refresh(); event.stopImmediatePropagation(); event.preventDefault(); return;
    }
    if (!(event.shiftKey ? event.key==='Enter' : ['Tab','ArrowRight'].includes(event.key))) return;
    refresh();
    if (!candidate) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const accepted=candidate.name;
    if (doc.activeElement !== input) input.focus();
    onAccept(accepted);
    refresh();
  }
  const hide=()=>{path.style.display='none';};
  input.addEventListener('blur',hide);
  const events = ['input','keyup','click','focus','scroll','compositionend'];
  for (const type of events) input.addEventListener(type, refresh);
  // Intercept Tab before editable-text commits the partially typed tag.
  parent.addEventListener('keydown', accept, true);
  refresh();
  return { refresh, dispose() {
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
    }
    catch (error) { Zotero.logError(error); }
    finally { this.loading = false; }
  }
  destroy() {
    this.blur();
    this.search?.dispose();
    this.popup?.removeEventListener('focusin', this.focus);
    this.popup?.removeEventListener('focusout', this.blur);
    this.popup?.removeEventListener('popuphidden', this.blur);
  }
}
