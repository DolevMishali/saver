// בחירת המוצר הכי מתאים מתוך תוצאות החיפוש, וחישוב הכמות.
(() => {
  const Sal = globalThis.Sal;
  const { words, stem, same, key } = Sal.text;
  // גרסאות מיוחדות: יורדות בדירוג אם לא ביקשו אותן במפורש.
  const SPECIAL = ['חריף', 'אורגני', 'אורגנית', 'בייבי', 'נטול', 'ללא', 'דל', 'מועשר', 'סויה', 'שקדים', 'טבעוני', 'לח', 'תחליב', 'סבון', 'חומץ', 'מיובש', 'קפוא', 'קפואים', 'בטעם', 'ממרח', 'רוטב', 'אבקת', 'מיני', 'צילי', 'שוקו', 'לתינוק', 'לכלב', 'לחתול', 'עיזים', 'כבשים'].map(stem);
  const FILLER = new Set(['מארז', 'חבילת', 'ארוז', 'ארוזה', 'ארוזות', 'ארוזים', 'טרי', 'טריה', 'טרייה', 'טריות', 'רמי', 'לוי', 'רמילוי', 'מהדרין', 'בד"צ', 'קרטון', 'שומן'].map(stem));
  // שם של ירק או פרי לבדו: הכוונה לטרי, לא לתבלין או לשימורים.
  const PRODUCE = new Set(['מלפפון', 'עגבנייה', 'פלפל', 'בצל', 'גזר', 'לימון', 'תפוח אדמה', 'תפוח', 'תפוח עץ', 'בננה', 'חסה', 'כרוב', 'חציל', 'קישוא', 'בטטה', 'שום', 'תפוז', 'אבוקדו', 'פטרוזיליה', 'כוסברה', 'שמיר', 'נענע', 'פטריות', 'סלרי', 'ברוקולי', 'כרובית', 'דלעת', 'סלק', 'פלפל אדום', 'פלפל ירוק', 'פלפל צהוב'].map(key));

  function packSize(desc) {
    const m = String(desc ?? '').replace(/[״“”]/g, '"').match(/(\d+(?:\.\d+)?)\s*(ק"ג|קג|גרם|גר|ליטר|מ"ל|מל)/);
    if (!m) return null;
    const big = /^(ק"ג|קג|ליטר)$/.test(m[2]);
    return { value: +m[1] * (big ? 1000 : 1), unit: /^(ליטר|מ"ל|מל)$/.test(m[2]) ? 'ml' : 'g' };
  }
  const packUnits = (desc) => +(String(desc ?? '').match(/^\D{0,4}(\d+)\s*יחידות/)?.[1] ?? 0);

  function score(item, p, rank, remembered) {
    const qRaw = words(item.query), q = qRaw.map(stem);
    const nRaw = words(p.name), n = nRaw.map(stem).filter((w) => !FILLER.has(w) || q.includes(w));
    const hay = [...n, ...words(`${p.brand} ${p.description}`).map(stem)];
    const hit = q.filter((t) => hay.some((h) => same(t, h))).length / (q.length || 1);
    const head = !!n[0] && q.some((t) => same(t, n[0]));
    const extra = n.filter((w) => !q.some((t) => same(t, w)));
    let s = hit * 50 - rank * .6 + (head ? 15 : 0) - Math.min(extra.length, 4) * 2;
    if (!extra.length && hit === 1) s += 22;
    if (qRaw.every((t) => nRaw.includes(t))) s += 4;
    s -= extra.filter((w) => SPECIAL.includes(w)).length * 9;
    if (p.method === 'BY_WEIGHT') s += item.size?.unit === 'g' ? 14 : 8;
    if (p.produce && (/ירק|פיר/.test(item.group ?? '') || PRODUCE.has(key(item.query)))) s += 20;
    if (item.size && p.method === 'BY_UNIT') {
      const ps = packSize(p.unit);
      if (ps && ps.unit === item.size.unit) s += ps.value === item.size.value ? 14 : item.size.value % ps.value === 0 ? 7 : 0;
    }
    if (!p.inStock) s -= 100;
    if (remembered === p.code) s += 200;
    return { score: s, sure: hit === 1 && head && p.inStock };
  }

  function rank(item, products, { cheap = false, remembered = null } = {}) {
    const list = products.map((p, i) => ({ ...p, ...score(item, p, i, remembered) })).sort((a, b) => b.score - a.score);
    const top = list[0];
    if (cheap && top?.sure && top.code !== remembered) {
      const peers = list.filter((p) => p.sure && p.score >= top.score - 14 && p.ppuBase === top.ppuBase && p.ppu > 0);
      const best = peers.sort((a, b) => a.ppu - b.ppu)[0];
      if (best && best.ppu < top.ppu) list.unshift(...list.splice(list.indexOf(best), 1));
    }
    return list;
  }

  function wanted(item, p) {
    const { count, size } = item;
    if (p.method === 'BY_WEIGHT') {
      if (size?.unit === 'g') return { qty: Math.max(.05, +(size.value / 1000 * (count ?? 1)).toFixed(2)), method: 'BY_WEIGHT' };
      if (count) return { qty: count, method: 'BY_UNIT' };
      return { qty: 1, method: 'BY_WEIGHT' };
    }
    if (count) {
      const n = packUnits(p.unit);
      if (!size && n >= 6 && count >= n) return { qty: Math.ceil(count / n), method: p.method, note: `${count} יחידות באריזות של ${n}` };
      return { qty: count, method: p.method };
    }
    const ps = packSize(p.unit);
    if (size && ps && ps.unit === size.unit) return { qty: Math.max(1, Math.ceil(size.value / ps.value - .1)), method: p.method };
    return { qty: 1, method: p.method };
  }
  // קפיצת הכמות. qtyStep של המתאם מחייב רק בשיטת המכירה הראשית של המוצר.
  const fixedStep = (p, method) => method === p.method && p.qtyStep > 0 ? p.qtyStep : null;
  const step = (p, method) => fixedStep(p, method) ?? (method === 'BY_WEIGHT' ? .5 : 1);

  // כמות סופית: { qty, method, note }, לפי שיטות המכירה וקפיצת הכמות של הרשת.
  function quantity(item, p) {
    let r = wanted(item, p);
    if (p.sellBy?.length && !p.sellBy.includes(r.method)) {
      const method = p.sellBy[0], weight = method === 'BY_WEIGHT';
      r = { qty: weight ? (item.count ?? 5) * .2 : item.count ?? 1, method, note: weight ? 'נמכר לפי משקל. חישבתי 200 גרם ליחידה.' : 'נמכר לפי יחידות בלבד. בדקו את הכמות.' };
    }
    const s = fixedStep(p, r.method);
    return s ? { ...r, qty: +(Math.max(1, Math.ceil(r.qty / s - 1e-6)) * s).toFixed(3) } : r;
  }
  Sal.matcher = { rank, quantity, step, packSize, key };
})();
