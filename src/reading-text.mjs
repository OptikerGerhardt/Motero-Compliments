// One invisible joiner per removed UTF-16 unit keeps Zotero's SDT offsets stable.
export function joinOCR(text, known) {
  // Mixed fragments need word evidence. Never cross punctuation or a line.
  if (known && /(?:^|\s)\p{L}{1,3}(?=\s|$|\p{P})/u.test(text)) {
    const parts = [...text.matchAll(/\p{L}+/gu)];
    let result = '', offset = 0;
    for (let i = 0; i < parts.length; i++) {
      const first = parts[i];
      if (first[0].length > 6) continue;
      let word = first[0], singles = Number(word.length === 1), last = i;
      for (let j = i + 1; j < Math.min(parts.length, i + 15); j++) {
        const part = parts[j], prev = parts[j-1];
        const gap = text.slice(prev.index + prev[0].length, part.index);
        if (!/^[ \t\u00a0]{1,2}$/.test(gap) || !/^\p{Ll}{1,5}$/u.test(part[0])) break;
        word += part[0];
        singles += Number(part[0].length === 1);
        if (j >= i + 2 && (singles >= 2 || j >= i + 3 && word.length <= 3 * (j-i+1))
          && word.length >= 5 && known(word)) last = j;
      }
      if (last === i) continue;
      result += text.slice(offset, first.index);
      offset = parts[last].index + parts[last][0].length;
      result += text.slice(first.index, offset).replace(/\s/g, '\u2060');
      i = last;
    }
    text = result + text.slice(offset);
  }
  return text.replace(/(?<=\p{L})[ \t]*[|│┃‖¦][ \t]*(?=\p{L})/gu, s => '\u2060'.repeat(s.length))
    .replace(/(?<![\p{L}\p{N}])\p{L}(?:[ \t\u00a0]\p{L}){2,}(?![\p{L}\p{N}])/gu,
      run => run.replace(/\s/g, '\u2060'));
}

export function cleanWords(text, repair = true, known) {
  return (repair ? joinOCR(text, known) : text).replace(/[\u2060\u00ad]/g, '')
    .split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
}

export function pageWords(chars, viewport, bounds, rects, repair, known, trace) {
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
    if(trace)trace.nodes.push({start:text.length,end:text.length+char.u.length,rect:Array.from(char.rect)});
    text += char.u;
    if (char.paragraphBreakAfter) text += '\n\n';
    else if (char.lineBreakAfter) text += '\n';
    else if (char.spaceAfter) text += ' ';
  }
  if(trace && trace.nodes.length>80){
    // Use the physical glyph height only on text-rich pages. Never discard
    // a selected heading or shift the offsets into the original characters.
    const sizes=trace.nodes.map(n=>n.rect[3]-n.rect[1]).filter(h=>h>0).sort((a,b)=>a-b);
    const median=sizes[Math.floor(sizes.length/2)];
    let cursor=0;
    for(const line of text.matchAll(/[^\n]+/gu)){
      const until=line.index+line[0].length;
      let total=0,large=0;
      while(cursor<trace.nodes.length && trace.nodes[cursor].start<until){
        const {rect}=trace.nodes[cursor++];
        if(rect[3]-rect[1]>median*1.35)large++;
        total++;
      }
      if(!total || large<total*.8 || line[0].length>140)continue;
      if(trace.skip && !(line.index<end && until>start)){
        text=text.slice(0,line.index)+' '.repeat(line[0].length)+text.slice(until);
      }else{
        const last=line[0].match(/\S+(?=\s*$)/u);
        if(last)trace.headings.add(line.index+last.index);
      }
    }
  }
  return textWords(text,start,end,repair,known,trace);
}

export function textWords(text,start,end,repair,known,trace) {
  const words = [];
  let first = -1, last = -1;
  for (const match of (repair ? joinOCR(text, known) : text).matchAll(/\S+/gu)) {
    const word = match[0].replace(/[\u2060\u00ad]/g, '');
    if (!/[\p{L}\p{N}]/u.test(word)) continue;
    if (match.index < end && match.index + match[0].length > start) {
      if (first < 0) first = words.length;
      last = words.length;
    }
    if(trace){
      const previous=trace.tokens.at(-1);
      const gap=text.slice(previous?.end||0,match.index);
      if(previous && (previous.heading || /\n\s*\n/u.test(gap))) trace.breaks[words.length-1]=previous.heading?'heading':'paragraph';
      const heading=trace.headings.has(match.index);
      trace.tokens.push({start:match.index,end:match.index+match[0].length,heading});
    }
    words.push(word);
  }
  return { words, first, last };
}

export class ReadingModeText {
  constructor() { this.roots = new Map(); }
  sync(reader, enabled, known) {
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
        const fixed = joinOCR(node.data, known);
        if (fixed === node.data) continue;
        changes.push([node, node.data, fixed]);
        node.data = fixed;
      }
    }
  }
}
