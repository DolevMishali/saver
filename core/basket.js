// סכום משוער לסל, והשוואה בין רשתות.
(() => {
  const Sal = globalThis.Sal;
  // מחיר סופי ידוע. מחיר BY_PACKAGE הוא לק"ג, ומוצר במשקל שנקנה ביחידות נשקל רק בחנות: להם יש רק סכום משוער (amount).
  const priced = (r) => Number.isFinite(r.pick.price) && r.pick.price >= 0 && Number.isFinite(r.qty) && r.qty > 0 && (r.pick.method === 'BY_UNIT' || r.method === 'BY_WEIGHT');

  // A quote never assumes club eligibility or stacks deals on an already discounted price.
  function line(r, now = Date.now()) {
    const { price, promo: deal, discounted } = r.pick;
    const base = Math.round(price * 100), regular = Math.round(base * r.qty);
    const valid = deal?.verified && !discounted && deal.from <= now && now < deal.until &&
      (!deal.club || r.memberVerified === true) && Number.isInteger(deal.qty) && deal.qty > 0 &&
      Number.isFinite(deal.price) && deal.price >= 0 && Number.isInteger(r.qty) && r.method === 'BY_UNIT';
    if (!valid) return regular / 100;
    const pairs = Math.floor(r.qty / deal.qty);
    return Math.min(regular, pairs * Math.round(deal.price * 100) + r.qty % deal.qty * base) / 100;
  }
  // כמה עולה שורה. about: נשקל בחנות, ולכן הסכום משוער לפי המשקל שעל החבילה, ובלעדיו לפי grams, המשקל ברשתות האחרות. null: אין ממה לחשב.
  function amount(r, grams = null) {
    if (!r?.on || !r.pick?.inStock) return null; if (priced(r)) return { sum: line(r), about: false };
    const { price, method } = r.pick, own = method === 'BY_PACKAGE' ? Sal.like?.packGrams(r.pick) : null, g = own ? own * r.qty : grams;
    return Number.isFinite(price) && price >= 0 && r.qty > 0 && g > 0 ? { sum: Math.round(price * g / 10) / 100, about: true, grams: g } : null;
  }
  // costs: מה שיצא מ-amount לכל שורה. בלעדיו כל רשת לבדה, בלי משקל מרשת אחרת.
  function quote({ rows, delivery = null, minimum = null, costs = rows.map((r) => amount(r)), ...shop }) {
    const known = costs.filter(Boolean), on = rows.filter((r) => r?.on && r.pick);
    const t = { sum: +known.reduce((a, c) => a + c.sum, 0).toFixed(2), about: known.some((c) => c.about), count: on.length, unpriced: on.length - known.length, missing: rows.filter((r) => !r?.pick?.inStock).length };
    const full = rows.length > 0 && known.length === rows.length;
    const short = full && minimum != null && t.sum < minimum;
    return { ...shop, rows, costs, ...t, full, minimum, short, delivery,
      payable: !full || short || delivery == null ? null : +(t.sum + delivery).toFixed(2),
      clubUnknown: rows.some(r => r?.pick?.promo?.club && !r.memberVerified) };
  }
  // הסכום שמותר להציג בגדול. עם משלוח ידוע: סך הכול לתשלום. בלי: מחיר המוצרים, והתווית אומרת שזה לפני משלוח.
  // partial: יש מוצר שהמחיר שלו לא בסכום (נשקל, חסר או מחכה לבחירה), ולכן זה לא נקרא סך הכול.
  // site: מה שנקרא מהסל באתר הרשת אחרי המילוי ({ products, delivery, total }), והוא גובר על כל חישוב שלנו.
  function bill({ sum, delivery = null, site = null, partial = false }) {
    const b = site ? { products: site.products, delivery: site.delivery, total: site.total } : { products: sum, delivery, total: delivery == null ? null : +(sum + delivery).toFixed(2) };
    return { ...b, site: !!site, big: b.total ?? b.products, label: b.total == null ? partial ? 'סכום חלקי, לפני משלוח' : 'מוצרים בלבד, לפני משלוח' : partial ? 'סכום חלקי, כולל משלוח' : site ? 'סך הכול לתשלום בסל באתר' : 'סך הכול משוער, כולל משלוח' };
  }
  // known: קודים שכבר אמרנו עליהם משהו אחר (core/ledger.js).
  // מה שונה בין הסל באתר למה שהאפליקציה חישבה. rows: מה שמילאנו. site.items: [{ code, name, qty, price }]
  function differences(rows, site, known = new Set()) {
    const mine = new Map(rows.map((r) => [String(r.pick.code), r])), prices = [], extra = [], qty = [];
    for (const x of site.items ?? []) {
      const r = mine.get(String(x.code)); if (!r) { if (!known.has(String(x.code))) extra.push(x.name || 'מוצר נוסף'); continue; }
      if (x.price != null && r.pick.price != null && Math.abs(x.price - r.pick.price) >= .01) prices.push({ name: r.pick.name, here: r.pick.price, there: x.price });
      if (Math.abs(x.qty - r.qty) > .001) qty.push({ name: r.pick.name, here: r.qty, there: x.qty });
    }
    const listed = site.items?.every((x) => x.price != null && !x.weighed) ? site.items.reduce((a, x) => a + x.price * x.qty, 0) : null;
    return { prices, extra, qty, saved: listed != null && listed - site.products >= .05 ? +(listed - site.products).toFixed(2) : 0 };
  }
  // אותו ברקוד. בלי core/barcode.js נדרשת גם אריזה זהה.
  const identical = (p, q) => (Sal.barcode ? Sal.barcode.same(p, q) : !!p.barcode && String(p.barcode) === String(q.barcode)
    && (p.unit === q.unit || (Sal.matcher?.detail(p) && Sal.matcher.detail(p) === Sal.matcher.detail(q))));
  // fair: האם מותר להשוות את השורה הזו בין הרשתות. ברירת המחדל היא core/like.js
  const equal = (rows) => (Sal.like ? Sal.like.fair(Sal.like.level(rows)) : identical(rows[0].pick, rows[1].pick) && rows[0].method === rows[1].method && rows[0].qty === rows[1].qty);
  // הכלל האחד של ההשוואה: מוצר נכנס לסכום שמשווים רק כשבכל הרשתות יש לו מחיר והוא ניתן להשוואה. אחרת הוא יוצא מהסכום בכולן, ולא משנה למה.
  // part: הסכום הזה. at: אילו שורות בו, sums: לפי סדר הרשתות. whole: כל הרשימה בפנים, ורק אז הסל כולו אומר מי זול. steady: מי זול גם בלי מה שנשקל.
  function rankQuotes(shops, fair = equal) {
    const deep = Math.max(0, ...shops.map((q) => q.rows.length)), across = (i) => shops.map((q) => q.rows[i]);
    const base = Array.from({ length: deep }, (_, i) => Sal.like?.weights(across(i))?.base ?? null);
    const quotes = shops.map((q) => quote({ ...q, costs: q.rows.map((r, i) => amount(r, base[i])) })), several = shops.length > 1;
    const at = base.map((_, i) => several && quotes.every((q) => q.costs[i]) && !!fair(across(i)));
    const lead = (ok) => { const sums = quotes.map((q) => +q.costs.reduce((s, c, i) => s + (ok(i) ? c.sum : 0), 0).toFixed(2)), order = [...sums].sort((a, b) => a - b); return { sums, win: several && order[0] < order[1] ? sums.indexOf(order[0]) : -1, gap: several ? +(order[1] - order[0]).toFixed(2) : null }; };
    const loose = (i) => quotes.some((q) => q.costs[i].about), inside = lead((i) => at[i]), firm = lead((i) => at[i] && !loose(i)), abouts = quotes.map((q) => q.costs.some((c, i) => at[i] && c.about));
    const part = { at, count: at.filter(Boolean).length, total: deep, ...inside, abouts, about: abouts.some(Boolean), steady: firm.win === inside.win }, whole = deep > 0 && part.count === deep;
    const full = quotes.filter(q => q.full && !q.short), partial = quotes.filter(q => !q.full || q.short);
    const delivered = full.every(q => q.payable != null);
    const value = q => delivered ? q.payable : q.sum, mine = (q) => part.sums[quotes.indexOf(q)];
    full.sort((a,b) => whole || full.length < 2 ? value(a) - value(b) : mine(a) - mine(b));
    partial.sort((a,b) => b.count - a.count || a.sum - b.sum);
    const [a,b] = full;
    return { quotes, full, partial, delivered, unknown: full.filter(q => q.delivery == null).map(q => q.name), whole, part, gap: b && whole ? +(value(b) - value(a)).toFixed(2) : null, compared: part.count };
  }

  function total(rows) {
    const on = rows.filter((r) => r?.on && r.pick), known = on.filter(priced);
    return {
      sum: +known.reduce((a, r) => a + line(r), 0).toFixed(2),
      count: on.length,
      unpriced: on.length - known.length,
      missing: rows.filter((r) => !r?.pick || !r.pick.inStock).length
    };
  }
  // פריטים שלא משווים בין הרשתות: גודל או כמות שונים, מוצר שונה, או גודל שלא ידוע. גודל לא ידוע הוא לא "בסדר".
  function uneven(lists, fair = equal) {
    const all = new Map(); for (const rows of lists) for (const r of rows) if (r.on && r.pick) all.set(r.item.query, [...(all.get(r.item.query) ?? []), r]);
    return [...all].filter(([, rows]) => rows.length > 1 && !fair(rows)).map(([q]) => q);
  }
  // פיצול: כל פריט ברשת שבה הוא הזול ביותר. lists מיושרות לפי מיקום הפריט.
  // מחזיר null אם אי אפשר להכריע: רשת אחת, פריט בלי מחיר ידוע באף רשת,
  // או שכל הזולים באותה רשת (אז אין חיסכון מפיצול). saving מול הסל השלם הזול ביותר.
  function split(lists, { skip = [], extraDelivery = null, deliveries = null, minimums = [], costs = lists.map((rows) => rows.map((r) => amount(r))) } = {}) {
    if (skip.length) return null;   // אריזות שונות בין רשתות: הפיצול לא משווה אותה כמות
    if (lists.length < 2 || !lists[0].length) return null;
    const parts = lists.map(() => ({ count: 0, sum: 0 }));
    for (let i = 0; i < lists[0].length; i++) {
      let best = -1, bestCost = Infinity;
      lists.forEach((rows, j) => {
        const c = costs[j][i]?.sum; if (c == null) return;
        if (c < bestCost) { bestCost = c; best = j; }
      });
      if (best < 0) return null;
      parts[best].count++; parts[best].sum += bestCost;
    }
    const used = parts.filter((p) => p.count);
    if (used.length < 2) return null;
    const sums = costs.filter((l) => l.length === lists[0].length && l.every(Boolean)).map((l) => +l.reduce((a, c) => a + c.sum, 0).toFixed(2));
    if (sums.length < 2) return null;
    const sum = +used.reduce((a, p) => a + p.sum, 0).toFixed(2);
    if (parts.some((p, j) => p.count && minimums[j] != null && p.sum < minimums[j])) return null;   // חלק שלא מגיע למינימום אי אפשר להזמין
    // כשדמי המשלוח של כל הרשתות ידועים, פיצול משלם אותם פעמיים והסל השלם פעם אחת
    if (deliveries?.length === lists.length && deliveries.every((d) => d != null) && sums.length === lists.length) {
      const whole = Math.min(...sums.map((s, j) => s + deliveries[j])), both = +(sum + parts.reduce((a, p, j) => a + (p.count ? deliveries[j] : 0), 0)).toFixed(2), left = +(whole - both).toFixed(2);
      return left <= 0 ? null : { sum: both, saving: left, delivered: true, parts: parts.map((p) => ({ count: p.count, sum: +p.sum.toFixed(2) })) };
    }
    const saving = +(Math.min(...sums) - sum - (extraDelivery ?? 0)).toFixed(2);   // משלוח נוסף ידוע נגרע מהחיסכון
    if (saving <= 0) return null;
    return { sum, saving, parts: parts.map((p) => ({ count: p.count, sum: +p.sum.toFixed(2) })) };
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
  Sal.basket = { line, amount, bill, differences, quote, rankQuotes, total, uneven, split, perUnit, variants };
})();
