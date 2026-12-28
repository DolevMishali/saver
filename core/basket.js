// סכום משוער לסל, והשוואה בין רשתות.
(() => {
  const Sal = globalThis.Sal;
  // מחיר BY_PACKAGE מוצג לק"ג, ומוצר במשקל שנקנה ביחידות נשקל רק בחנות: שניהם מחוץ לסכום.
  const priced = (r) => r.pick.price != null && (r.pick.method === 'BY_UNIT' || r.method === 'BY_WEIGHT');

  function total(rows) {
    const on = rows.filter((r) => r?.on && r.pick), known = on.filter(priced);
    return {
      sum: +known.reduce((a, r) => a + r.pick.price * r.qty, 0).toFixed(2),
      count: on.length,
      unpriced: on.length - known.length,
      missing: rows.filter((r) => !r?.pick || !r.pick.inStock).length
    };
  }
  // baskets: [{ id, name, rows }]. הפער מחושב רק בין סלים שלמים, כדי שסל חסר לא ייראה זול.
  function compare(baskets) {
    const list = baskets.map(({ id, name, rows }) => {
      const t = total(rows);
      return { id, name, ...t, complete: t.count > 0 && !t.missing && !t.unpriced };
    });
    const full = list.filter((b) => b.complete);
    const min = full.length > 1 ? Math.min(...full.map((b) => b.sum)) : null;
    return list.map((b) => ({ ...b, diff: min != null && b.complete ? +(b.sum - min).toFixed(2) : null }));
  }
  // פריטים שבהם גודל האריזה (או מספר היחידות בה) שונה בין הרשתות: המחירים שלהם לא בני השוואה.
  function uneven(lists) {
    const seen = new Map(), out = new Set(), twins = new Map();
    const amount = (r) => { if (r.method === 'BY_WEIGHT') return Math.round(r.qty * 1000) + 'g'; const s = Sal.matcher.packSize(r.pick.unit), n = String(r.pick.unit).match(/(\d+)\s*יחידות/); return s ? s.value * r.qty + s.unit : n ? n[1] * r.qty + 'u' : null; };
    for (const rows of lists) for (const r of rows) {
      if (!r.on || !r.pick) continue;
      const q = r.item.query, first = twins.get(q); if (!first) twins.set(q, r);
      if (first && Sal.barcode.same(first.pick, r.pick)) { if (first.qty !== r.qty) out.add(q); continue; }   // אותו ברקוד הוא אותה אריזה, גם כשהרשתות כותבות את הגודל אחרת
      const a = amount(r); if (!a) continue;
      if (seen.has(q) && seen.get(q) !== a) out.add(q); else seen.set(q, a);
    }
    return [...out];
  }
  // פיצול: כל פריט ברשת שבה הוא הזול ביותר. lists מיושרות לפי מיקום הפריט.
  // מחזיר null אם אי אפשר להכריע: רשת אחת, פריט בלי מחיר ידוע באף רשת,
  // או שכל הזולים באותה רשת (אז אין חיסכון מפיצול). saving מול הסל השלם הזול ביותר.
  function split(lists) {
    if (lists.length < 2 || !lists[0].length) return null;
    const parts = lists.map(() => ({ count: 0, sum: 0 }));
    for (let i = 0; i < lists[0].length; i++) {
      let best = -1, bestCost = Infinity;
      lists.forEach((rows, j) => {
        const r = rows[i];
        if (!r?.on || !r.pick || !priced(r)) return;
        const c = r.pick.price * r.qty;
        if (c < bestCost) { bestCost = c; best = j; }
      });
      if (best < 0) return null;
      parts[best].count++; parts[best].sum += bestCost;
    }
    const used = parts.filter((p) => p.count);
    if (used.length < 2) return null;
    const sums = lists.map((rows) => total(rows)).filter((t) => t.count > 0 && !t.missing && !t.unpriced).map((t) => t.sum);
    if (sums.length < 2) return null;
    const sum = +used.reduce((a, p) => a + p.sum, 0).toFixed(2);
    const saving = +(Math.min(...sums) - sum).toFixed(2);
    if (saving <= 0) return null;
    return { sum, saving, parts: parts.map((p) => ({ count: p.count, sum: +p.sum.toFixed(2) })) };
  }
  // השוואה חלקית: רק פריטים שנמצאו, נבחרו ומתומחרים בכל הרשתות, ובאותה אריזה
  // (skip = שאילתות ש-uneven סימנה). ככה סל שחסר בו מוצר לא נראה זול, ועדיין
  // אפשר להכריע על החלק המשותף. null כשאין חלק משותף, או כשהכול משותף
  // (אז ההשוואה המלאה כבר מכריעה). lists מיושרות לפי מיקום הפריט.
  function common(lists, skip = []) {
    if (lists.length < 2 || !lists[0].length) return null;
    const odd = new Set(skip), sums = lists.map(() => 0);
    let count = 0;
    for (let i = 0; i < lists[0].length; i++) {
      const rows = lists.map((l) => l[i]);
      if (rows.some((r) => !r?.on || !r.pick || !priced(r)) || odd.has(rows[0].item?.query)) continue;
      rows.forEach((r, j) => { sums[j] += r.pick.price * r.qty; });
      count++;
    }
    if (!count || count === lists[0].length) return null;
    const rounded = sums.map((s) => +s.toFixed(2)), order = [...rounded].sort((a, b) => a - b);
    const win = order[0] < order[1] ? rounded.indexOf(order[0]) : -1;
    return { count, total: lists[0].length, sums: rounded, win, gap: +(order[1] - order[0]).toFixed(2) };
  }
  // מחיר מנורמל להשוואה בין אריזות: ל-100 גרם או לליטר, מחושב מהאריזה עצמה
  // (ppu של הרשתות בפורמטים שונים, אז לא סומכים עליו בין רשתות).
  // מחיר BY_WEIGHT/BY_PACKAGE הוא לק"ג. null כשאין מחיר או גודל אריזה ידוע.
  function perUnit(pick) {
    if (!pick || pick.price == null) return null;
    if (pick.method === 'BY_WEIGHT' || pick.method === 'BY_PACKAGE') return { value: +(pick.price / 10).toFixed(2), base: '100 גרם' };
    const s = Sal.matcher.packSize(pick.unit);
    if (!s || !s.value) return null;
    return s.unit === 'g' ? { value: +(pick.price / s.value * 100).toFixed(2), base: '100 גרם' } : { value: +(pick.price / s.value * 1000).toFixed(2), base: 'ליטר' };
  }
  // מה באמת נבחר בכל רשת לפריט אחד (rows מיושרות לפי רשת). מחזיר null כשכל
  // הרשתות בחרו אותו מוצר (לפי ברקוד, ובלי ברקוד לפי שם ואריזה: "1 ליטר" = "1000 מ\"ל"), אחרת מערך
  // מיושר: { name, unit, per } או null לרשת בלי בחירה. ככה מחיר נמוך לא
  // מסתיר מוצר אחר.
  function variants(rows) {
    const picks = rows.map((r) => (r?.on && r.pick ? r.pick : null)), found = picks.filter(Boolean);
    if (found.length < 2) return null;
    const verdict = Sal.barcode.verdict(rows); if (verdict === 'same') return null;   // הברקוד מכריע, גם כשכל רשת קוראת למוצר אחרת
    const sig = (p) => { const s = Sal.matcher.packSize(p.unit); return Sal.matcher.key(p.name) + '|' + (s ? s.value + s.unit : String(p.unit ?? '')); };
    if (verdict !== 'other' && new Set(found.map(sig)).size < 2) return null;
    const named = verdict === 'other' && new Set(found.map(sig)).size < 2;   // אותו שם ואותו גודל, של יצרן אחר
    return picks.map((p) => (p ? { name: named && p.brand ? `${p.name}, ${p.brand}` : p.name, unit: p.unit ?? '', per: perUnit(p) } : null));
  }
  Sal.basket = { total, compare, uneven, split, common, perUnit, variants };
})();
