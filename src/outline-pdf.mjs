import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef } from 'pdf-lib';
import { numberRanges } from './page-labels.mjs';
import { outlineTree } from './outline.mjs';

const name = PDFName.of;

function hasSignature(pdf) {
  const signedBytes = value => value instanceof PDFDict && value.has(name('ByteRange')) && value.has(name('Contents'));
  return pdf.catalog.has(name('Perms')) || pdf.context.enumerateIndirectObjects().some(([, object]) =>
    signedBytes(object) || (object instanceof PDFDict && signedBytes(object.get(name('V')))));
}

// Keep existing dictionaries, including GoTo actions, named destinations,
// appearance and expansion state. Only the outline's links are rebuilt.
function readTree(root, context, pages) {
  const seen = new Set();
  const indexes = new Map(pages.map((page, index) => [page.ref, index]));
  function read(parent, depth) {
    const children = [];
    let ref = parent.get(name('First'));
    const last = parent.get(name('Last'));
    while (ref) {
      if (!(ref instanceof PDFRef) || seen.has(ref) || depth > 128) throw Error('Invalid PDF outline tree');
      seen.add(ref);
      const dict = context.lookup(ref, PDFDict);
      const action = dict.lookup(name('A'));
      const dest = dict.lookup(name('Dest')) || (action instanceof PDFDict
        && action.get(name('S')) === name('GoTo') && action.lookup(name('D')));
      const pageIndex = dest instanceof PDFArray ? indexes.get(dest.get(0)) : undefined;
      children.push({ ref, dict, depth, pageIndex, title: dict.lookup(name('Title'))?.decodeText?.(),
        collapsed: dict.lookupMaybe(name('Count'), PDFNumber)?.asNumber() < 0,
        children: read(dict, depth + 1) });
      ref = dict.get(name('Next'));
    }
    if (children.at(-1)?.ref !== last) throw Error('Invalid PDF outline end');
    return children;
  }
  return read(root, 1);
}

function editTree(nodes, edit) {
  // Zotero hides single wrapper nodes with several children at any depth.
  function visible(nodes) {
    const rows = nodes.map(node => ({ node, children: visible(node.children) }));
    return rows.length === 1 && rows[0].children.length > 1 ? rows[0].children : rows;
  }
  const picked = new Map();
  let i = 0;
  const clean = text => (text || '').replace(/\0/g, '').normalize();
  function verify(rows, depth) {
    for (const { node, children } of rows) {
      const expected = edit.rows[i++];
      if (!expected || clean(expected.title) !== clean(node.title) || expected.level !== depth
        || (Number.isInteger(node.pageIndex) && Number.isInteger(expected.pageIndex) && expected.pageIndex !== node.pageIndex)) {
        throw Error('The PDF outline changed. Reopen the PDF.');
      }
      if (expected.selected) picked.set(node, node.depth - depth);
      verify(children, depth + 1);
    }
  }
  verify(visible(nodes), 1);
  if (!picked.size || edit.rows.length !== i) throw Error('Invalid outline selection');
  if (edit.title != null) {
    if (picked.size !== 1 || !edit.title.trim() || edit.title.length > 240) throw Error('Invalid heading');
    const [node] = picked.keys();
    node.dict.set(name('Title'), PDFHexString.fromText(edit.title.trim()));
  }
  if (!edit.remove && edit.level == null) return nodes;
  if (!edit.remove && (!Number.isInteger(edit.level) || edit.level < 1 || edit.level > 6)) throw Error('Invalid level');
  const result = [];
  const parents = [result];
  function move(siblings, depth) {
    for (const node of siblings) {
      const children = node.children;
      if (picked.has(node) && edit.remove) {
        move(children, depth);
        continue;
      }
      // A hidden PDF wrapper must not consume a level in the reader.
      const level = Math.min(picked.has(node) ? edit.level + picked.get(node) : depth, parents.length);
      parents.length = level;
      parents[level - 1].push(node);
      node.children = [];
      parents.push(node.children);
      move(children, level + 1);
    }
  }
  move(nodes, 1);
  // A hidden single wrapper has no selectable row of its own.
  return edit.remove && picked.size === edit.rows.length ? [] : result;
}

