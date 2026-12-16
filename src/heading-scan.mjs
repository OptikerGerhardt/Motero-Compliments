// Work in PDF points so sparse chapter pages can borrow the document's
// typical text size even if their page dimensions differ from body pages.
function median(values) {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}

function runningTitle(text) {
  if (numbering(text)) return text.toLowerCase();
  return text.toLowerCase().replace(/^\d+\s+|\s+\d+$/g, '').trim();
}

function numbering(text) {
  const match = text.match(/^(\d{1,3}(?:\.\d{1,3}){0,5})\.?\s+(?=\p{L})/u);
  if (match) return match[1].split('.').length;
  if (/^(?:kapitel|chapter|teil|part|anhang|appendix|abschnitt)\s+[\divxlcdm]+\b/iu.test(text)
    || /^(?:§\s*\d+|[IVXLCDM]+[.:]?\s+\p{Lu})/u.test(text)) return 1;
  return 0;
}

export class HeadingScan {
  pages = [];
  headers = new Map();

  add(lines, pageIndex, viewport) {
    const rows = lines.filter(line => !line.vertical && !line.sideCandidate && line.text.trim());
    const central = rows.filter(line => line.rect[1] > .10 && line.rect[3] < .90);
    let body = central.filter(line => line.text.length >= 32);
    // Narrow columns and large-print books often have no 32-character lines.
    if (body.length < 3 && central.length >= 6) {
      body = central.filter(line => line.text.length >= 10 && !numbering(line.text));
    }
    const size = line => (line.rect[3] - line.rect[1]) * viewport.height;
    const fonts = new Map();
    for (const line of body) {
      if (line.font) fonts.set(line.font, (fonts.get(line.font) || 0) + line.text.length);
    }
    const bodyFont = [...fonts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const normal = body.length >= 3 ? median(body.map(size)) : null;
    const candidates = [];
    const contentsPage = rows.filter(line => /(?:\.{2,}|…+)\s*\d+$/.test(line.text)).length >= 3;
    const tabulated = rows.filter(line => /\p{L}.*\s+\d{1,4}\s*$/u.test(line.text)).length;
    if (contentsPage || (tabulated >= 4 && tabulated >= rows.length * .55)) return;
    // Only keep small, plain records across pages, never the PDF.js viewport.
    for (const [index, line] of rows.entries()) {
      const [left, top, right, bottom] = line.rect;
      const text = line.text.replace(/\s+/g, ' ').trim();
      const height = size(line);
      if (height <= 0 || bottom > .92 || text.length > 150 || !/\p{L}/u.test(text)
        || /(?:\.{2,}|…+)\s*\d+$|^(?:abb\.|fig\.|figure|table|tabelle|abbildung)\s*\d/i.test(text)) continue;
      const before = (top - (rows[index - 1]?.rect[3] ?? 0)) * viewport.height;
      const after = ((rows[index + 1]?.rect[1] ?? 1) - bottom) * viewport.height;
      const different = !!(bodyFont && line.font && line.font !== bodyFont);
      const depth = numbering(text);
      const caps = /\p{Lu}{3}/u.test(text) && !/\p{Ll}/u.test(text);
      const centered = Math.abs((left + right) / 2 - .5) < .035 && right - left < .55
        && before > height && after > height * .6 && !/[.!?,;]$/.test(text);
      if (normal && height < normal * 1.10 && !depth && !different && !caps && !centered) continue;
      const header = top < .14 || bottom > .86 ? runningTitle(text) : null;
      if (header) {
        const repeated = this.headers.get(header);
        if (!repeated) this.headers.set(header, { pageIndex, height });
        else if (repeated.pageIndex !== pageIndex) {
          repeated.repeated = true;
          repeated.height = Math.min(height, repeated.height);
        }
      }
      const [x, y] = viewport.convertToPdfPoint(left * viewport.width, top * viewport.height);
      candidates.push({ text, x, y, height, before, after, depth, different, caps, centered, header,
        index, left, center: (left + right) / 2 });
    }
    this.pages.push({ candidates, pageIndex, normal });
  }

  entries(limit) {
    const typical = median(this.pages.map(page => page.normal).filter(Boolean));
    const entries = [];
    for (const { candidates, pageIndex, normal } of this.pages) {
      let previous;
      for (const row of candidates) {
        const { text, height, depth, x, y } = row;
        const header = this.headers.get(row.header);
        if (header?.repeated && height <= header.height * 1.05) continue;
        const body = normal || typical;
        const ratio = height / (body || height);
        const separated = row.before > height * .8 || row.after > height * .8;
        const styled = row.different || row.caps || row.centered || ratio >= 1.10;
        if (ratio < .90 || (ratio < 1.3 && /[.,;]$/.test(text))) continue;
        if (!depth && previous && previous.index + 1 === row.index && row.before < height * .65
          && Math.abs(previous.height - height) < height * .06 && (ratio >= 1.10 || (previous.different && row.different))
          && (Math.abs(previous.left - row.left) < .02 || Math.abs(previous.center - row.center) < .02)
          && entries.at(-1).title.length + text.length < 240) {
          entries.at(-1).title += ' ' + text;
          previous = row;
          continue;
        }
        const numbered = depth && (styled || (separated && (depth > 1 || row.before > height * 1.3)));
        if (!numbered && ratio < 1.25 && /[.!?]$/.test(text)) continue;
        if (!numbered && ratio < 1.32 && !(styled && separated && text.length <= 110)) continue;
        entries.push({ title: text, pageIndex, x, y, level: depth || (ratio >= 1.45 ? 1 : 2) });
        previous = row;
        if (entries.length >= limit) return entries;
      }
    }
    return entries;
  }
}
