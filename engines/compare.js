// מנוע השוואת הסלים: כמה עולה כל סל, על אילו מוצרים אפשר להשוות, מי זול יותר, ומה נשאר בחוץ ולמה.
// הכללים עצמם ב-core/like.js וב-core/basket.js. כאן התשובה המלאה, במספרים ובמשפטים. המסך (ui/compare.js) רק מצייר אותה.
// כלל: שני סכומים זה ליד זה הם תמיד על אותם מוצרים. מה שיש רק ברשת אחת נאמר בשורה משלו, עם מספר המוצרים.
// מנוע לא מכיר מסך, לא פונה לרשתות ולא משנה כלום. host:
//   state          { items, ids, cur, cheapest }, תמיד המצב הנוכחי
//   chain(id)      שם הרשת
//   shopInfo(id)   משלוח ומינימום הזמנה (chains/registry.js)
(() => {
  const Sal = globalThis.Sal, L = Sal.like, R = Sal.request;
  const { verdict } = Sal.barcode, { uneven, split, variants, perUnit } = Sal.basket, { certain } = Sal.review, { signature } = Sal.align, { asText } = Sal.parser;
  const { money, near, kg, weight, amount, about, costText } = Sal.line;

  const WORTH_SPLIT = 10;   // פיצול לשתי רשתות מוצע רק מחיסכון כזה, בשקלים
  const products = (n) => (n === 1 ? 'מוצר אחד' : `${n} מוצרים`);

  function compare({ state, chain, shopInfo }) {
    const rowsOf = (e) => state.ids.map((id) => e.rows[id]);
    const name = (id) => chain(id).name, names = (ids) => ids.map(name).join(' וב');

    // ---- מצב השורות ----
    const loading = (id) => state.items.some((e) => !e.rows[id] || e.rows[id].busy || e.aligning);
    // למה אין לשורה הזו מחיר. ריק כשיש
    function priceIssue(r) {
      if (!r || r.busy) return 'בודקים מחיר…';
      if (r.error) return 'החיפוש נכשל';
      if (r.skip) return 'דילגתם על המוצר';
      if (r.packIssue) return r.packIssue;
      if (!r.pick) return R.fresh(r.item.query) ? 'לא נמצאה התאמה לתוצרת טרייה' : 'לא נמצאה התאמה בחיפוש';
      if (!r.pick.inStock) return 'לא זמין בסניף שנבדק';
      if (r.twin) return 'כבר נכלל בשורה אחרת';
      if (!r.on) return 'דרושה בחירה';
      if (r.pick.price == null) return 'הרשת לא החזירה מחיר';
      return '';
    }
    const isOpen = (e, id) => { const r = e.rows[id]; return r?.pick?.inStock && !r.skip && !certain(r); };

    // ---- שורה אחת בכל הרשתות ----
    const levelOf = (e) => L.judge(rowsOf(e), e.item.query);
    // כמה עולה השורה בכל רשת, לפי סדר הרשתות. הכלל: core/basket.js, amount
    function costsOf(e) {
      const rows = rowsOf(e), base = L.weights(rows, e.item.query)?.base ?? null;
      return rows.map((r) => Sal.basket.amount(r, base));
    }
    const weighedAt = (e) => state.ids.filter((id) => { const r = e.rows[id]; return r?.on && about(r); });
    // איפה קילו (או 100 גרם, או ליטר) זול יותר
    function cheapAt(values) {
      const low = Math.min(...values), at = state.ids.filter((_, i) => values[i] === low);
      return at.length < state.ids.length ? `. זול יותר ב${names(at)}` : '. אותו מחיר';
    }
    const perName = (base) => (base === '100 גרם' ? 'ל-100 גרם' : base === '10 מטר' ? 'ל-10 מטר' : 'ל' + base);
    const eachPrice = (values) => values.map((v, i) => `${name(state.ids[i])} ${money(v)}`).join(' · ');
    function perText(e) {
      const list = L.unitPrices(rowsOf(e));
      if (!list?.every(Boolean)) return '';
      const values = list.map((v) => v.value);
      return `${eachPrice(values)} ${perName(list[0].base)}${cheapAt(values)}`;
    }
    // מוצר שנשקל: המחיר לקילו הוא מה שמשווים
    function kiloText(e) {
      const rows = rowsOf(e);
      if (!rows.every((r) => r?.pick?.price != null && r.pick.method !== 'BY_UNIT')) return perText(e);
      const values = rows.map((r) => r.pick.price);
      return `לק"ג: ${eachPrice(values)}${cheapAt(values)}`;
    }
    // הגודל או הכמות בכל רשת, כשהם שונים
    function sizesText(rows) {
      const packs = rows.map((r) => (kg(r) ? weight(r.qty) : L.label(r.pick) && (r.qty > 1 ? `${r.qty} × ` : '') + L.label(r.pick)));
      return packs.every(Boolean) ? packs.map((t, i) => `${name(state.ids[i])} ${t}`).join(' · ') : '';
    }
    // מה שכתוב על השורה כשזה לא אותו מוצר בדיוק. ok: עדיין אפשר להשוות מחיר
    function likeText(e) {
      if (state.ids.length < 2 || e.aligning || !rowsOf(e).every((r) => r?.on)) return null;
      const { level, unknown, why, scaled, grams } = levelOf(e);
      if (level === 'same') return null;
      const apart = scaled || level === 'packs' ? sizesText(rowsOf(e)) : '', loose = weighedAt(e);
      if (loose.length && level !== 'other' && level !== 'brandless') {
        const what = loose.every((id) => e.rows[id].pick.method === 'BY_PACKAGE') ? 'חבילה שנשקלת' : 'מוצר שנשקל';
        const pack = `${what} ב${names(loose)}, המחיר הסופי לפי המשקל`;
        if (L.fair({ level })) return { ok: true, text: `${pack}. משווים לפי ${weight(grams / 1000)} בכל רשת`, per: kiloText(e) };
        return { text: `${pack}. ${level === 'packs' ? 'המשקל שונה בין הרשתות' : 'המשקל לא ידוע'}, ולכן לא משווים סכום`, per: kiloText(e) };
      }
      if (level === 'brand' || level === 'size') return { ok: true, text: (level === 'brand' ? 'אותה חברה ואותו גודל' : 'אותו גודל, חברה אחרת') + (scaled && apart ? ` (${apart})` : '') };
      if (level === 'packs') {
        const text = why === 'qty' ? 'כמות שונה בין הרשתות' : unknown ? 'הגודל לא ידוע בכל הרשתות' : 'אריזות שונות' + (apart ? `: ${apart}` : '');
        return { text, per: perText(e) };
      }
      if (level === 'other') return { text: 'מוצרים שונים, ולכן לא משווים מחיר', per: '' };
      if (level === 'brandless') return { text: 'אותו גודל, אבל לא החברה שבחרתם', per: perText(e) };
      return { text: 'הגודל לא ידוע, ולכן לא משווים מחיר', per: perText(e) };
    }

    // ---- הסלים ----
    const levelAt = (rows) => {
      const e = state.items.find((x) => rowsOf(x).some((r) => r && rows.includes(r)));
      return !!e && L.fair(levelOf(e));
    };
    const ship = (id) => ({ delivery: shopInfo(id).delivery ?? null, minimum: shopInfo(id).minimum ?? null });
    const quotes = () => Sal.basket.rankQuotes(state.ids.map((id) => ({ id, name: name(id), rows: state.items.map((e) => e.rows[id]), ...ship(id) })), levelAt);
    // דילוג רק באחת הרשתות מקטין את הסל שלה, ולכן אי אפשר להשוות
    const lopsided = () => state.items.some((e) => { const n = rowsOf(e).filter((r) => r?.skip).length; return n && n < state.ids.length; });
    // האם אפשר להכריע על כל הסל
    const isFair = (q) => q.gap != null && q.full.length === state.ids.length && !lopsided() && !state.ids.some((id) => loading(id) || state.items.some((e) => isOpen(e, id)));

    // למה מוצר יצא מהסכום. הוא יוצא בכל הרשתות, והסיבה נאמרת פעם אחת
    function lostIn(r) {
      if (!r || r.busy) return 'עוד מחפשים';
      if (r.error) return 'החיפוש נכשל';
      if (r.skip) return 'דילגתם';
      if (r.packIssue) return 'דרושה בחירה';
      if (!r.pick) return 'לא נמצא';
      if (!r.pick.inStock) return 'אזל';
      if (r.twin) return 'כבר בשורה אחרת';
      if (!r.on) return 'דרושה בחירה';
      return r.pick.price == null ? 'אין מחיר' : 'המשקל לא ידוע';
    }
    function whyOut(e, costs) {
      const lost = new Map();
      state.ids.forEach((id, i) => {
        if (costs[i]) return;
        const why = lostIn(e.rows[id]);
        lost.set(why, [...(lost.get(why) ?? []), id]);
      });
      if (lost.size) return [...lost].map(([why, at]) => (at.length === state.ids.length && at.length > 1 ? `${why} בכל הרשתות` : `${why} ב${names(at)}`)).join(', ');
      const { level, why, weighed, unknown } = levelOf(e);
      if (level === 'packs' && !unknown) return why === 'qty' ? 'כמות שונה' : weighed ? 'משקל שונה' : 'אריזות שונות';
      return level === 'other' ? 'מוצרים שונים' : level === 'brandless' ? 'לא החברה שבחרתם' : 'הגודל לא ידוע';
    }
    const costsAt = (q, i) => q.quotes.map((x) => x.costs[i]);
    const leftOut = (q) => (state.ids.length < 2 ? [] : state.items.map((e, i) => (q.part.at[i] ? null : { name: e.item.query, why: whyOut(e, costsAt(q, i)) })).filter(Boolean));
    // כמה זהים המוצרים שבתוך הסכום
    function coverage(q) {
      const n = { same: 0, brand: 0, size: 0, weighed: 0 }, some = (k, one, many) => (k === 1 ? one : `${k} ${many}`);
      state.items.forEach((e, i) => {
        if (!q.part.at[i]) return;
        const { level, weighed } = levelOf(e);
        n[weighed ? 'weighed' : level]++;
      });
      if (n.same === state.items.length) return 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.';
      return [
        n.same && `${some(n.same, 'מוצר אחד זהה', 'מוצרים זהים')} לפי ברקוד`,
        n.brand && `${some(n.brand, 'מוצר אחד', 'מוצרים')} מאותה חברה ובאותו גודל`,
        n.size && `${some(n.size, 'מוצר אחד', 'מוצרים')} באותו גודל של חברה אחרת`,
        n.weighed && `${some(n.weighed, 'מוצר אחד', 'מוצרים')} במשקל, לפי אותו משקל`
      ].filter(Boolean).map((t) => t + '.').join(' ');
    }

    // ---- לדיווח: למה יצא ככה (core/trace.js) ----
    const traced = (e, i, q) => ({
      ask: asText(e.item),
      why: state.ids.length < 2 ? null : q.part.at[i] ? '' : whyOut(e, costsAt(q, i)),
      rows: state.ids.map((id, j) => ({ name: name(id), row: e.rows[id], cost: q.quotes[j].costs[i] }))
    });
    const traceAll = (title, q) => Sal.trace.compare({
      title, count: q.part.count, total: state.items.length,
      shops: q.quotes.map((x, i) => ({ name: x.name, sum: x.sum, about: x.about, part: q.part.sums[i], partAbout: q.part.abouts[i], count: x.count - x.unpriced, delivery: x.delivery, minimum: x.minimum })),
      lines: state.items.map((e, i) => traced(e, i, q))
    });

    // ---- התשובה: מי זול ובכמה, על אילו מוצרים, מה נשאר בחוץ ולמה, ורק אז הרשתות אחת אחת ----
    const by = (gap, isAbout) => `ב${isAbout ? 'כ-' : '-'}${money(gap)}`;
    function partTitle(part) {
      const all = `ב-${part.count} מתוך ${part.total} מוצרים`;
      return part.win >= 0 ? `${name(state.ids[part.win])} זול ${by(part.gap, part.about)} ${all}` : `אותו מחיר ${all}`;
    }
    function titleOf(q) {
      const { full, gap, whole, part, delivered } = q, first = full[0], shipping = delivered ? 'כולל משלוח' : 'לפני משלוח';
      if (state.ids.length < 2) return first ? 'סל מלא ב' + first.name : 'אין כרגע סל מלא';
      if (!part.count) return 'אין מוצר שאפשר להשוות';
      if (!whole) return partTitle(part);
      if (gap == null) return first ? `רק ב${first.name} הסל מגיע למינימום` : 'הסל קטן ממינימום ההזמנה';
      return gap === 0 ? `אותו מחיר, ${shipping}` : `${first.name} זול ${by(gap, part.about)}, ${shipping}`;
    }
    function explain(q) {
      const { full, partial, delivered, unknown, gap, whole, part } = q, several = state.ids.length > 1, short = partial.filter((x) => x.short);
      const loose = state.items.filter((e, i) => part.at[i] && q.quotes.some((x) => x.costs[i].about));
      return [
        !several && !full[0] && 'פתחו את הפירוט כדי לראות מה חסר. אפשר לחזור לרשימה ולבחור חלופה.',
        several && !whole && part.count > 0 && 'הסכומים כאן הם רק על המוצרים שאפשר להשוות בכל הרשתות, לפני משלוח.',
        whole && gap != null && !delivered && `לא ידוע כמה עולה המשלוח ב${unknown.join(' וב')}, וזה יכול לשנות מי זול יותר.`,
        whole && short.length > 0 && `ב${short.map((x) => x.name).join(' וב')} הסל מתחת למינימום ההזמנה.`,
        loose.length > 0 && `${loose.map((e) => e.item.query).join(', ')}: ${loose.length === 1 ? 'נשקל' : 'נשקלים'} בחנות, ולכן הסכום משוער.${part.steady ? '' : ' ההכרעה תלויה במשקל הזה.'}`
      ].filter(Boolean);
    }
    // הסל ברשת אחת
    function offerOf(all, q) {
      const { whole, delivered, part } = all, several = state.ids.length > 1, at = all.quotes.indexOf(q), total = state.items.length;
      const count = q.count - q.unpriced, b = Sal.basket.bill({ sum: q.sum, delivery: q.delivery }), m = (v) => near(v, q.about);
      const paid = whole && delivered && q.delivery != null;   // הסכום שבכותרת כולל משלוח
      const sum = whole ? +(q.sum + (paid ? q.delivery : 0)).toFixed(2) : part.sums[at], isAbout = whole ? q.about : part.abouts[at];
      const billText = b.total == null ? 'מוצרים בלבד, לפני משלוח' : `כולל משלוח · מוצרים ${m(b.products)} + משלוח ${money(b.delivery)}`;
      function big() {
        if (!count) return 'לא ניתן לחשב סך הכול';
        if (!several) return m(b.big);
        return part.count ? near(sum, isAbout) : 'אין מה להשוות';
      }
      function parts() {
        if (!count) return '';
        if (!several) return (q.full ? '' : `סכום חלקי, בלי ${products(total - count)} · `) + billText;
        if (!whole) return part.count ? `על ${part.count} המוצרים שמשווים, לפני משלוח` : '';
        return paid ? billText : 'מוצרים בלבד, לפני משלוח' + (q.delivery == null ? '' : ' · משלוח ' + money(q.delivery));
      }
      const picks = q.rows.map((r) => r?.pick).filter(Boolean), checked = Math.min(...q.rows.map((r) => r?.checkedAt).filter(Boolean));
      return {
        id: q.id, name: q.name, quote: q, count, first: q === all.full[0],
        overview: part.count > 0 ? `${near(sum, isAbout)} ${paid ? 'כולל משלוח' : 'לפני משלוח'}${q.short ? ' · מתחת למינימום' : ''}` : '',
        big: big(), parts: parts(),
        // הסל של הרשת הזו לבדה: כמה מוצרים בו וכמה הוא עולה. לא להשוואה, ולכן בשורה קטנה עם מספר המוצרים
        alone: several && !whole && count > 0 ? `${q.full ? 'כל הסל כאן' : 'מה שיש לו מחיר כאן'}, ${count} מתוך ${total}: ${m(b.big)} ${b.total == null ? 'לפני משלוח' : 'כולל משלוח'}` : '',
        issues: several ? [] : q.rows.map((r, i) => priceIssue(r) && `${state.items[i].item.query} · ${priceIssue(r)}`).filter(Boolean),
        failed: state.items.filter((e) => e.rows[q.id]?.error),
        notes: [!several && count > 0 && `תומחרו ${count} מתוך ${total}`, q.short && 'מתחת למינימום', q.clubUnknown && 'הטבת מועדון לא אומתה'].filter(Boolean),
        branches: [...new Set(picks.map((p) => p.branch).filter(Boolean))], checkedAt: Number.isFinite(checked) ? checked : null,
        lines: state.items.map((e, i) => lineOf(e, q.rows[i], q.costs[i]))
      };
    }
    function lineOf(e, r, c) {
      if (!r?.on) return { name: e.item.query, cost: 'לא נכלל', text: priceIssue(r) };
      const p = r.pick, per = perUnit(p);
      return {
        name: e.item.query, cost: c ? near(c.sum, c.about) : costText(r) || 'מחיר לא ידוע',
        text: [p.name, p.brand, p.unit, '× ' + amount(r), per && `${money(per.value)} ל־${per.base}`,
          p.promo && Sal.basket.line(r) < p.price * r.qty && `כולל מבצע ${p.promo.qty} ב־${money(p.promo.price)}`].filter(Boolean).join(' · ')
      };
    }
    function answer() {
      const q = quotes(), several = state.ids.length > 1, title = titleOf(q), offers = new Map(q.quotes.map((x) => [x, offerOf(q, x)]));
      return {
        title, several, explain: explain(q), outs: leftOut(q), cover: several ? coverage(q) : '', trace: traceAll(title, q),
        overview: several && q.part.count > 0 ? q.quotes.map((x) => ({ name: x.name, text: offers.get(x).overview })) : [],
        offers: [...q.full, ...q.partial].map((x) => offers.get(x))
      };
    }

    // ---- הטבלה: מוצר בשורה, רשת בעמודה ----
    // מה כתוב בתא: טקסט, או מספר עם "ליחידת מידה" לידו
    function cellOf(r, cost, per) {
      if (!r) return { text: '…' };
      if (r.skip) return { text: 'בלי' };
      if (!r.pick || !r.pick.inStock) return { text: 'אין' };
      if (r.twin) return { text: '–' };
      if (!r.on) return { text: '?' };
      if (!cost) return r.pick.price == null ? { text: '?' } : { text: r.pick.price.toFixed(2), per: 'לק"ג' };
      if (per) return { text: per.value.toFixed(2), per: perName(per.base) };
      return { text: (cost.about ? 'כ-' : '') + cost.sum.toFixed(2) };
    }
    const lowest = (values) => (values.every((v) => v != null) && new Set(values).size > 1 ? Math.min(...values) : null);
    function tableLine(e, odd) {
      const rows = rowsOf(e), costs = costsOf(e), isOdd = odd.includes(e.item.query), note = likeText(e), r = e.rows[state.cur], vs = variants(rows), kind = verdict(rows);
      // אריזות שונות: הזול נקבע לפי מחיר מנורמל (ל-100 גרם/לליטר), לא לפי מחיר האריזה
      const pers = isOdd && note?.per ? L.unitPrices(rows) : null, perWin = pers?.every(Boolean) ? lowest(pers.map((p) => p.value)) : null;
      const min = !isOdd && L.fair(levelOf(e)) ? lowest(costs.map((c) => c?.sum ?? null)) : null;
      return {
        entry: e, name: vs || !r?.on ? e.item.query : r.pick.name,
        sub: !vs && r?.on ? (kg(r) ? weight(r.qty) : r.qty > 1 ? `${r.qty} יחידות` : r.pick.unit) : null,
        same: kind === 'same',
        // נבחר מוצר אחר באחת הרשתות: אומרים מה נבחר בכל אחת, ולא רק ברשת הנוכחית
        picks: (vs ?? []).map((v, i) => v && `${name(state.ids[i])}: ${v.name}${v.unit ? ` · ${v.unit}` : ''}`).filter(Boolean),
        note: note && (vs ? note.text.replace(/: .*/, '') : note.text),
        level: kind === 'other' && !state.cheapest, tried: e.apart?.sig === signature(rows) ? e.apart.text : null,   // אפשר לבקש את אותו מוצר, או שכבר ביקשו ולא נמצא
        cells: rows.map((x, i) => ({ ...cellOf(x, costs[i], pers?.[i]), win: (min != null && costs[i].sum === min) || (perWin != null && pers[i].value === perWin) }))
      };
    }
    function tableSub(q, fair, odd) {
      const outs = leftOut(q), short = q.partial.filter((x) => x.short);
      if (fair) return `אותה כמות בכל המוצרים. ${q.delivered ? 'כולל משלוח, לפני מבצעים.' : 'לפני מבצעים ומשלוח.'}`;
      if (state.ids.some(loading)) return 'עוד מחפש מוצרים…';
      if (outs.length) return `לא נכלל בסכומים, באף רשת: ${outs.map((x) => `${x.name} (${x.why})`).join(', ')}.${odd.length ? ' במה שנמכר אחרת בכל רשת מוצג מחיר ליחידה, כשהוא ידוע.' : ''}`;
      if (short.length) return `המוצרים ברי השוואה, אבל ב${short.map((x) => x.name).join(' וב')} הסל קטן ממינימום ההזמנה, ${money(short[0].minimum)}.`;
      return 'לא ניתן לאמת זהות וכמות של כל המוצרים.';
    }
    // פיצול שווה רק כשהחיסכון גדול מדמי משלוח נוספים אפשריים
    function splitText(q) {
      const { ids, items } = state;
      const sp = split(ids.map((id) => items.map((e) => e.rows[id])), { costs: q.quotes.map((x) => x.costs), deliveries: ids.map((id) => ship(id).delivery), minimums: ids.map((id) => ship(id).minimum) });
      if (!sp || sp.saving < WORTH_SPLIT) return null;
      const where = sp.parts.map((p, i) => (p.count ? `${p.count} ב${q.quotes[i].name}` : null)).filter(Boolean).join(', ');
      return `אם מפצלים (${where}): ${near(sp.sum, q.part.about)}, חיסכון של ${near(sp.saving, q.part.about)} מול הסל הזול. ${sp.delivered ? 'כולל משלוח מכל רשת.' : 'לפני דמי משלוח נוספים, שיכולים למחוק את החיסכון.'}`;
    }
    const commonText = (part) => `ב-${part.count} ${part.count === 1 ? 'מוצר' : 'מוצרים'} מתוך ${part.total} משווים אותה כמות: ${state.ids.map((id, i) => `${name(id)} ${near(part.sums[i], part.abouts[i])}`).join(', ')}, לפני משלוח.`;
    function table() {
      const q = quotes(), { part, gap } = q, fair = isFair(q), total = state.items.length;
      const odd = state.ids.length > 1 ? uneven(state.ids.map((id) => state.items.map((e) => e.rows[id]).filter(Boolean)), levelAt) : [];
      const lines = state.items.map((e) => tableLine(e, odd)), exact = lines.filter((x) => x.same).length;
      function title() {
        if (fair) return gap > 0 ? `${q.full[0].name} זול ${by(gap, part.about)}${q.delivered ? '' : ', לפני משלוח'}` : 'אותו מחיר';
        return part.count && part.count < part.total ? partTitle(part) : 'אי אפשר להכריע';
      }
      return {
        title: title(), sub: tableSub(q, fair, odd), lines,
        tally: !exact ? '' : exact === total ? 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.' : `ב-${exact} מתוך ${total} זה בדיוק אותו מוצר, לפי ברקוד.`,
        notes: [
          !fair && part.count > 0 && !state.ids.some(loading) && commonText(part),   // אי אפשר להכריע על כל הסל, אבל כן על המוצרים הזהים
          fair && splitText(q)
        ].filter(Boolean)
      };
    }

    return { answer, table, quotes, costsOf, likeText, priceIssue, loading, traced };
  }
  (Sal.engines ??= {}).compare = compare;
})();
