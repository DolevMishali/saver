// "למה יצא ככה": מה כל רשת החזירה לשורה, מה נבחר ולמה, ואיך חושבו הסכומים. טקסט לדיווח, כדי שאפשר יהיה להבין ממנו תוצאה לא נכונה גם כשלא הייתה תקלה.
// פונקציות טהורות שמחזירות שורות. אין כאן פרטי חשבון, כתובות או תוכן של דפים: רק מוצרים, מחירים וחישוב. panel.js מביא את הנתונים, ui/report.js מציג, והמשתמש מחליט אם לצרף.
(() => {
  const Sal = (globalThis.Sal ??= {});
  const text = (t, max = 90) => Sal.log.scrub(String(t ?? '').replace(/\s+/g, ' '), max, true), num = (v) => (Number.isFinite(v) ? String(+(+v).toFixed(2)) : '?');
  const SALE = { BY_WEIGHT: 'לפי משקל', BY_PACKAGE: 'חבילה שנשקלת בחנות', BY_UNIT: 'ליחידה' };
  const id = (v) => (/^[\w-]{1,24}$/.test(v ?? '') ? String(v) : null);
  const sum = (c) => (!c ? 'לא ידוע' : (c.about ? `כ-${num(c.sum)} (משוער${c.grams ? ` לפי ${num(c.grams)} גרם` : ''})` : num(c.sum)));

  // מוצר בשורה אחת
  function product(p, more = false) {
    const per = p.method === 'BY_UNIT' || !p.method ? '' : ' לק"ג';
    return [`"${text(p.name)}"`, text(p.brand, 40), text(p.unit, 40), p.price == null ? 'בלי מחיר' : num(p.price) + per, SALE[p.method] ?? p.method, p.inStock ? '' : 'אזל', more && id(p.barcode) && `ברקוד ${p.barcode}`, more && id(p.code) && `קוד ${p.code}`, more && p.aisle?.length && `מדף ${p.aisle.slice(0, 3).map((a) => text(a, 24)).join('/')}`].filter(Boolean).join(', ');
  }
  // למה דווקא הוא. לפי הסימנים שהקוד עצמו משתמש בהם
  function reason(r) {
    const p = r.pick, why = [];
    if (r.packIssue) return `מחכה לבחירה: ${text(r.packIssue)}`;
    if (r.doubt) why.push(`בחירה שמורה שלא בטוח שמתאימה: "${text(r.doubt)}"`);
    if (r.granted) why.push('תחליף שמותר לפי ההגדרה'); else if (r.substitute) why.push(text(r.substitute));
    if (r.packed) why.push('אריזה אחת לכל הרשתות'); if (r.chosen) why.push(r.own ? 'המשתמש בחר' : 'נבחר או אושר במסך'); else if (r.learned) why.push(r.own ? 'הרגיל, המשתמש בחר בו' : 'הרגיל מהפעם הקודמת');
    if (r.kept) why.push('המשתמש אישר שזה מה שביקש'); if (r.matched) why.push('אותו ברקוד כמו ברשת אחרת'); if (r.fitted) why.push('הותאם לגודל או לחברה של הרשת האחרת'); if (p.cheaper) why.push('הכי זול ליחידה');
    if (!why.length) why.push(p.sure ? 'ראשון בדירוג, מתאים לבקשה' : 'ראשון בדירוג, לא בטוח שמתאים');
    return why.join('. ');
  }
  // שורה אחת מהרשימה, בכל הרשתות. rows: [{ name, row, cost }]. full: עם מה שהרשת החזירה
  function line({ ask, rows, why = null }, full = true) {
    const out = [`${text(ask)}${why == null ? '' : why ? `: לא בסכום המושווה, ${text(why, 160)}` : ': בסכום המושווה'}`];
    for (const { name, row: r, cost } of rows) {
      if (!r) { out.push(`- ${name}: עוד לא נבדק`); continue; }
      const p = r.pick; if (!p) out.push(`- ${name}: ${r.error ? `החיפוש נכשל, ${text(r.error)}` : 'לא נמצא'}`);
      else {
        out.push(`- ${name}: ${product(p, full)}. כמות ${num(r.qty)}${r.method === 'BY_WEIGHT' ? ' ק"ג' : ''}, סכום ${sum(cost)}${r.skip ? ', דילגו' : r.twin ? ', כבר בשורה אחרת' : r.on ? '' : ', מחכה לבחירה'}`);
        if (full) out.push(`-- נבחר כי: ${reason(r)}${r.pick.score != null ? ` (ציון ${num(r.pick.score)})` : ''}`);
        if (full && p.clues && Object.keys(p.clues).length) out.push(`-- עוד מהרשת: ${Object.entries(p.clues).slice(0, 10).map(([k, v]) => `${text(k, 30)}=${text(v, 30)}`).join(', ')}`);
      }
      if (!full) continue;
      const got = r.got?.length ? r.got : r.search ? [{ q: r.search, n: null }] : []; if (got.length) out.push(`-- חיפוש: ${got.slice(0, 5).map((g) => `"${text(g.q, 50)}"${g.n == null ? '' : ` ${g.n} תוצאות`}`).join(', ')}`);
      const rest = (r.options ?? []).filter((o) => o !== p).slice(0, 3), kept = new Set((r.options ?? []).map((o) => o.code)), lost = (r.got ?? []).flatMap((g) => g.first ?? []).filter((o, i, l) => !kept.has(o.code) && l.findIndex((x) => x.code === o.code) === i).slice(0, 3);
      if (rest.length) out.push(...rest.map((o, i) => `-- ${i ? 'ועוד' : 'אפשרויות'}: ${product(o)}${o.score != null ? ` (ציון ${num(o.score)})` : ''}`));
      if (lost.length) out.push(...lost.map((o, i) => `-- ${i ? 'ועוד' : 'נפסלו'}: ${product(o)}`));
    }
    return out;
  }
  // כמה שנכנס: קודם הפירוט המלא של הכול, ואם ארוך, מקצרים מהסוף. מה שנחתך נאמר.
  function squeeze(head, blocks, max) {
    const size = (l) => l.join('\n').length; let full = blocks.length, shown = blocks.length;
    const make = () => [...head, ...blocks.slice(0, shown).flatMap((b, i) => (i < full ? b.full : b.short)), ...(full < shown ? [`(קוצר: ${shown - full} שורות בלי מה שהרשתות החזירו)`] : []), ...(shown < blocks.length ? [`(נחתך: ${blocks.length - shown} שורות לא נכנסו לדיווח)`] : [])];
    while (size(make()) > max && full > 0) full--;
    while (size(make()) > max && shown > 1) { shown--; full = Math.min(full, shown); }
    return make();
  }
  const block = (x) => ({ full: line(x), short: line(x, false) });

  // מסך ההשוואה. shops: [{ name, sum, about, part, partAbout, count, delivery, minimum }]
  function compare({ title, shops, count, total, lines }, max = 5200) {
    const head = [`ההשוואה: ${text(title, 160)}`, `בסכום המושווה: ${count} מתוך ${total}`, ...shops.map((s) => `- ${s.name}: מושווה ${s.partAbout ? 'כ-' : ''}${num(s.part)}, כל מה שיש לו מחיר ${s.about ? 'כ-' : ''}${num(s.sum)} (${s.count} מתוך ${total}), משלוח ${s.delivery == null ? 'לא ידוע' : num(s.delivery)}, מינימום ${s.minimum == null ? 'לא ידוע' : num(s.minimum)}`), 'השורות:'];
    // קודם מה שיצא מהסכום, אחר כך מה שמשוער, ואז השאר
    const rank = (x) => (x.why ? 0 : x.rows.some((r) => r.cost?.about) ? 1 : 2); return squeeze(head, [...lines].sort((a, b) => rank(a) - rank(b)).map(block), max);
  }
  // שורה אחת שמישהו פתח
  const item = (x, max = 5200) => squeeze(['השורה:'], [block({ ...x })], max);
  // אחרי מילוי: מה הכנסנו ולפי איזה מחיר, מול מה שנקרא מהסל באתר
  function fill({ shop, good, failed = [], left = [], gone = [], old = [], sum: expected, unpriced = 0, delivery = null, site = null, error = null }, max = 5200) {
    const other = new Map((site?.items ?? []).map((x) => [String(x.code), x])), mine = new Set(good.map((r) => String(r.pick.code)));
    const head = [`המילוי ב${shop}: נכנסו ${good.length}${failed.length ? `, לא נכנסו ${failed.length}` : ''}`, `- חישבנו: מוצרים ${num(expected)}${unpriced ? ` (בלי ${unpriced} שנשקלים)` : ''}, משלוח ${delivery == null ? 'לא ידוע' : num(delivery)}`,
      site ? `- בסל באתר: מוצרים ${num(site.products)}, משלוח ${site.delivery == null ? 'לא נמצא' : num(site.delivery)}, סך הכול ${site.total == null ? 'לא נמצא' : num(site.total)}${site.items ? `, ${site.items.length} שורות` : ', בלי פירוט שורות'}` : `- בסל באתר: ${error ? `לא נקרא, ${text(error)}` : 'לא נקרא'}`];
    const row = (r) => { const x = other.get(String(r.pick.code)), t = [`- ${product(r.pick)}, כמות ${num(r.qty)}${r.method === 'BY_WEIGHT' ? ' ק"ג' : ''}${site?.items ? `. באתר: ${x ? `כמות ${num(x.qty)}, מחיר ${num(x.price)}${x.weighed ? ', נשקל' : ''}` : 'אין'}` : ''}`]; return { full: t, short: t }; };
    const extra = (site?.items ?? []).filter((x) => !mine.has(String(x.code))).map((x) => { const t = [`- רק באתר: "${text(x.name)}", כמות ${num(x.qty)}, מחיר ${num(x.price)}`]; return { full: t, short: t }; });
    const say = (list, label) => (list.length ? [`- ${label}: ${list.slice(0, 12).map((x) => text(x, 60)).join(' | ')}${list.length > 12 ? ` ועוד ${list.length - 12}` : ''}`] : []);
    const differs = (r) => { const x = other.get(String(r.pick.code)); return !site?.items ? 1 : !x ? 0 : Math.abs(x.qty - r.qty) > .001 || (x.price != null && Math.abs(x.price - (r.pick.price ?? 0)) > .009) ? 0 : 1; };
    return squeeze([...head, ...say(failed, 'לא נכנסו'), ...say(left, 'נשארו מחוץ לסל'), ...say(gone, 'הוסרו באתר, ולא נוספו שוב'), ...say(old, 'נשארו בסל ממילוי קודם')], [...extra, ...[...good].sort((a, b) => differs(a) - differs(b)).map(row)], max);
  }
  Sal.trace = { product, reason, line, item, compare, fill };
})();
