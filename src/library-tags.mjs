import { buildTree, displayName, visibleTags } from './tag-tree.mjs';
import { icon } from './icons.mjs';

export function renamePlan(names, path, label, full = false) {
  label = label.trim().normalize('NFC');
  if (
    !label ||
    (!full && label.includes('/')) ||
    label.split('/').some((s) => !s.trim() || s.startsWith('#'))
  )
    return null;
  const old = path.split('/').at(-1);
  const target = full ? label : path.slice(0, -old.length) + label;
  const plan = [];
  for (const name of names) {
    const clean = displayName(name);
    if (clean !== path && !clean.startsWith(path + '/')) continue;
    const dest = name.slice(0, name.length - clean.length) + target + clean.slice(path.length);
    plan.push([name, dest]);
  }
  const occupied = new Set(names.map((s) => displayName(s).toLowerCase()));
  if (
    [...occupied].some((name) => name.startsWith(target.toLowerCase() + '/')) ||
    occupied.has(target.toLowerCase()) ||
    target.startsWith(path + '/') ||
    target === path ||
    !plan.length ||
    plan.some(([, dest]) => dest.length > 255 || occupied.has(displayName(dest).toLowerCase()))
  )
    return null;
  return plan;
}

function updatePins(library, old, name) {
  const branch = Services.prefs.getBranch('extensions.moteroCompliments.pins.' + library + '.');
  for (const key of branch.getChildList('')) {
    try {
      const pins = JSON.parse(branch.getStringPref(key));
      if (Array.isArray(pins) && pins.includes(old))
        branch.setStringPref(key, JSON.stringify([...new Set(pins.map((p) => (p === old ? name : p)))]));
    } catch (error) {
      Zotero.logError(error);
    }
  }
}

// Zotero 10 stores the query on the React state, 11 also exposes a getter.
function filterText(selector) {
  return selector?.searchString ?? selector?.state?.searchString ?? '';
}

