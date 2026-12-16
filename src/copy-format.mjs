import { colors } from './colors.mjs';

export const copyPref = 'extensions.moteroCompliments.copy';
export const quotes = { de: '„“', en: '“”', fr: '«»', guillemets: '»«', straight: '""', none: '' };
export const fields = ['text', 'quote', 'comment', 'author', 'source', 'title', 'year', 'citationKey',
  'page', 'pageNumber', 'annotationLink', 'itemLink', 'pageLink'];
export const defaultTemplate = '{{quote}} — [{{source}}]({{annotationLink}})';
export const outlineTemplate = '[{{text}}]({{pageLink}})';
export const headingTemplate = '[{{text}}]({{annotationLink}})';

export function templateError(template) {
  const rest = template.replace(/\{\{\s*(\w+)\s*\}\}/g,
    (match, key) => fields.includes(key) ? '' : match);
  return rest.includes('{{') || rest.includes('}}');
}

export function readCopySettings() {
  const result = { enabled: false, quotes: 'de', colorQuotes: {}, templates: { default: defaultTemplate, '#aaaaaa': headingTemplate } };
  let saved;
  try { saved = JSON.parse(Zotero.Prefs.get(copyPref, true) || 'null'); }
  catch { return result; }
  if (!saved) return result;
  if (Object.hasOwn(quotes, saved.quotes)) result.quotes = saved.quotes;
  for (const key of ['default', 'outline', ...Object.keys(colors)]) {
    const style = saved.colorQuotes?.[key];
    if (key !== 'default' && Object.hasOwn(quotes, style)) result.colorQuotes[key] = style;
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
  const outline = type === 'outline';
  if ((!outline && (!['highlight', 'underline'].includes(type) || !id)) || !text?.trim()
    || !Number.isInteger(position?.pageIndex) || position.pageIndex < 0) return null;
  const key = outline ? 'outline' : color?.toLowerCase();
  const template = settings.templates[key] || (outline ? outlineTemplate : settings.templates.default);
  if (!template) return null;
  const [open = '', close = ''] = quotes[settings.colorQuotes?.[key] ?? settings.quotes];
  const page = pageLink(book, position.pageIndex);
  const values = {
    text, quote: open + text + close, comment: annotation.comment || '',
    author: book.author, title: book.title, year: book.year, citationKey: book.citationKey,
    source: book.author || book.title || 'PDF',
    page: annotation.pageLabel || position.pageIndex + 1, pageNumber: position.pageIndex + 1,
    annotationLink: outline ? page : page + '&annotation=' + encodeURIComponent(id), pageLink: page,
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
export function outlineRows(items) {
  const rows = [];
  function collect(nodes) {
    for (const item of nodes || []) {
      rows.push(item);
      if (item.expanded && (item.matched !== false || item.childMatched !== false)) collect(item.items);
    }
  }
  collect(items);
  return rows;
}
