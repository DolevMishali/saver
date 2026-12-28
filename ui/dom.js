// בניית אלמנטים, סימונים ותמונות מוצר. משותף לכל המסכים.
(() => {
  const Sal = globalThis.Sal;
  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
    }
    e.append(...kids.flat().filter((x) => x != null && x !== false));
    return e;
  };
  const money = (n) => `${n.toFixed(2)} ₪`;
  const sum = (n) => h('span', { className: 'sum' }, h('b', {}, n.toFixed(2)), h('i', {}, '₪'));
  // סכום לסל: המספר הגדול הוא תמיד סך הכול לתשלום, ומתחתיו מוצרים ומשלוח בנפרד. כשהמשלוח לא ידוע זה כתוב מעל המספר.
  const bill = (b, ...notes) => [h('span', {}, b.label), sum(b.big), b.total != null && h('dl', { className: 'bill' }, h('div', {}, h('dt', {}, 'מוצרים'), h('dd', {}, money(b.products))), h('div', {}, h('dt', {}, 'משלוח'), h('dd', {}, b.delivery ? money(b.delivery) : 'חינם'))), notes.map((t) => t && h('span', { className: 'small' }, t))].flat();
  const draw = (markup, className) => { const e = h('span', { className }); e.innerHTML = markup; return e; };   // רק סימונים קבועים מהקוד, לא טקסט מהרשת
  const icon = (d, w = 3) => draw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`, 'ic');
  const PLUS = 'M12 5v14M5 12h14', TICK = 'M5 13l5 5L19 7', GEAR = 'M10 4.9L10.3 2.1L13.7 2.1L14 4.9L15.6 5.6L17.8 3.8L20.2 6.2L18.4 8.4L19.1 10L21.9 10.3L21.9 13.7L19.1 14L18.4 15.6L20.2 17.8L17.8 20.2L15.6 18.4L14 19.1L13.7 21.9L10.3 21.9L10 19.1L8.4 18.4L6.2 20.2L3.8 17.8L5.6 15.6L4.9 14L2.1 13.7L2.1 10.3L4.9 10L5.6 8.4L3.8 6.2L6.2 3.8L8.4 5.6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', MIC = 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3';
  // תמונת המוצר מהרשת, או ציור עד שיש תמונה
  const picture = (name, src) => {
    const a = Sal.art(name), drawn = () => draw(a.svg, 'pic');
    const img = src && h('img', { className: 'pic', src, alt: '', onerror: () => img.replaceWith(drawn()) });
    return img || drawn();
  };
  const thumb = (name, src) => h('span', { className: 'thumb', style: `background:${Sal.art(name).bg}` }, picture(name, src));
  const heading = (tag, text) => h(tag, { tabIndex: -1 }, text);
  Sal.ui = { h, money, sum, bill, draw, icon, picture, thumb, heading, PLUS, TICK, MIC, GEAR };
})();
