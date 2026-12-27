import { buildTree, displayName, visibleTags } from './tag-tree.mjs';
import { suggest } from './tag-completion.mjs';

export function renamePlan(names, path, label) {
  label = label.trim().normalize('NFC');
  if (!label || label.includes('/') || label.startsWith('#')) return null;
  const old = path.split('/').at(-1);
  const target = path.slice(0, -old.length) + label;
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

class LibraryTree {
  constructor(win, host, t) {
    this.win = win;
    this.host = host;
    this.t = t;
    this.closed = new Set();
    this.names = [];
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
    host.before(this.root);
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
    this.toggle = this.button(bar, t('Tag-Baum', 'Tag tree'), () => this.switch());
    const tools = (this.tools = this.el(
      bar,
      'div',
      null,
      'display:none;align-items:center;min-width:0;gap:2px;flex:1'
    ));
    const box = this.el(tools, 'div', null, 'position:relative;min-width:0;flex:1');
    const input = (this.input = this.el(
      box,
      'input',
      null,
      'width:100%;min-width:0;box-sizing:border-box;font:inherit;padding:3px'
    ));
    input.placeholder = t('Tags suchen', 'Find tags');
    input.addEventListener('input', () => this.render());
    this.ghost = suggest(
      input,
      () => this.names,
      (name) => {
        input.value = name;
        this.render();
      }
    );
    this.sort = this.button(tools, 'A–Z', () => {
      this.frequent = !this.frequent;
      this.sort.textContent = this.frequent ? '9–1' : 'A–Z';
      this.build();
    });
    this.fold = this.button(tools, '⇈', () => {
      if (!this.model) return;
      const close = this.model.branches.some((k) => !this.closed.has(k));
      this.closed = new Set(close ? this.model.branches : []);
      input.value = '';
      this.render();
    });
    this.fold.title = t('Alle ein-/ausklappen', 'Collapse or expand all');
    this.list = this.el(this.root, 'div', null, 'overflow:auto;min-height:0;padding:0 6px');
  }
  async switch() {
    this.active = !this.active;
    this.toggle.textContent = this.active ? this.t('Liste', 'List') : this.t('Tag-Baum', 'Tag tree');
    this.tools.style.display = this.active ? 'flex' : 'none';
    this.root.style.flex = this.active ? '1' : 'none';
    this.list.style.display = this.active ? 'block' : 'none';
    if (this.active) {
      this.original = this.host.style.display;
      this.host.style.display = 'none';
      await this.load();
    } else {
      this.token++;
      this.host.style.display = this.original;
      this.list.replaceChildren();
      await this.clear();
      this.win.ZoteroPane.tagSelector?.handleResize?.();
    }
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
  async rename(node) {
    const { win, t, library } = this;
    if (!Zotero.Libraries.get(library)?.editable || this.busy) return;
    const label = win.prompt(t('Zweig umbenennen', 'Rename branch'), node.label);
    if (!label || label === node.label) return;
    const names = await this.allNames(library);
    if (!this.active || this.library !== library || this.busy) return;
    const plan = renamePlan(names, node.path, label);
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
      if (JSON.stringify(renamePlan(await this.allNames(library), node.path, label)) !== JSON.stringify(plan))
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
      this.names = [];
      this.model = null;
      this.list.textContent = this.t('Eine Sammlung auswählen', 'Select a single collection');
      return;
    }
    if (this.row !== row) {
      this.path = this.applied = null;
      this.input.value = '';
      this.closed.clear();
    }
    this.view = view;
    this.row = row;
    this.library = library;
    if (this.applied && row.advancedSearch !== this.applied) this.path = this.applied = null;
    const ids = new Set(await row.getSearchResults(false, { unfiltered: !!this.applied }));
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
    this.names = [...this.model.counts.keys()];
    this.render();
  }
  render() {
    if (!this.model || !this.active) return;
    const { t } = this;
    const frag = this.win.document.createDocumentFragment();
    if (this.path)
      this.button(frag, '×  ' + this.path, async () => {
        await this.clear();
        this.render();
      });
    for (const { node, depth, expanded } of visibleTags(this.model.tree, this.closed, this.input.value)) {
      const row = this.el(
        frag,
        'div',
        null,
        'display:flex;align-items:center;padding-inline-start:' + Math.min(76, depth * 11) + 'px'
      );
      if (node.children.length)
        this.button(row, expanded ? '⌄' : '›', () => {
          if (expanded) this.closed.add(node.path);
          else this.closed.delete(node.path);
          this.input.value = '';
          this.render();
        }).style.width = '20px';
      else this.el(row, 'span', null, 'width:20px');
      const b = this.button(row, node.label, () => this.filter(node));
      b.title = node.path;
      const color = this.colors?.get(node.exact[0])?.color;
      if (color) b.style.borderInlineStart = '3px solid ' + color;
      b.style.cssText += ';flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      if (node.path === this.path) b.style.color = 'var(--accent-blue, Highlight)';
      const rename = () => this.rename(node).catch((e) => this.win.alert(String(e)));
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        rename();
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
    this.ghost.refresh();
  }
  destroy() {
    this.token++;
    this.ghost.dispose();
    this.root.remove();
    if (this.active) {
      this.host.style.display = this.original;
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
      if (!host?.parentElement) continue;
      let tree = trees.get(win);
      if (tree?.host !== host) {
        tree?.destroy();
        tree = new LibraryTree(win, host, t);
        trees.set(win, tree);
      }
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
    ['item-tag', 'collection-item', 'tag', 'item'],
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
