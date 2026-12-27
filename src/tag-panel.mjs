import { element } from './ui.mjs';
import { icon } from './icons.mjs';
import { contentData } from './bridge.mjs';
import { getTags, appendPin, tagChanges } from './annotation-palette.mjs';
import { buildTree, displayName, toggleFilter, visibleTags } from './tag-tree.mjs';
import { suggest } from './tag-completion.mjs';

const sortKey = 'extensions.moteroCompliments.tagsByFrequency';

export function tool(doc, title, glyph, click) {
  const button = element(doc, 'button', undefined, { type: 'button', title, 'aria-label': title, 'data-tabstop': 1 });
  if (glyph) button.append(icon(doc, glyph));
  button.addEventListener('click', click);
  return button;
}

export class TagPanel {
  constructor(state, completions) {
    this.state = state;
    this.completions = completions;
    this.collapsed = new Set();
    this.frequent = !!Zotero.Prefs.get(sortKey, true);
    const { doc, t } = state;
    this.panel = element(doc, 'section', undefined, {
      id: 'moteroTagsView', role: 'tabpanel', 'aria-labelledby': 'viewMoteroTags'
    });
    // Zotero clears the annotation selection on focus entering an unrelated
    // control. Keep the current targets while typing a tag for that selection.
    this.panel.addEventListener('focusin', e => e.stopPropagation());
    const bar = element(doc, 'div', undefined, { class: 'mt-tools' });
    const box = element(doc, 'div', undefined, { class: 'mt-field' });
    const hint = t('Tags suchen oder hinzufügen', 'Find or add tags');
    const input = this.input = element(doc, 'input', undefined, {
      type: 'text', 'data-tabstop': 1, placeholder: t('Tags suchen', 'Find tags'), 'aria-label': hint,
      autocomplete: 'off', spellcheck: 'false', maxlength: 255, title: hint
    });
    box.append(input);
    input.addEventListener('focus', () => completions.load());
    input.addEventListener('input', () => this.render());
    input.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { input.value = ''; this.render(); }
      else if (e.key === 'Enter') {
        if (e.ctrlKey || e.metaKey) this.add();
        else this.list.querySelector('.mt-name:not(:disabled)')?.click();
      }
      else if (e.key === 'ArrowDown') this.list.querySelector('.mt-name')?.focus();
      else return;
      e.preventDefault(); e.stopPropagation();
    });
    this.addButton = tool(doc, t('Tag zur ausgewählten Anmerkung hinzufügen', 'Add tag to selected annotations'), 'plus', () => this.add());
    this.sort = tool(doc, t('Nach Häufigkeit sortieren', 'Sort by frequency'), null, () => {
      this.frequent = !this.frequent;
      Zotero.Prefs.set(sortKey, this.frequent, true);
      this.refresh();
    });
    this.collapse = tool(doc, t('Alle einklappen','Collapse all'), 'collapse', () => {
      this.collapsed = this.allClosed() ? new Set() : new Set(this.model.branches);
      this.input.value = '';
      this.render();
    });
    bar.append(box, this.addButton, this.sort, this.collapse);
    this.clear = tool(doc, t('Tagfilter löschen','Clear tag filter'), 'close', () => this.filter([]));
    this.clear.className = 'mt-reset';
    this.list = element(doc, 'div', undefined, { class: 'mt-tree', 'data-tabstop': 1 });
    this.list.addEventListener('keydown', e => {
      if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)) return;
      const row = e.target.closest('.mt-row');
      if (!row) return;
      const arrow = row.querySelector('.mt-arrow');
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const next = e.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling;
        (next?.querySelector('.mt-name') || this.input).focus();
      }
      else if (arrow && (arrow.getAttribute('aria-expanded') === 'true') === (e.key === 'ArrowLeft')) {
        const index = Array.from(this.list.children).indexOf(row);
        arrow.click();
        this.list.children[index]?.querySelector('.mt-name')?.focus();
      }
    });
    this.list.addEventListener('contextmenu', e => this.context(e, []));
    this.strip = element(doc,'div',undefined,{class:'mt-colors'});
    this.panel.append(bar,this.strip,this.clear,this.list);
    this.dirty = true;
  }
  mount() {
    this.completions.search?.dispose();
    this.completions.search = suggest(this.input, () => this.completions.names(), name => {
      this.input.value = name;
      this.render();
    });
  }
  selected() {
    const ids = this.state.internal._state.selectedAnnotationIDs || [];
    return Array.from(this.state.annotations()).filter(a => ids.includes(a.id));
  }
  add() {
    const name = this.input.value.trim();
    if (!name || !this.state.canEdit() || name.length > 255) return;
    const changes = tagChanges(this.selected(), name).filter(change => change.tags.some(t => t.name === name));
    if (!changes.length) return;
    this.state.internal._annotationManager.updateAnnotations(contentData(this.state.reader._iframeWindow, changes));
    this.input.value = '';
    this.refresh();
  }
  allClosed() {
    return this.model.branches.every(path => this.collapsed.has(path));
  }
  filter(tags) {
    this.state.internal.setFilter(contentData(this.state.reader._iframeWindow, { tags }));
    this.render();
  }
  sync() {
    const { filter, selectedAnnotationIDs } = this.state.internal._state;
    if (this.dirty || this.lastAnnotations !== this.state.annotations()) this.refresh();
    else if (this.filterRef !== filter || this.selectedRef !== selectedAnnotationIDs) this.render();
  }
  refresh() {
    const annotations = this.state.annotations();
    this.lastAnnotations = annotations;
    this.dirty = false;
    this.model = buildTree(annotations, this.frequent);
    this.shortcuts = getTags(this.state.reader._item);
    const { colors, pins } = this.shortcuts;
    this.completions.local = [...pins, ...colors.map(([name]) => name), ...this.model.counts.keys()];
    this.render();
  }
  context(event, names) {
    event.preventDefault();
    event.stopPropagation();
    const { state } = this;
    const commands = [];
    // Prefix-only nodes are virtual, so only offer pins for real tag names.
    for (const name of names.length ? names : [undefined]) {
      appendPin(state, command => {
        if (names.length > 1 && command.persistent) command.label += ' · ' + name;
        commands.push(command);
      }, name ?? null, name === names.at(-1));
    }
    if (commands.length) state.reader._openContextMenu({ x: event.clientX, y: event.clientY, itemGroups: [commands] });
  }
  row(node, depth, expanded, shortcut) {
    const { doc, t } = this.state;
    const row = element(doc, 'div', undefined, { class: 'mt-row', 'data-path': node.path });
    const title = node.names.length === 1 ? node.names[0] : node.path;
    row.style.paddingInlineStart = Math.min(depth * 13, 78) + 'px';
    if (shortcut) {
      const marker = shortcut === 'pin' ? icon(doc, 'pin') : element(doc, 'span', undefined, { class: 'mt-dot' });
      if (shortcut !== 'pin') marker.style.backgroundColor = shortcut;
      row.classList.add(shortcut === 'pin' ? 'mt-pin' : 'mt-color');
      if (shortcut==='pin') {
        const unpin=tool(doc,t('Lösen','Unpin'),null,()=>appendPin(this.state,cmd=>cmd.onCommand(),node.path,false));
        unpin.className='mt-unpin'; unpin.append(marker); row.append(unpin);
      } else row.append(marker);
    }
    else if (node.children.length) {
      const arrow = tool(doc, (expanded ? t('Einklappen', 'Collapse') : t('Ausklappen', 'Expand')) + ' · ' + node.label, 'chevron', () => {
        if (expanded) this.collapsed.add(node.path);
        else this.collapsed.delete(node.path);
        this.input.value = '';
        this.render();
      });
      arrow.className = 'mt-arrow';
      arrow.setAttribute('aria-expanded', expanded);
      row.append(arrow);
    }
    else row.classList.add('mt-leaf');
    const button = tool(doc, title, null, e => {
      this.filter(toggleFilter(this.current, node.names, e.ctrlKey || e.metaKey || e.shiftKey));
    });
    button.className = 'mt-name';
    const active = node.names.filter(name => this.current.includes(name)).length;
    button.setAttribute('aria-pressed', active === node.names.length ? 'true' : active ? 'mixed' : 'false');
    button.disabled = !node.count && !active;
    button.append(element(doc, 'span', node.label), element(doc, 'small', String(node.count)));
    row.append(button);
    row.addEventListener('contextmenu', e => this.context(e, node.exact));
    if (node.exact.length === 1) {
      // Preserve Zotero's own annotation drag/drop logic and modifier keys.
      const nativeTag = () => [...doc.querySelectorAll('#selector button.tag')].find(b => b.textContent === node.exact[0]);
      row.addEventListener('dragover', e => {
        if (!nativeTag()) return;
        e.preventDefault();
        row.classList.add('mt-over');
      });
      row.addEventListener('dragleave', () => row.classList.remove('mt-over'));
      row.addEventListener('drop', e => {
        e.preventDefault();
        row.classList.remove('mt-over');
        nativeTag()?.dispatchEvent(new doc.defaultView.DragEvent('drop', {
          bubbles: true, cancelable: true, shiftKey: e.shiftKey, metaKey: e.metaKey
        }));
      });
    }
    return row;
  }
  render() {
    if (!this.model) return;
    const { doc, t, internal } = this.state;
    this.filterRef = internal._state.filter;
    this.selectedRef = internal._state.selectedAnnotationIDs;
    this.current = Array.from(this.filterRef?.tags || []);
    const { tree, counts, branches } = this.model;
    const { pins, colors } = this.shortcuts;
    this.clear.hidden = !this.current.length;
    this.clear.replaceChildren(icon(doc, 'close'), element(doc, 'span', this.current.map(displayName).join(' · ')));
    this.sort.textContent = this.frequent ? '9–1' : 'A–Z';
    this.sort.title = this.frequent ? t('Alphabetisch sortieren','Sort alphabetically') : t('Nach Häufigkeit sortieren','Sort by frequency');
    this.sort.setAttribute('aria-label', this.sort.title);
    this.collapse.disabled = !branches.length;
    this.collapse.replaceChildren(icon(doc, this.allClosed() ? 'expand' : 'collapse'));
    this.collapse.title = this.allClosed() ? t('Alle ausklappen','Expand all') : t('Alle einklappen','Collapse all');
    this.collapse.setAttribute('aria-label', this.collapse.title);
    const query = this.input.value.trim();
    this.addButton.disabled = !query || !this.state.canEdit() || !tagChanges(this.selected(), query).some(c => c.tags.some(tag => tag.name === query));
    const nodes = [];
    const strip=doc.createDocumentFragment();
    for(const [name,info] of colors) {
      const tag=tool(doc,name,'tag',e=>this.filter(toggleFilter(this.current,[name],e.ctrlKey||e.metaKey)));
      tag.style.color=info.color;
      tag.setAttribute('aria-pressed',String(this.current.includes(name)));
      tag.disabled=!counts.has(name) && !this.current.includes(name);
      strip.append(tag);
    }
    this.strip.replaceChildren(strip);
    const featured = new Map([...colors.map(([name,c]) => [name, c.color]), ...pins.map(name => [name,'pin'])]);
    if (!query) {
      for (const [name, marker] of featured) {
        if (marker !== 'pin') continue;
        nodes.push(this.row({ path: name, label: displayName(name), names: [name], exact: [name], count: counts.get(name) || 0 }, 0, false, marker));
      }
    }
    const start = nodes.length;
    for (const { node, depth, expanded } of visibleTags(tree, this.collapsed, query)) {
      if (!query && !depth && node.names.length === 1 && node.exact.length && featured.has(node.exact[0])) continue;
      nodes.push(this.row(node, depth, expanded));
    }
    if (start && nodes[start]) nodes[start].classList.add('mt-break');
    if (!nodes.length) nodes.push(element(doc, 'p', query ? t('Keine Treffer','No matches') : t('Keine Tags','No tags')));
    const scroll = this.list.scrollTop;
    this.list.replaceChildren(...nodes);
    this.list.scrollTop = scroll;
    this.completions.search?.refresh();
  }
}
