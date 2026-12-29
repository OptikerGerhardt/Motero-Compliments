// Native-sized 20-unit controls: 1.25-unit strokes and the same optical bounds
// as Zotero's neighbouring 20px icons. Width-fit uses Zotero Reader's artwork.
const WIDTH = 'M17.75 4.25H2.25V15.75H17.75ZM2.25 3C1.55964 3 1 3.55964 1 4.25V15.75C1 16.4404 1.55964 17 2.25 17H17.75C18.4404 17 19 16.4404 19 15.75V4.25C19 3.55964 18.4404 3 17.75 3ZM5.50898 10.625L7.00009 12.1161L6.11621 13L3.11621 10L6.11621 7L7.00009 7.88388L5.50898 9.375H9V10.625ZM11 10.625H14.4911L13 12.1161L13.8839 13L16.8839 10L13.8839 7L13 7.88388L14.4911 9.375H11Z';
export function icon(doc, name) {
  const ns = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({ width: 20, height: 20, viewBox: '0 0 20 20', 'aria-hidden': true })) svg.setAttribute(key, value);
  const path = (d, fill = 'none', transform) => {
    const node = doc.createElementNS(ns, 'path'); node.setAttribute('d', d); node.setAttribute('fill', fill);
    if (fill === 'none') { node.setAttribute('stroke', 'currentColor'); node.setAttribute('stroke-width', '1.25'); node.setAttribute('stroke-linejoin', 'round'); }
    else node.setAttribute('fill-rule', 'evenodd');
    if (transform) node.setAttribute('transform', transform);
    svg.append(node);
  };
  if (name === 'plus') path('M3 10H17M10 3V17');
  else if (name === 'filter') path('M2 4H18L12 11V15L8 17V11Z');
  else if (name === 'gear') path('M8 2h4l.5 2 1.5.8 2-.5 2 3.4-1.6 1.5v1.6l1.6 1.5-2 3.4-2-.5-1.5.8-.5 2H8l-.5-2-1.5-.8-2 .5-2-3.4 1.6-1.5V9.2L2 7.7l2-3.4 2 .5L7.5 4ZM13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z');
  else if (name === 'tag') path('M2.5 3.75q0-1.25 1.25-1.25h6L17.5 10.25q.75.75 0 1.5l-5.75 5.75q-.75.75-1.5 0L2.5 9.75ZM7.9 6.5a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0Z');
  else if (name === 'pin') path('M10 2l8 8-3 1-4 4-1 3-8-8 3-1 4-4zM6 14l-4 4');
  else if (name === 'close') path('M4 4l12 12M4 16 16 4');
  else if (name === 'collapse') path('M5 3l5 5 5-5M5 17l5-5 5 5');
  else if (name === 'expand') path('M5 7l5-5 5 5M5 13l5 5 5-5');
  else if (name === 'chevron') path('m7 4 6 6-6 6');
  else if (name === 'width' || name === 'height') path(WIDTH, 'currentColor', name === 'height' ? 'rotate(90 10 10)' : undefined);
  else if (name === 'automatic') {
    path('M2.625 7V2.625H7M13 2.625h4.375V7M17.375 13v4.375H13M7 17.375H2.625V13');
    path('m10 5 1.4 3.6L15 10l-3.6 1.4L10 15l-1.4-3.6L5 10l3.6-1.4Z');
  }
  else if (name === 'manual') path('M3 3h14v14H3ZM2 2h2v2H2ZM16 2h2v2h-2ZM16 16h2v2h-2ZM2 16h2v2H2Z');
  else if (name === 'page') { path('M5 2.625h10v14.75H5ZM2 6V2h4M14 2h4v4M18 14v4h-4M6 18H2v-4'); }
  else if (name === 'off') path('M4 2.625h12v14.75H4ZM7 6h6M7 9h6M7 12h4');
  else if (name === 'include' || name === 'exclude') {
    path('M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10Zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z');
    if (name === 'exclude') path('M3 3l14 14');
  }
  else if (name === 'search') path('M12.75 7.5C12.75 10.3995 10.3995 12.75 7.5 12.75C4.60051 12.75 2.25 10.3995 2.25 7.5C2.25 4.60051 4.60051 2.25 7.5 2.25C10.3995 2.25 12.75 4.60051 12.75 7.5ZM11.6331 12.5169C10.5097 13.4435 9.06986 14 7.5 14C3.91015 14 1 11.0899 1 7.5C1 3.91015 3.91015 1 7.5 1C11.0899 1 14 3.91015 14 7.5C14 9.06984 13.4435 10.5097 12.517 11.6331L19 18.1161L18.1162 19L11.6331 12.5169Z', 'currentColor');
  else if (name === 'highlight') path('M2 2H14V14H2V2ZM1 1H2H14H15V2V14V15H14H2H1V14V2V1ZM13 13L8.75 3H7.25L3 13H4.62985L5.90485 10H10.0952L11.3702 13H13ZM8 5.07023L6.32985 9H9.67015L8 5.07023Z', 'currentColor', 'scale(1.25)');
  else if (name === 'underline') path('M13 13L8.75 3H7.25L3 13H4.62985L5.90485 10H10.0952L11.3702 13H13ZM8 5.07023L6.32985 9H9.67015L8 5.07023ZM15 15V14H1V15H15Z', 'currentColor', 'scale(1.25)');
  else if (name === 'delete') path('M3 3H17V17H3ZM7 7L13 13M13 7L7 13');
  else if (name === 'clear') path('M5 5l10 10M15 5 5 15');
  else throw Error('Unknown reader icon: ' + name);
  return svg;
}