class LibraryTree {
  constructor(win, host, t) {
    this.win = win;
    this.host = host;
    this.t = t;
    this.closed = new Set();

    this.token = 0;
    this.el = (parent, tag, text, css = '') => {
      const node = win.document.createElementNS('http://www.w3.org/1999/xhtml', tag);
      if (text != null) node.textContent = text;
      node.style.cssText = css;
      parent.append(node);
      return node;
    };
    this.root = this.el(
      host.parentElement,
      'div',
      null,
      'display:flex;flex-direction:column;min-height:0;color:inherit;font:inherit'
    );
    this.root.id = 'motero-library-tree';
    host.querySelector('.tag-selector-filter-pane').before(this.root);
    this.el(
      this.root,
      'style',
      `
      .tag-selector:has(>#motero-library-tree)>:not(#motero-library-tree,.tag-selector-filter-pane){display:none!important}
      #motero-library-tree button:hover{background:var(--fill-quinary,#8882)}
    `
    );
    this.root.style.flex = '1';
    const bar = this.el(this.root, 'div', null, 'display:flex;gap:3px;padding:3px 6px;align-items:center');
    this.button = (parent, label, fn) => {
      const b = this.el(
        parent,
        'button',
        label,
        'font:inherit;color:inherit;background:transparent;border:0;border-radius:4px;padding:3px 5px;text-align:start;min-width:0;cursor:default'
      );
      b.addEventListener('mouseenter', () => (b.style.background = 'var(--fill-quinary,#8882)'));
      b.addEventListener('mouseleave', () => (b.style.background = 'transparent'));
      b.addEventListener('click', () => Promise.resolve(fn()).catch((e) => win.alert(String(e))));
      return b;
    };
    const tools = bar;
    tools.style.justifyContent = 'end';
    this.active = true;
    this.dirty = true;
    this.el(bar, 'span', 'Tags', 'margin-inline-end:auto;font-weight:500');
    const doc = win.document;
    const menu = this.sortMenu = doc.createXULElement('menupopup');
    doc.getElementById('tag-menu').after(menu);
    this.frequent = Zotero.Prefs.get('extensions.moteroCompliments.tagsByCount',true) === true;
    const order = this.el(bar,'span');
    const showOrder = () => {
      order.textContent = this.frequent ? '9–1' : 'A–Z';
      for (const [i,item] of Array.from(menu.children).entries())
        item.setAttribute('checked',String(Boolean(i) === this.frequent));
    };
    for (const [i,label] of [t('Alphabetisch (A–Z)','Alphabetically (A–Z)'),t('Häufigkeit (9–1)','Frequency (9–1)')].entries()) {
      const item = doc.createXULElement('menuitem');
      item.setAttribute('type','radio');
      item.setAttribute('name','motero-tag-sort');
      item.label = label;
      item.addEventListener('command',()=>{
        this.frequent = Boolean(i);
        Zotero.Prefs.set('extensions.moteroCompliments.tagsByCount',this.frequent,true);
        showOrder();
        this.build();
      });
      menu.append(item);
    }
    this.sort = this.button(tools, '', () => menu.openPopup(this.sort,'after_end'));
    this.sort.append(icon(doc,'filter'),order);
    this.sort.setAttribute('aria-haspopup','menu');
    this.sort.title = t('Tags sortieren','Sort tags');
    showOrder();
    this.fold = this.button(tools, '', () => {
      if (!this.model) return;
      const close = this.model.branches.some((k) => !this.closed.has(k));
      this.closed = new Set(close ? this.model.branches : []);

      this.render();
    });
    for (const control of [this.sort,this.fold]) {
      control.style.cssText += ';height:24px;padding:0 4px;display:inline-flex;align-items:center;justify-content:center;gap:3px;color:var(--fill-secondary);font-size:11px;box-sizing:border-box';
    }
    this.sort.firstChild.style.cssText='width:16px;height:16px';
    this.fold.style.width='24px';
    this.fold.title = t('Alle ein-/ausklappen', 'Collapse or expand all');
    this.list = this.el(this.root, 'div', null, 'overflow:auto;min-height:0;padding:0 6px');
  }
  openMenu(event, node) {
    event.preventDefault();
    event.stopPropagation();
    const doc = this.win.document;
    const selector = this.win.ZoteroPane.tagSelector;
    const native = doc.getElementById('tag-menu');
    const menu = doc.createXULElement('menupopup');
    menu.id = 'mt-tag-menu';
    native.after(menu);
    const library = this.library;
    const add = (id, command, virtual = false) => {
      const item = doc.createXULElement('menuitem');
      item.id = 'mt-' + id;
      item.label =
        id === 'rename-branch'
          ? this.t('Zweig umbenennen…', 'Rename Branch…')
          : native.querySelector('#' + id).label;
      item.disabled =
        !Zotero.Libraries.get(library)?.editable ||
        selector.state?.viewOnly ||
        (!virtual && !node.exact.length);
      item.addEventListener('command', (e) => {
        if (!this.active || library !== this.library || selector.libraryID !== library) return;
        selector.contextTag = { name: node.exact[0] || node.path };
        Promise.resolve(command(e)).catch((error) => this.win.alert(String(error)));
      });
      menu.append(item);
    };
    add('assign-color-tag', () => selector.openColorPickerWindow());
    add('rename-tag', () => this.rename(node), true);
    if (node.path.includes('/')) add('rename-branch', () => this.rename(node, true), true);
    add('split-tag', (e) => selector.openTagSplitterWindow(e));
    add('delete-tag', () => selector.openDeletePrompt());
    menu.addEventListener('popuphidden', () => this.win.setTimeout(() => menu.remove(), 0), { once: true });
    menu.openPopupAtScreen(event.screenX + 1, event.screenY + 1, true);
  }
  async clear() {
    if (
      this.applied &&
      this.row?.advancedSearch === this.applied &&
      this.view?.collectionTreeRows.includes(this.row)
    )
      await this.view.setFilter('advanced-search', null);
    this.applied = null;
    this.path = null;
  }
  async filter(node) {
    if (this.view.collectionTreeRows.length !== 1 || !this.view.collectionTreeRows.includes(this.row)) return;
    if (!this.applied && node.exact.length === 1 && !node.children.length) {
      this.win.ZoteroPane.tagSelector.handleTagSelected(node.exact[0]);
      this.render();
      return;
    }
    if (this.row.advancedSearch && this.row.advancedSearch !== this.applied)
      throw Error(this.t('Erweiterte Suche zuerst schließen', 'Close advanced search first'));
    if (this.path === node.path) await this.clear();
    else {
      const search = new Zotero.Search();
      search.libraryID = this.library;
      // Advanced-search replaces quick search in Zotero's CollectionTreeRow.
      // Carry its conditions into the query, keeping descendant tags in one OR group.
      if (this.row.searchText) {
        const mode = this.row.searchMode || Zotero.Prefs.get('search.quicksearch-mode');
        search.addCondition('quicksearch-' + mode, 'contains', this.row.searchText);
      }
      search.addCondition('groupStart', 'true', '');
      search.addCondition('joinMode', 'any');
      for (const name of node.names) search.addCondition('tag', 'is', name);
      search.addCondition('groupEnd', 'true', '');
      await this.view.setFilter('advanced-search', search);
      this.applied = this.row.advancedSearch;
      this.path = node.path;
    }
    this.render();
  }
  async rename(node, branch = false) {
    const { win, t, library } = this;
    if (!Zotero.Libraries.get(library)?.editable || this.busy) return;
    const value = branch ? node.label : node.path;
    const label = win.prompt(
      branch ? t('Zweig umbenennen', 'Rename Branch') : t('Tag umbenennen', 'Rename Tag'),
      value
    );
    if (!label || label === value) return;
    const names = await this.allNames(library);
    if (!this.active || this.library !== library || this.busy) return;
    const plan = renamePlan(names, node.path, label, !branch);
    if (!plan)
      return win.alert(
        t(
          'Ungültiger Name oder Konflikt mit bestehendem Tag.',
          'Invalid name or conflict with an existing tag.'
        )
      );
    const text = plan.map(([a, b]) => a + '  →  ' + b).join('\n');
    if (
      !win.confirm(
        t('In der gesamten Bibliothek umbenennen?', 'Rename throughout this library?') + '\n\n' + text
      )
    )
      return;
    this.busy = true;
    const done = [];
    try {
      await this.clear();
      if (
        JSON.stringify(renamePlan(await this.allNames(library), node.path, label, !branch)) !==
        JSON.stringify(plan)
      )
        throw Error(t('Tags wurden geändert.', 'Tags have changed.'));
      for (const [a, b] of plan) {
        if (!Zotero.Libraries.get(library)?.editable)
          throw Error(t('Bibliothek ist schreibgeschützt.', 'Library is read-only.'));
        await Zotero.Tags.rename(library, a, b);
        done.push([a, b]);
        updatePins(library, a, b);
      }
    } catch (e) {
      const failed = [];
      for (const [a, b] of done.reverse()) {
        try {
          if ((await this.allNames(library)).includes(a)) throw Error(a);
          await Zotero.Tags.rename(library, b, a);
          updatePins(library, b, a);
        } catch {
          failed.push(b);
        }
      }
      win.alert(String(e) + '\n' + t('Bitte prüfen: ', 'Please check: ') + failed.join(', '));
    } finally {
      this.busy = false;
      await this.load();
    }
  }
  async allNames(library) {
    return [...new Set((await Zotero.Tags.getAll(library)).map((x) => x.tag))].sort();
  }
  scope(rows) {
    const row = rows?.[0];
    return JSON.stringify([rows?.length, row?.searchText, row?.searchMode, [...(row?.tags || [])]]);
  }
  async load() {
    if (!this.active || this.busy) return;
    const token = ++this.token;
    const pane = this.win.ZoteroPane;
    const view = pane.itemsView;
    const rows = view?.collectionTreeRows || [];
    const row = rows[0],
      library = row?.ref?.libraryID;
    this.context = this.scope(rows);
    if (!library || rows.length !== 1) {
      this.row = null;

      this.model = null;
      this.list.textContent = this.t('Eine Sammlung auswählen', 'Select a single collection');
      return;
    }
    if (this.row !== row) {
      this.path = this.applied = null;

      this.closed.clear();
    }
    this.view = view;
    this.row = row;
    this.library = library;
    if (this.applied && row.advancedSearch !== this.applied) this.path = this.applied = null;
    const ids = new Set(
      await row.getSearchResults(false, { unfiltered: !!this.applied || !!row.tags?.size })
    );
    const data = await Zotero.DB.queryAsync(
      'SELECT itemID, name FROM itemTags JOIN tags USING(tagID) JOIN items USING(itemID) WHERE libraryID=?',
      [library]
    );
    if (token !== this.token) return;
    const byItem = new Map();
    for (const { itemID, name } of data)
      if (ids.has(itemID)) {
        if (!byItem.has(itemID)) byItem.set(itemID, { tags: [] });
        byItem.get(itemID).tags.push({ name });
      }
    this.items = [...byItem.values()];
    this.build();
  }
  build() {
    this.colors = Zotero.Tags.getColors(this.library);
    this.model = buildTree(this.items || [], this.frequent);

    this.render();
  }
  render() {
    if (!this.model || !this.active) return;
    const { t } = this;
    this.query = filterText(this.win.ZoteroPane.tagSelector);
    const collapsed = this.model.branches.every((k) => this.closed.has(k));
    this.fold.disabled = !this.model.branches.length;
    const glyph = icon(this.win.document, collapsed ? 'expand' : 'collapse');
    glyph.style.cssText = 'width:16px;height:16px';
    this.fold.replaceChildren(glyph);
    this.fold.title = collapsed ? t('Alle ausklappen', 'Expand all') : t('Alle einklappen', 'Collapse all');
    const frag = this.win.document.createDocumentFragment();
    if (this.path)
      this.button(frag, '×  ' + this.path, async () => {
        await this.clear();
        this.render();
      });
    const entries = visibleTags(this.model.tree, this.closed, this.query);
    const colored = [...this.colors]
      .sort((a, b) => a[1].position - b[1].position)
      .filter(([name]) => name.toLowerCase().includes(this.query.toLowerCase()))
      .map(([name]) => ({
        depth: 0,
        colored: true,
        node: {
          label: displayName(name),
          path: displayName(name),
          count: this.model.counts.get(name) || 0,
          exact: [name],
          names: [name],
          children: []
        }
      }));
    for (const { node, depth, expanded, colored: shortcut } of [...colored, ...entries]) {
      if (!shortcut && !node.children.length && this.colors.has(node.exact[0])) continue;
      const row = this.el(
        frag,
        'div',
        null,
        'display:flex;align-items:center;padding-inline-start:' + Math.min(76, depth * 11) + 'px'
      );
      if (node.children.length) {
        const arrow = this.button(row, '', () => {
          if (expanded) this.closed.add(node.path);
          else this.closed.delete(node.path);

          this.render();
        });
        const glyph = icon(this.win.document, 'chevron');
        glyph.style.cssText = 'width:13px;height:16px;transform:rotate(' + (expanded ? 90 : 0) + 'deg)';
        arrow.style.cssText +=
          ';display:grid;place-items:center;flex:none;width:18px;height:21px;padding:0;color:var(--fill-secondary)';
        arrow.setAttribute('aria-expanded', String(expanded));
        arrow.append(glyph);
      } else if (!shortcut) this.el(row, 'span', null, 'width:18px');
      const b = this.button(row, node.label, () => this.filter(node));
      b.title = node.path;
      const color = this.colors?.get(node.exact[0])?.color;
      if (shortcut) {
        const selector=this.win.ZoteroPane.tagSelector;
        const dot=this.button(row,'',()=>{
          if (selector.libraryID!==this.library) return;
          selector.contextTag={name:node.exact[0]};
          return selector.openColorPickerWindow();
        });
        dot.title=this.t('Farbe zuweisen','Assign Color');
        dot.disabled=!!selector.state?.viewOnly || !Zotero.Libraries.get(this.library)?.editable;
        dot.style.cssText+=';display:grid;place-items:center;flex:none;width:18px;height:21px;padding:0';
        const circle=this.el(dot,'span',null,'width:9px;height:9px;border-radius:50%');
        circle.style.backgroundColor=color;
        b.before(dot);
      }
      b.style.cssText += ';flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      if (node.path === this.path || this.win.ZoteroPane.tagSelector?.selectedTags?.has(node.exact[0]))
        b.style.color = 'var(--accent-blue, Highlight)';
      const rename = () => this.rename(node).catch((e) => this.win.alert(String(e)));
      b.addEventListener('contextmenu', (e) => {
        this.openMenu(e, node);
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'F2') rename();
      });
      this.el(
        row,
        'span',
        String(node.count),
        'opacity:.68;padding-inline:5px;font-variant-numeric:tabular-nums'
      );
    }
    this.list.replaceChildren(frag);
  }
  destroy() {
    this.token++;

    this.sortMenu.remove();
    this.root.remove();
    this.win.ZoteroPane?.tagSelector?.handleResize?.();
    if (this.active) {
      this.clear().catch(Zotero.logError);
    }
    this.active = false;
  }
}

