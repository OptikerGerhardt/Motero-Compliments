import { getReadingBounds, getReadingMarginalia, getReadingTextBounds } from './vendor/motero/reading-layout.mjs';
import { compactReadingImage } from './vendor/motero/reading-image.mjs';

function union(bounds, rects) {
  return rects.reduce((a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]),
    Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b], bounds);
}

// Separate detached prose from line/edition markers. Require a solid body
// column so that short headings, footnotes and multi-column pages survive.
export function sideNotes(lines, refs) {
  const body = lines.filter(l => !l.vertical && !l.sideCandidate && l.text.length > 30
    && l.rect[2] - l.rect[0] > .36 && l.rect[1] > .1 && l.rect[3] < .91);
  if (body.length < 3) return [];
  const left = Math.min(...body.map(l => l.rect[0])), right = Math.max(...body.map(l => l.rect[2]));
  const top = Math.min(...body.map(l => l.rect[1])), bottom = Math.max(...body.map(l => l.rect[3]));
  const markers = new Set(refs);
  return lines.filter(({ text, rect: r }) => !markers.has(r) && /\p{L}{2}/u.test(text)
    && r[3] >= top && r[1] <= bottom && (r[2] < left - .012 || r[0] > right + .012)).map(l => l.rect);
}

export function policyBounds(image, lines, model, index, options, ink = null) {
  const refs = getReadingMarginalia(lines, model, index);
  const notes = sideNotes(lines, refs);
  const omit = [...(options.includeReferences ? [] : refs), ...(options.includeMarginalia ? [] : notes)];
  if (!image) {
    const ignored = new Set(omit);
    const kept = lines.filter(line => !ignored.has(line.rect));
    const bounds = getReadingTextBounds(kept, model, index, { includeMarginalia: options.includeMarginalia });
    return options.includeReferences ? union(bounds, refs) : bounds;
  }
  let pixels = image;
  // Keep ordinary side notes without retaining the independently excluded
  // edition/line-reference column. Do not modify the cached source image.
  if (omit.length) {
    const compact = compactReadingImage(image);
    pixels = { ...compact, data: compact.data.slice(), red: compact.red?.slice() };
    for (const r of omit) {
      const x0 = Math.max(0, Math.floor(r[0] * pixels.width) - 2);
      const x1 = Math.min(pixels.width, Math.ceil(r[2] * pixels.width) + 2);
      for (let y = Math.max(0, Math.floor(r[1] * pixels.height) - 2);
        y < Math.min(pixels.height, Math.ceil(r[3] * pixels.height) + 2); y++) {
        pixels.data.fill(255, y * pixels.width + x0, y * pixels.width + x1);
        pixels.red?.fill(255, y * pixels.width + x0, y * pixels.width + x1);
      }
    }
  }
  let bounds = getReadingBounds(pixels, lines.filter(l => !omit.includes(l.rect)), model, index, { includeMarginalia: options.includeMarginalia });
  // Crop to Margin's modal-paper detector provides a conservative fallback for
  // text-bearing tinted pages where Motero otherwise sees ink over all paper.
  if ((!bounds || bounds[2] - bounds[0] > .985 && bounds[3] - bounds[1] > .985)
      && ink?.background >= 160 && ink.backgroundShare > .45 && lines.length > 3
      && !omit.length) {
    const measured = [Math.min(.3, Math.max(0, ink.x0 / image.width - .005)),
      Math.min(.3, Math.max(0, ink.y0 / image.height - .005)),
      Math.max(.7, Math.min(1, ink.x1 / image.width + .005)),
      Math.max(.7, Math.min(1, ink.y1 / image.height + .005))];
    bounds = union(measured, lines.map(line => line.rect));
  }
  if (options.includeReferences) bounds = union(bounds, refs);
  if (options.includeMarginalia) bounds = union(bounds, notes);
  return bounds;
}

export function constrainReadingFrame(actual, resolved, references, includeReferences) {
  if (!actual) return resolved;
  if (resolved[2] - resolved[0] > (actual[2] - actual[0]) * 1.25) return actual;
  const result = [...resolved];
  if (!includeReferences) {
    // Stable document widths must not bring excluded reference columns back.
    if (references.some(r => r[2] <= actual[0] + .004)) result[0] = Math.max(result[0], actual[0]);
    if (references.some(r => r[0] >= actual[2] - .004)) result[2] = Math.min(result[2], actual[2]);
  }
  return result;
}
