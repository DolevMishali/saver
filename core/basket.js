// סכום משוער לסל, והשוואה בין רשתות.
(() => {
  const Sal = globalThis.Sal;
  // מחיר BY_PACKAGE מוצג לק"ג, ומוצר במשקל שנקנה ביחידות נשקל רק בחנות: שניהם מחוץ לסכום.
  const priced = (r) => r.pick.price != null && (r.pick.method === 'BY_UNIT' || r.method === 'BY_WEIGHT');

  function total(rows) {
    const on = rows.filter((r) => r.on && r.pick), known = on.filter(priced);
    return {
      sum: +known.reduce((a, r) => a + r.pick.price * r.qty, 0).toFixed(2),
      count: on.length,
      unpriced: on.length - known.length,
      missing: rows.filter((r) => !r.pick || !r.pick.inStock).length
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
    const seen = new Map(), out = new Set();
    const amount = (r) => { if (r.method === 'BY_WEIGHT') return Math.round(r.qty * 1000) + 'g'; const s = Sal.matcher.packSize(r.pick.unit), n = String(r.pick.unit).match(/(\d+)\s*יחידות/); return s ? s.value * r.qty + s.unit : n ? n[1] * r.qty + 'u' : null; };
    for (const rows of lists) for (const r of rows) {
      if (!r.on || !r.pick) continue;
      const a = amount(r), q = r.item.query; if (!a) continue;
      if (seen.has(q) && seen.get(q) !== a) out.add(q); else seen.set(q, a);
    }
    return [...out];
  }
  Sal.basket = { total, compare, uneven };
})();
