// One invisible joiner per removed UTF-16 unit keeps Zotero's SDT offsets stable.
export function joinOCR(text) {
  return text.replace(/(?<=\p{L})[ \t]*[|│┃‖¦][ \t]*(?=\p{L})/gu, s => '\u2060'.repeat(s.length))
    .replace(/(?<![\p{L}\p{N}])\p{L}(?:[ \t\u00a0]\p{L}){2,}(?![\p{L}\p{N}])/gu,
      run => run.replace(/\s/g, '\u2060'));
}

export function cleanWords(text, repair = true) {
  return (repair ? joinOCR(text) : text).replace(/[\u2060\u00ad]/g, '')
    .split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
}

export function pageWords(chars, viewport, bounds, rects, repair) {
  let text = '', start = Infinity, end = -1;
  for (const char of chars) {
    if (!char.rect || !char.u || char.ignorable) continue;
    const [l,b,r,t] = char.rect;
    const x = (l+r)/2, y = (t+b)/2;
    if (bounds) {
      const [u,v] = viewport.convertToViewportPoint(x,y);
      const px = u / viewport.width, py = v / viewport.height;
      if (px < bounds[0] || px > bounds[2] || py < bounds[1] || py > bounds[3]) {
        if (text && !text.endsWith(' ')) text += ' ';
        continue;
      }
    }
    if (rects?.some(a => x >= a[0] && x <= a[2] && y >= a[1] && y <= a[3])) {
      start = Math.min(start, text.length);
      end = text.length + char.u.length;
    }
    text += char.u;
    if (char.paragraphBreakAfter || char.lineBreakAfter) text += '\n';
    else if (char.spaceAfter) text += ' ';
  }
  const words = [];
  let first = -1, last = -1;
  for (const match of (repair ? joinOCR(text) : text).matchAll(/\S+/gu)) {
    const word = match[0].replace(/[\u2060\u00ad]/g, '');
    if (!/[\p{L}\p{N}]/u.test(word)) continue;
    if (match.index < end && match.index + match[0].length > start) {
      if (first < 0) first = words.length;
      last = words.length;
    }
    words.push(word);
  }
  return { words, first, last };
}

export class ReadingModeText {
  constructor() { this.roots = new Map(); }
  sync(reader, enabled) {
    const roots = enabled ? [reader._primarySDTView, reader._secondarySDTView]
      .map(view => view?._iframeDocument?.getElementById('sdt-content')).filter(Boolean) : [];
    for (const [root, changes] of this.roots) {
      if (roots.includes(root)) continue;
      for (const [node, original, fixed] of changes) if (node.data === fixed) node.data = original;
      this.roots.delete(root);
    }
    for (const root of roots) {
      if (this.roots.has(root)) continue;
      const changes = [];
      this.roots.set(root, changes);
      for (const span of root.querySelectorAll('[data-text-index]')) {
        let node = span;
        while (node.childNodes?.length === 1) node = node.firstChild;
        if (node.nodeType !== 3) continue;
        const fixed = joinOCR(node.data);
        if (fixed === node.data) continue;
        changes.push([node, node.data, fixed]);
        node.data = fixed;
      }
    }
  }
}