export async function appendOutline(bytes, entries, { inPlace = false, pageCount, edit } = {}) {
  const pdf = await PDFDocument.load(new Uint8Array(bytes), { updateMetadata: false, throwOnInvalidObject: inPlace });
  if (inPlace && hasSignature(pdf)) {
    const error = Error('PDF is digitally signed');
    error.code = 'SIGNED_PDF';
    throw error;
  }
  const pages = pdf.getPages();
  if (inPlace && pages.length !== pageCount) throw Error('The PDF page count changed. Reopen the outline editor.');
  const context = pdf.context;
  if (edit?.pageLabels) {
    const labels = edit.pageLabels;
    if (labels.length !== pages.length || !labels.every(s => typeof s === 'string')) throw Error('Invalid page labels');
    const nums = context.obj([]);
    for (const {index,style,start,text} of numberRanges(labels)) {
      nums.push(PDFNumber.of(index));
      nums.push(context.obj(style ? { S:name(style), St:start } : { P:PDFHexString.fromText(text) }));
    }
    pdf.catalog.set(name('PageLabels'),context.register(context.obj({ Nums:nums })));
    return pdf.save({ updateFieldAppearances:false });
  }
  let rootRef = pdf.catalog.get(name('Outlines'));
  let root;
  if (!rootRef) {
    root = context.obj({ Type: 'Outlines' });
    rootRef = context.register(root);
    pdf.catalog.set(name('Outlines'), rootRef);
  }
  else if (rootRef instanceof PDFRef) {
    root = context.lookup(rootRef, PDFDict);
  }
  else if (rootRef instanceof PDFDict) {
    root = rootRef;
    rootRef = context.register(root);
    pdf.catalog.set(name('Outlines'), rootRef);
  }
  else {
    throw Error('The existing PDF outline is invalid');
  }

  let nodes = readTree(root, context, pages);
  if (edit) nodes = editTree(nodes, edit);
  else {
    for (const added of outlineTree(entries, pages.length)) {
      // Preserve the order of existing siblings and unsortable external links.
      const next = nodes.findIndex(node => node.pageIndex > added.pageIndex);
      if (next === -1) nodes.push(added);
      else nodes.splice(next, 0, added);
    }
  }

  function writeSiblings(children, parent, parentRef) {
    const refs = children.map(entry => entry.ref || context.nextRef());
    let count = children.length;
    for (const key of ['First', 'Last', 'Count']) parent.delete(name(key));
    if (children.length) {
      parent.set(name('First'), refs[0]);
      parent.set(name('Last'), refs.at(-1));
    }
    for (const [index, entry] of children.entries()) {
      let node = entry.dict;
      if (!node) {
        const page = pages[entry.pageIndex];
        const dest = entry.x == null && entry.y == null
          ? [page.ref, 'Fit'] : [page.ref, 'XYZ', entry.x ?? null, entry.y ?? null, null];
        node = context.obj({ Title: PDFHexString.fromText(entry.title), Dest: dest });
        context.assign(refs[index], node);
      }
      node.set(name('Parent'), parentRef);
      for (const [key, ref] of [['Prev', refs[index - 1]], ['Next', refs[index + 1]]]) {
        if (ref) node.set(name(key), ref);
        else node.delete(name(key));
      }
      const nested = writeSiblings(entry.children, node, refs[index]);
      if (nested) node.set(name('Count'), PDFNumber.of(entry.collapsed ? -nested : nested));
      if (!entry.collapsed) count += nested;
    }
    return count;
  }
  const count = writeSiblings(nodes, root, rootRef);
  if (count) root.set(name('Count'), PDFNumber.of(count));
  else pdf.catalog.delete(name('Outlines'));
  return pdf.save({ updateFieldAppearances: false });
}
