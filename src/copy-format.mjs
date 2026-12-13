export const copyPref = 'extensions.moteroCompliments.copy';
export const colors = {
  '#ffd400': ['Gelb', 'Yellow'], '#ff6666': ['Rot', 'Red'], '#5fb236': ['Grün', 'Green'],
  '#2ea8e5': ['Blau', 'Blue'], '#a28ae5': ['Violett', 'Purple'], '#e56eee': ['Magenta', 'Magenta'],
  '#f19837': ['Orange', 'Orange'], '#aaaaaa': ['Grau', 'Gray']
};
export const quotes = { de: '„“', en: '“”', fr: '«»', guillemets: '»«', straight: '""', none: '' };
export const fields = ['text', 'quote', 'comment', 'author', 'source', 'title', 'year', 'citationKey',
  'page', 'pageNumber', 'annotationLink', 'itemLink', 'pageLink'];
export const defaultTemplate = '{{quote}} — [{{source}}]({{annotationLink}})';
export const headingTemplate = '[{{text}}]({{annotationLink}})';

export function templateError(template) {
  const rest = template.replace(/\{\{\s*(\w+)\s*\}\}/g,
    (match, key) => fields.includes(key) ? '' : match);
  return rest.includes('{{') || rest.includes('}}');
}

export function readCopySettings() {
  const result = { enabled: false, quotes: 'de', templates: { default: defaultTemplate, '#aaaaaa': headingTemplate } };
  let saved;
  try { saved = JSON.parse(Zotero.Prefs.get(copyPref, true) || 'null'); }
  catch { return result; }
  if (!saved) return result;
  if (Object.hasOwn(quotes, saved.quotes)) result.quotes = saved.quotes;
  for (const key of ['default', ...Object.keys(colors)]) {
    const value = saved.templates?.[key];
    if (typeof value === 'string' && !templateError(value)) result.templates[key] = value;
  }
  result.enabled = saved.enabled === true;
  return result;
}

export function markdownLabel(text) {
  return text.replace(/\s*[\r\n]+\s*/g, ' ').replace(/[\\[\]*_~`<>]/g, '\\$&');
}

export function pageLink(book, index) {
  return 'zotero://open-pdf/' + book.library + '/items/' + book.attachmentKey + '?page=' + (index + 1);
}

export function formatAnnotation(annotation, book, settings) {
  const { type, text, id, color, position } = annotation;
  if (!['highlight', 'underline'].includes(type) || !text?.trim() || !id
    || !Number.isInteger(position?.pageIndex) || position.pageIndex < 0) return null;
  const template = settings.templates[color?.toLowerCase()] || settings.templates.default;
  if (!template) return null;
  const [open = '', close = ''] = quotes[settings.quotes];
  const page = pageLink(book, position.pageIndex);
  const values = {
    text, quote: open + text + close, comment: annotation.comment || '',
    author: book.author, title: book.title, year: book.year, citationKey: book.citationKey,
    source: book.author || book.title || 'PDF',
    page: annotation.pageLabel || position.pageIndex + 1, pageNumber: position.pageIndex + 1,
    annotationLink: page + '&annotation=' + encodeURIComponent(id), pageLink: page,
    itemLink: 'zotero://select/' + book.library + '/items/' + book.itemKey
  };
  // Only process the template. Text from the PDF can itself contain placeholders.
  const formatted = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key, index) => {
    const value = String(values[key] ?? '');
    const inLabel = template.lastIndexOf('[', index) > template.lastIndexOf(']', index);
    return inLabel ? markdownLabel(value) : value;
  });
  return formatted.trim() ? formatted : null;
}

// Reader numbers expanded nodes depth-first, counting even filtered-out siblings.
export function outlineEntry(items, id) {
  let index = 0;
  function find(nodes) {
    for (const item of nodes || []) {
      if (index++ === id) return item;
      if (item.expanded && (item.matched !== false || item.childMatched !== false)) {
        const child = find(item.items);
        if (child) return child;
      }
    }
  }
  return find(items);
}
