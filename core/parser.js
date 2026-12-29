// טקסט חופשי -> [{ query, count, size:{value,unit}, group }]
(() => {
  const Sal = globalThis.Sal;
  const { clean } = Sal.text;
  const GROUPS = ['ירקות', 'פירות', 'פירות וירקות', 'ירקות ופירות', 'מוצרי חלב', 'חלבי', 'בשר', 'ניקיון', 'חומרי ניקוי', 'טואלטיקה', 'שימורים', 'קפואים', 'מאפים', 'חטיפים', 'שתייה', 'תבלינים', 'פארם', 'יבשים'];
  // תיאורים שנצמדים למילה שלפניהם: "פלפל אדום מלפפון" הם שני מוצרים, לא שלושה.
  const ADJ = new Set(['אדום', 'אדומה', 'ירוק', 'ירוקה', 'צהוב', 'צהובה', 'כתום', 'לבן', 'לבנה', 'סגול', 'שחור', 'חריף', 'חריפה', 'מתוק', 'מתוקה', 'שרי', 'בייבי', 'אורגני', 'טרי', 'טרייה', 'קפוא', 'קטן', 'גדול', 'יבש', 'יבשה', 'מגי', 'תמר']);
  const NUM = { 'אחד': 1, 'אחת': 1, 'שני': 2, 'שתי': 2, 'שניים': 2, 'שתיים': 2, 'שלוש': 3, 'שלושה': 3, 'ארבע': 4, 'ארבעה': 4, 'חמש': 5, 'חמישה': 5, 'שש': 6, 'שישה': 6, 'שבע': 7, 'שבעה': 7, 'שמונה': 8, 'תשע': 9, 'תשעה': 9, 'עשר': 10, 'עשרה': 10, 'תריסר': 12 };
  /** @type {any[][]} */ const UNIT = [
    [/^(?:ק"ג|קג|קילו|קילוגרם|קילוגרמים|kg)$/, 'g', 1000],
    [/^(?:גרם|גר|גר'|ג'|gr?)$/, 'g', 1],
    [/^(?:ליטר|ליטרים|ל')$/, 'ml', 1000],
    [/^(?:מ"ל|מל|ml)$/, 'ml', 1]
  ];
  const CONTAINER = /^(?:חבילה|חבילת|חבילות|חפיסה|חפיסת|חפיסות|בקבוק|בקבוקי|בקבוקים|קרטון|קרטוני|קרטונים|שקית|שקיות|קופסה|קופסת|קופסאות|קופסות|פחית|פחיות|גביע|גביעי|גביעים|מיכל|מיכלי|מיכלים|תבנית|תבניות|כיכר|כיכרות|צרור|צרורות|ראש|ראשי|יחידה|יחידות|יח'|יח|מארז|מארזים|מארזי|צנצנת|צנצנות)$/;
  const BAGS = /^(?:זבל|אשפה|סנדוויץ'?|סנדוויצ'ים|אוכל|הקפאה|ואקום|אחסון|קרח|תה)$/;   // "שקיות אשפה" הן המוצר, לא אריזה שלו
  const unitOf = (w) => { const u = UNIT.find(([re]) => re.test(w)); return u && { unit: u[1], mul: u[2] }; };
  const numOf = (w) => /^\d+(?:\.\d+)?$/.test(w) ? +w : /^\d+\/[1-9]\d*$/.test(w) ? w.split('/').reduce((a, b) => a / b) : w === 'חצי' ? .5 : w === 'רבע' ? .25 : NUM[w] ?? null;

  function splitTop(s) {            // פסיקים שמחוץ לסוגריים
    const out = []; let d = 0, cur = '';
    for (const c of s) {
      if (c === '(') d++; if (c === ')') d = Math.max(0, d - 1);
      if (!d && /[,;،]/.test(c)) { out.push(cur); cur = ''; } else cur += c;
    }
    return [...out, cur];
  }
  function splitGroup(s) {
    if (/[,;/]/.test(s)) return s.split(/[,;/]/).flatMap(splitAnd);
    const ws = s.split(' ').filter(Boolean);
    if (ws.some((w) => numOf(w) !== null || unitOf(w))) return splitAnd(s);
    const out = [];
    for (const w of ws) (out.length && ADJ.has(w)) ? out[out.length - 1] += ' ' + w : out.push(w);
    return out.map((w, i) => i === out.length - 1 && i ? dropAnd(w) : w);
  }
  const AND_KEEP = /^(?:וופל|ופל|וודקה|ודקה|ויסקי|וניל|ורד|ויטמין)/;
  const dropAnd = (s) => AND_KEEP.test(s) ? s : s.replace(/^ו(?=[\u05D0-\u05EA]{3,})/, '').replace(/^ו-?\s*(?=\d)/, '');
  const splitAnd = (s) => s.split(/\s+(?=ו[\u05D0-\u05EA]{3,})/).map((p) => clean(p))
    .flatMap((p, i, a) => i && dropAnd(p) === p ? (a[i - 1] += ' ' + p, []) : [dropAnd(p)]);

  function item(raw, group) {
    let s = clean(raw).replace(/^[-*•·\u2022[\]✓\s]+|[.!\s]+$/g, '').replace(/^\d+[.)]\s+/, '')
      .replace(/(\d)\s*(?:אחוז(?:ים)?|%)(?=\s|$)/g, '$1%')   // כך זה יוצא מהכתבה קולית
      .replace(/(\d)\s*(ק"ג|קג|גרם|גר'?|ליטר|מ"ל|מל)(?=\s|$)/g, '$1 $2');
    s = s.replace(/^(?:אני\s+)?(?:רוצה|צריך|צריכה|תוסיף|תוסיפי)\s+(?:לקנות\s+)?/, '').replace(/^גם\s+/, '');
    let count = null, size = null;
    s = s.replace(/(?:^|\s)[x×*]\s*([1-9]\d*)(?=\s|$)|(?:^|\s)([1-9]\d*)\s*[x×*](?=\s|$)/i, (_, a, b) => { count = +(a ?? b); return ' '; });
    const ws = s.split(' ').filter(Boolean), keep = [];
    for (let i = 0; i < ws.length; i++) {
      const n = numOf(ws[i]), next = ws[i + 1], u = next && unitOf(next);
      if (n !== null && u) { size = { value: n * u.mul, unit: u.unit }; i++; if (ws[i + 1] === 'וחצי') { size.value += u.mul / 2; i++; } continue; }
      if (n >= 2 && Number.isInteger(n) && /^גליל(?:ים|י)?$/.test(next ?? '') && ws.length > 2 && !size) { size = { value: n, unit: 'pcs' }; i++; continue; }   // "נייר טואלט 32 גלילים"
      const only = unitOf(ws[i]);
      if (only && ws.length > 1 && size === null) { size = { value: only.mul, unit: only.unit }; if (ws[i + 1] === 'וחצי') { size.value *= 1.5; i++; } continue; }
      const edge = keep.length === 0 || i === ws.length - 1 || CONTAINER.test(next ?? '');
      if (n !== null && n >= 1 && Number.isInteger(n) && count === null && edge && ws.length > 1 && !/^(?:מידה|גודל|מספר)$/.test(ws[i - 1] ?? '')) { count = n; continue; }
      if (CONTAINER.test(ws[i]) && !BAGS.test(next ?? '') && (keep.length === 0 ? i < ws.length - 1 : i === ws.length - 1)) { count ??= 1; continue; }
      keep.push(ws[i]);
    }
    const query = keep.join(' ');
    return query ? { query, count, size, group: group ?? null } : null;
  }

  function parse(text) {
    const out = [], push = (s, g) => { const base = s.replace(/\s+כמו בפעם הקודמת$/, ''); const it = item(base, g); if (it) out.push(base === s ? it : { ...it, repeat: true }); };
    let group = null;
    for (const rawLine of String(text).split(/\n+/)) {
      const line = clean(rawLine.replace(/(\d),(\d)/g, '$1.$2').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, ''));
      if (!line) continue;
      const colon = line.match(/^([^:,()]+):\s*(.*)$/);
      if (colon && !colon[2] && GROUPS.includes(clean(colon[1]))) { group = clean(colon[1]); continue; }   // כותרת כמו "ירקות:" חלה גם על השורות הבאות
      if (colon) { splitGroup(colon[2]).forEach((s) => push(s, clean(colon[1]))); continue; }
      const parts = splitTop(line).map(clean).filter(Boolean);
      const many = parts.length > 1 || /\(/.test(line);
      for (const part of parts) {
        const m = part.match(/^([^()]*)\(([^()]*)\)?\s*(.*)$/);
        if (!m) { (many ? splitAnd(part) : [part]).forEach((s) => push(s, group)); continue; }
        const head = dropAnd(clean(m[1])), inner = clean(m[2]);
        const isGroup = GROUPS.includes(head);
        if (isGroup) splitGroup(inner).forEach((s) => push(s, head));
        else if (/[,;/]/.test(inner)) splitGroup(inner).forEach((s) => push(`${head} ${s}`, group));   // גבינה (צהובה, לבנה)
        else push(`${head} ${inner}`, group);
        if (m[3]) splitAnd(dropAnd(m[3])).forEach((s) => push(s));
      }
    }
    return out;
  }
  // הכמות של פריט כמו שהיא מוצגת, והפריט כטקסט ש-parse קורא בחזרה לאותו דבר
  const sizeText = (size) => (size.unit === 'pcs' ? `${size.value} ${Sal.like?.PLURAL[size.piece ?? 'גליל'] ?? 'גלילים'}` : size.unit === 'g' ? (size.value >= 1000 ? `${size.value / 1000} ק"ג` : `${size.value} גרם`) : size.value >= 1000 ? `${size.value / 1000} ליטר` : `${size.value} מ"ל`);
  const asText = ({ count, size, query }) => [count > 1 ? count : null, size && sizeText(size), query].filter(Boolean).join(' ');
  const amountText = ({ count, size }) => [count > 1 && count, size && sizeText(size)].filter(Boolean).join(' × ');
  Sal.parser = { parse, asText, amountText, unitOf, isContainer: (w) => CONTAINER.test(w) };
})();