export function libraryTags(t) {
  const trees = new Map();
  function discover() {
    for (const win of Zotero.getMainWindows()) {
      const pane = win.ZoteroPane;
      const host =
        pane?.libraryView?.getElement?.('zotero-tag-selector') ||
        win.document.getElementById('zotero-tag-selector');
      let tree = trees.get(win);
      if (
        !host?.querySelector('.tag-selector-filter-pane') ||
        Zotero.Prefs.get('extensions.moteroCompliments.libraryTree', true) === false
      ) {
        tree?.destroy();
        trees.delete(win);
        continue;
      }
      if (tree?.host !== host || !tree.root.isConnected) {
        tree?.destroy();
        tree = new LibraryTree(win, host, t);
        trees.set(win, tree);
      }
      if (tree.query !== filterText(pane.tagSelector)) tree.render();
      const rows = pane.itemsView?.collectionTreeRows;
      if (
        tree.active &&
        ((rows?.length === 1 && tree.row !== rows[0]) || tree.scope(rows) !== tree.context || tree.dirty)
      ) {
        tree.dirty = false;
        tree.load().catch((e) => Zotero.logError(e));
      }
    }
    for (const [win, tree] of trees)
      if (win.closed) {
        tree.destroy();
        trees.delete(win);
      }
  }
  const observer = Zotero.Notifier.registerObserver(
    {
      notify() {
        for (const tree of trees.values()) tree.dirty = true;
      }
    },
    ['item-tag', 'collection-item', 'tag', 'item', 'setting'],
    'moteroTree'
  );
  const timer = Components.classes['@mozilla.org/timer;1'].createInstance(Components.interfaces.nsITimer);
  timer.initWithCallback(discover, 750, Components.interfaces.nsITimer.TYPE_REPEATING_SLACK);
  discover();
  return () => {
    Zotero.Notifier.unregisterObserver(observer);
    timer.cancel();
    for (const tree of trees.values()) tree.destroy();
  };
}
