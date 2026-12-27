export function roman(n) {
  let s = '';
  for (const [v, c] of [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
  ]) {
    while (n >= v) {
      s += c;
      n -= v;
    }
  }
  return s;
}
export function sequence(text) {
  if (/^[1-9]\d{0,5}$/.test(text)) return ['D', Number(text)];
  if (/^[ivxlcdm]{1,15}$/i.test(text) && (text === text.toLowerCase() || text === text.toUpperCase())) {
    const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    const chars = [...text.toUpperCase()].map((c) => values[c]);
    const n = chars.reduce((s, v, i) => s + (v < chars[i + 1] ? -v : v), 0);
    if (roman(n) === text.toUpperCase()) return [text === text.toUpperCase() ? 'R' : 'r', n];
  }
}
export function numberRanges(labels) {
  const ranges = [];
  let previous;
  for (const [i, text] of labels.entries()) {
    const [style, start] = sequence(text) || ['', 1];
    if (
      !previous ||
      previous.style !== style ||
      (style ? previous.start + i - previous.index !== start : previous.text !== text)
    ) {
      previous = { index: i, style, start, text };
      ranges.push(previous);
    }
  }
  return ranges;
}
export function applyRange(labels, from, to, style, start) {
  if (
    !['D', 'R', 'r', ''].includes(style) ||
    ![from, to, start].every(Number.isInteger) ||
    from < 1 ||
    from > to ||
    to > labels.length ||
    start < 1 ||
    start + to - from > (style === 'D' || !style ? 999999 : 3999)
  )
    return false;
  for (let i = from; i <= to; i++) {
    const n = start + i - from;
    labels[i - 1] = !style ? '' : style === 'D' ? String(n) : style === 'R' ? roman(n) : roman(n).toLowerCase();
  }
  return true;
}

// Require repeated offsets at the same edge. An isolated page number is
// insufficient evidence. Never extrapolate across an unobserved boundary.
export function inferLabels(pages) {
  const groups = new Map(),
    found = new Map();
  pages.forEach((items, i) => {
    for (const { text, edge, column } of items) {
      const pair = sequence(text);
      if (!pair) continue;
      const [style, n] = pair;
      if (n > Math.max(1500, pages.length + 200) || (n >= 1800 && n <= 2099 && pages.length < 1800)) continue;
      const key = [style, n - i, edge].join(':');
      if (!groups.has(key)) groups.set(key, []);
      const rows = groups.get(key);
      if (rows.at(-1)?.i !== i) rows.push({ i, text, column });
    }
  });
  for (const rows of groups.values()) {
    for (let i = 0; i < rows.length; ) {
      let j = i + 1;
      while (j < rows.length && rows[j].i - rows[j - 1].i <= 3) j++;
      const run = rows.slice(i, j);
      // Mirrored margins are common. Compare each side to its own column.
      const consistent = [0, 1].every((parity) => {
        const xs = run.filter((row) => row.i % 2 === parity && row.column != null).map((row) => row.column);
        return !xs.length || Math.max(...xs) - Math.min(...xs) <= 1;
      });
      if (consistent && j - i >= 3)
        for (const row of run) {
          found.set(row.i, found.has(row.i) && found.get(row.i) !== row.text ? null : row.text);
        }
      i = j;
    }
  }
  return found;
}
