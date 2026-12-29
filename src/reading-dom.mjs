import { textWords } from './reading-text.mjs';

// Keep DOM offsets, including word fragments split by inline emphasis. Each
// EPUB spine item is read on demand, including Zotero's unmounted sections.
export function sectionWords(root, range, repair, known, trace) {
  let text = '', start = Infinity, end = -1;
  const boundary = (node, offset) => {
    if (node === range?.startContainer && offset === range.startOffset) start = text.length;
    if (node === range?.endContainer && offset === range.endOffset) end = text.length;
  };
  const newline = () => { if (text && !text.endsWith('\n')) text += '\n'; };
  function visit(node) {
    if (node.nodeType === 3) {
      if (node === range?.startContainer) start = text.length + range.startOffset;
      if (node === range?.endContainer) end = text.length + range.endOffset;
      if(trace) trace.nodes.push({node,start:text.length,end:text.length+node.data.length});
      text += node.data;
      return;
    }
    if (node.nodeType !== 1 || node.matches('script,style,noscript,template,rt,[hidden],[aria-hidden=true]')) return;
    const block = node.matches('p,br,hr,div,section,article,li,blockquote,pre,td,th,h1,h2,h3,h4,h5,h6,figcaption');
    const heading=node.matches('h1,h2,h3,h4,h5,h6,[role=heading]');
    if(heading && trace?.skip && !node.contains(range?.startContainer || null)) return;
    if (block) newline();
    const before=text.length;
    let i = 0;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      boundary(node,i++);
      visit(child);
    }
    boundary(node,i);
    if (block) {
      newline();
      if(heading && trace) {
        const last=text.slice(before).match(/\S+(?=\s*$)/u);
        if(last)trace.headings.add(before+last.index);
      }
      if(text && !text.endsWith('\n\n'))text+='\n';
    }
  }
  visit(root);
  if (range && start !== Infinity && end < 0) end = Infinity;
  if (range && end >= 0 && start === Infinity) start = 0;
  // The caret can land between words. Start at the following word instead
  // of defaulting to the beginning of a long chapter.
  if (start === end) {
    while (start < text.length && /\s/u.test(text[start])) start++;
    end = start+1;
  }
  return textWords(text,start,end,repair,known,trace);
}

export function textView(reader) {
  const view = reader._lastView || reader._primaryView;
  const root = view?._iframeDocument?.getElementById('sdt-content');
  if (root) return { view, roots: [root], mode: true };
  if (view?._sectionRenderers?.length) {
    return { view, roots: Array.from(view._sectionRenderers, r => r.body).filter(Boolean) };
  }
  return null;
}

export function startRange({view, roots, mode}, selection) {
  if (selection?.range) return selection.range;
  if (selection?.position) {
    const range = view.toDisplayedRange(selection.position);
    if (range) return range;
  }
  if (!mode && view.flow?.startRange) return view.flow.startRange;
  const doc = view._iframeDocument;
  const walker = doc.createTreeWalker(roots[0],4);
  const range = doc.createRange();
  for (let node; (node = walker.nextNode());) {
    if (!node.data.trim()) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.height && rect.bottom > 0 && rect.top < view._iframeWindow.innerHeight) {
      if (rect.top < 0) {
        const first=Array.from(range.getClientRects()).find(r=>r.bottom>0 && r.width);
        if (first) {
          const point=doc.caretPositionFromPoint?.(first.left+1,Math.max(1,first.top+first.height/2));
          if (point?.offsetNode===node) range.setStart(node,point.offset);
        }
      }
      range.collapse(true);
      return range;
    }
  }
  return null;
}

// A context command's selector can cover a whole paragraph. Anchor to the
// character under the pointer before focus leaves the document.
export function caretAt(view, x, y) {
  const rect = view._iframe.getBoundingClientRect();
  const scale = view._iframeCoordScaleFactor || 1;
  const doc = view._iframeDocument;
  const point = doc.caretPositionFromPoint?.((x-rect.x)/scale,(y-rect.y)/scale);
  if (!point?.offsetNode) return null;
  const range = doc.createRange();
  range.setStart(point.offsetNode,point.offset);
  range.collapse(true);
  return range;
}
