// Paths are a presentation convention only. Use Zotero's exact string for
// every filter, pin and annotation edit, including older hash-prefixed names.
export function displayName(name) {
  return name.replace(/^#\s*(?=\S)/u, '') || name;
}

export function buildTree(annotations, frequent = false) {
  const roots = new Map(), counts = new Map(), branches = [];
  for (const annotation of annotations) {
    const seen = new Set(), exact = new Set();
    for (const { name } of annotation.tags || []) {
      if (!name || exact.has(name)) continue;
      exact.add(name);
      counts.set(name, (counts.get(name) || 0) + 1);
      const path = displayName(name);
      let parts = path.split('/');
      // Preserve literal URLs, empty segments and unusually deep imported tags.
      if (parts.length > 64 || parts.some(p => !p.trim())) parts = [path];
      let level = roots, prefix = '', node;
      for (const label of parts) {
        prefix = prefix ? prefix + '/' + label : label;
        if (!level.has(label)) {
          level.set(label, { label, path: prefix, names: new Set(), exact: [], count: 0, children: new Map() });
        }
        node = level.get(label);
        node.names.add(name);
        if (!seen.has(node)) { node.count++; seen.add(node); }
        level = node.children;
      }
      if (!node.exact.includes(name)) node.exact.push(name);
    }
  }
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  function order(level) {
    return Array.from(level.values(), node => {
      if (node.children.size) branches.push(node.path);
      return { ...node, names: [...node.names], children: order(node.children) };
    }).sort((a,b) => (frequent && b.count - a.count) || collator.compare(a.label,b.label) || a.label.localeCompare(b.label));
  }
  return { tree: order(roots), counts, branches };
}

export function visibleTags(tree, collapsed, search) {
  const query = search.trim().toLocaleLowerCase();
  const result = [];
  function visit(nodes, depth) {
    for (const node of nodes) {
      if (query && !node.names.some(name => name.toLocaleLowerCase().includes(query))) continue;
      const expanded = !!query || !collapsed.has(node.path);
      result.push({ node, depth, expanded });
      if (expanded) visit(node.children, depth + 1);
    }
  }
  visit(tree, 0);
  return result;
}

export function toggleFilter(current, group, additive) {
  const next = new Set(current);
  const remove = group.every(name => next.has(name));
  if (!additive) next.clear();
  for (const name of group) {
    if (remove) next.delete(name);
    else next.add(name);
  }
  return [...next];
}

// Completing a leaf may reveal its parents on acceptance. Never infer a
// different stored spelling when an exact name already exists.
export function completions(text, names) {
  if (!text.trim()) return [];
  const query = text.toLocaleLowerCase();
  const matches = [];
  for (const name of names) {
    if (text === name) continue;
    const full = text.startsWith('#') ? name : displayName(name);
    const leaf = full.slice(full.lastIndexOf('/') + 1).trimStart();
    const direct = full.toLocaleLowerCase().startsWith(query);
    const match = direct ? full : leaf;
    if (!direct && !leaf.toLocaleLowerCase().startsWith(query)) continue;
    const suffix = match.slice(text.length);
    const rank = (direct ? 0 : 2) + (name.startsWith('#') ? 1 : 0);
    matches.push({name,suffix,rank,direct});
  }
  return matches.sort((a,b)=>a.rank-b.rank);
}
export function completion(text,names) {
  return completions(text,names)[0];
}
