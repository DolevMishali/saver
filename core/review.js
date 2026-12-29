// "רגע לפני שממלאים": מה קורה כשהמוצר הרגיל אזל, ואילו מוצרים צריכים החלטה לפני שהסל מתמלא.
// הכול כאן פונקציות טהורות, בלי ממשק: panel.js שומר את המצב, ui/review.js מצייר.
(() => {
  const Sal = globalThis.Sal;
  const { words, stem, same, key } = Sal.text, { packSize, packUnits, specials, FILLER } = Sal.matcher, { perUnit } = Sal.basket;
  const shekel = (n) => `${n.toFixed(2)} ₪`;

  // ---- מדיניות תחליף: מה מותר לעשות לבד כשהמוצר הרגיל אזל ----
  // null = לשאול (ברירת המחדל). 'brand' ו-'size' אפשר לשלב.
  const POLICIES = [['ask', 'לשאול אותי'], ['only', 'רק זה'], ['brand', 'חברה אחרת בסדר'], ['size', 'אריזה אחרת בסדר'], ['skip', 'לדלג']];
  const has = (policy, id) => (policy ? policy.split('+').includes(id) : id === 'ask');
  function toggle(policy, id) {
    if (id === 'ask') return null;
    if (id === 'only' || id === 'skip') return policy === id ? null : id;
    const now = ['brand', 'size'].filter((x) => has(policy, x)), next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    return ['brand', 'size'].filter((x) => next.includes(x)).join('+') || null;
  }

  // true / false, או null כשאי אפשר לדעת
  const sameBrand = (a, b) => (key(a.brand) && key(b.brand) ? key(a.brand) === key(b.brand) : null);
  function sameSize(a, b) {
    if (a.method === 'BY_WEIGHT' && b.method === 'BY_WEIGHT') return true;
    const x = packSize(a.unit), y = packSize(b.unit); if (x && y) return x.unit === y.unit && x.value === y.value;
    const m = packUnits(a.unit), n = packUnits(b.unit); return m && n ? m === n : null;
  }
  // אותו סוג מוצר: כל המילים של הרגיל (בלי שם החברה) נמצאות גם בתחליף, בלי אחוז שומן, טעם או גרסה אחרים.
  function sameKind(a, b) {
    const own = (p) => { const brand = words(p.brand).map(stem); return words(p.name).map(stem).filter((w) => !FILLER.has(w) && !brand.some((t) => same(t, w)) && (!/^\d/.test(w) || w.includes('%'))); };
    const x = own(a), y = own(b), extra = y.filter((w) => !x.some((t) => same(t, w)));
    return x.length > 0 && x.every((w) => y.some((t) => same(t, w))) && extra.length <= 1 && !extra.some((w) => /\d/.test(w)) && String(specials(a.name)) === String(specials(b.name));
  }
  // מחיר ליחידת מידה אם אפשר, ואחרת מחיר האריזה כשהגודל זהה
  function ratio(a, b) {
    const x = perUnit(a), y = perUnit(b); if (x && y && x.base === y.base && y.value > 0) return x.value / y.value;
    return sameSize(a, b) && a.price != null && b.price > 0 ? a.price / b.price : null;
  }
  function allows(policy, usual, o) {
    if (!o.inStock || !o.sure || !usual.name || !sameKind(usual, o)) return false;
    const r = ratio(o, usual); if (r == null || r > 1.3) return false;   // מחיר לא ידוע או יקר בהרבה: שואלים, לא מאשרים לבד
    if (has(policy, 'brand') && has(policy, 'size')) return true;
    return has(policy, 'brand') ? sameSize(usual, o) === true : has(policy, 'size') ? sameBrand(usual, o) === true : false;
  }

  // בוחר מוצר מהתוצאות המדורגות. known: מה שזכור מהפעם הקודמת.
  // substitute: משפט על הרגיל שאיננו. granted: נבחר לבד כי המדיניות מרשה. skip: המדיניות אומרת לדלג.
  function decide(options, { known = null, policy = null } = {}) {
    const top = options[0] ?? null, code = known?.code ?? null, found = code ? options.find((o) => o.code === code) ?? null : null;
    const none = { pick: top, learned: !!found && top === found, substitute: null, usual: null, granted: false, only: false, skip: null };
    if (!code || found?.inStock) return top && !top.inStock && policy === 'skip' ? { ...none, skip: 'policy' } : none;
    const usual = found ?? { ...known, gone: true }, name = usual.name ?? known.name;
    const why = found ? `הרגיל אזל: ${name}` : name ? `הרגיל לא נמצא: ${name}` : 'הרגיל לא נמצא', gone = { ...none, usual, substitute: why };
    if (policy === 'skip') return { ...gone, pick: found, learned: !!found, skip: 'policy' };
    if (policy === 'only') return { ...gone, pick: found, learned: !!found, only: true };
    const ok = policy && options.find((o) => o !== found && allows(policy, usual, o));
    if (ok) return { ...gone, pick: ok, learned: false, granted: true };
    return { ...gone, learned: !!found && top === found, substitute: top?.inStock ? why : null };
  }

  // ---- מה צריך החלטה ----
  // matched: אותו ברקוד כמו מוצר ודאי ברשת אחרת
  // doubt: השם של בחירה שמורה שאולי לא מתאימה לבקשה. עד שעונים, שום דבר לא נבחר לבד
  const certain = (r) => !!r.pick && (r.chosen || (!r.doubt && (r.pick.sure || r.learned || !!r.matched)));
  const isLoose = (r) => !!r.pick && !r.pick.produce && !r.item.size && r.options.some((o) => o.fit && o.inStock && o.method === 'BY_WEIGHT' && !o.produce);
  const settled = (r) => !!(r.chosen || r.learned);
  // השאלה הפתוחה על השורה: סוג המוצר, האם זה בכלל המוצר, או כמה לשקול
  function asks(r) {
    if (!r.pick) return null;
    if (Sal.clarify.ask(r.item.query) && !r.answered && !settled(r)) return 'kind';
    if (!certain(r) || (r.item.repeat && !settled(r))) return 'match';
    return isLoose(r) && !settled(r) && !r.touched ? 'amount' : null;
  }
  // שתי אריזות שמתאימות באותה מידה, והרשימה לא אומרת איזו
  function rival(r) {
    const p = r.pick, a = packSize(p.unit); if (!a || r.packIssue || r.item.size || settled(r) || r.answered || p.cheaper) return null;
    return r.options.find((o) => { const b = o !== p && o.inStock && o.sure && o.special === p.special && Math.abs(p.score - o.score) <= 1.5 ? packSize(o.unit) : null; return b && b.unit === a.unit && Math.max(a.value, b.value) / Math.min(a.value, b.value) >= 1.5; }) ?? null;
  }
  const packFor = (p, unit) => { if (unit !== 'pcs') return packSize(p.unit); const n = Sal.like?.sizeOf(p).pcs; return n ? { value: n, unit } : null; };
  const big = (v, unit) => (unit === 'pcs' ? `${v} ${Sal.like?.PLURAL['גליל']}` : unit === 'g' ? (v >= 1000 ? `${+(v / 1000).toFixed(2)} ק"ג` : `${Math.round(v)} גרם`) : v >= 1000 ? `${+(v / 1000).toFixed(2)} ליטר` : `${Math.round(v)} מ"ל`);

  // others: [{ name, row }] של אותו פריט ברשתות האחרות. סדר הרשימה הוא סדר החשיבות.
  function reasons(r, { shop = '', others = [], sent = false } = {}) {
    if (!r || r.busy || r.skip) return [];
    const p = r.pick, out = [], add = (kind, text) => out.push({ kind, text });
    const there = others.filter((o) => o.row?.pick?.inStock && certain(o.row)), also = there.length ? ` יש ב${there.map((o) => o.name).join(' וב')}.` : '';
    if (r.packIssue) return [{kind:'pack',text:r.packIssue}];
    if (r.error && !p) return [{ kind: 'error', text: r.error }];
    if (!p) return [{ kind: 'missing', text: `${r.only ? `${r.substitute}, וביקשתם רק אותו.` : `לא נמצאה התאמה בחיפוש ב${shop}.`}${also}` }];
    if (!p.inStock) return [{ kind: 'out', text: `אזל ב${shop}${r.only ? ', וביקשתם רק אותו' : ''}.${also}` }];
    if (r.twin) return [{ kind: 'twin', text: `זה אותו מוצר כמו "${r.twin.item.query}", והוא ייכנס רק פעם אחת.` }];
    if (r.substitute && !r.granted && !r.chosen) add('substitute', `${r.substitute}. זה התחליף שמצאתי.`);
    const open = asks(r);
    if (open === 'kind') add('kind', 'לא כתבתם איזה סוג.');
    if (open === 'match') add('match', r.doubt ? `בפעם הקודמת נבחר "${r.doubt}". לא בטוח שהתכוונתם אליו.` : 'לא בטוח שזה המוצר שהתכוונתם אליו.');
    if (open === 'amount') add('amount', 'נמכר לפי משקל, ולא כתבתם כמה.');
    const other = !open && !out.length && rival(r); if (other) add('close', `יש גם ${other.unit}, ושתי האריזות מתאימות לרשימה.`);
    if (p.cheaper && !r.chosen) add('cheaper', `זול ב-${p.cheaper.pct}% ליחידה מ"${p.cheaper.than}".`);
    if (p.inCart != null && p.inCart !== r.qty && !sent) add('cart', `כבר יש בסל שלכם באתר (${p.inCart}). הכמות תוחלף.`);
    // כמות: הרבה יותר מהרגיל, המרה של הרשת, או אריזות שיוצאות רחוק ממה שביקשתם
    const kg = r.method === 'BY_WEIGHT', want = r.item.size, pack = kg ? null : packFor(p, want?.unit);
    if (!r.touched && (kg ? r.qty >= 5 : r.qty > 10)) add('qty', kg ? `${r.qty} ק"ג, זה הרבה. לבדוק?` : `${r.qty} יחידות, זה הרבה. לבדוק?`);
    else if (!r.touched && !settled(r) && r.note?.startsWith('נמכר')) add('qty', r.note);
    else if (!r.touched && !settled(r) && want && pack && pack.unit === want.unit) {
      const ask = want.value * (r.item.count ?? 1), got = pack.value * r.qty;
      if (Math.abs(got / ask - 1) > .25) add('qty', `ביקשתם ${big(ask, want.unit)}, ויוצא ${big(got, want.unit)}.`);
    }
    // מחיר: קפץ מאז הפעם הקודמת, או גבוה בהרבה מרשת אחרת
    if (p.price != null) {
      if (r.learned && r.paid != null && p.price > r.paid * 1.3 && p.price - r.paid >= 3) add('price', `התייקר: בפעם הקודמת ${shekel(r.paid)}, עכשיו ${shekel(p.price)}.`);
      else if (!settled(r) && open !== 'match') for (const o of others) {
        const q = o.row?.on ? o.row.pick : null, x = q && ratio(p, q);
        if (x >= 1.5 && p.price * (1 - 1 / x) >= 5) { add('price', `יקר ב-${Math.round((x - 1) * 100)}% מאשר ב${o.name}.`); break; }
      }
      if (p.method === 'BY_PACKAGE' && !settled(r)) add('weigh', `חבילה שנשקלת בחנות, ${shekel(p.price)} לק"ג. המחיר הסופי לפי המשקל.`);
    }
    return out;
  }

  // ---- אישור: תקף לאותו מוצר ולאותה כמות, ולסיבות שהוצגו. סיבה חדשה או מחיר שקפץ מחזירים את השאלה. ----
  const stamp = (r) => `${r.pick?.code}|${r.method}|${r.qty}`;
  const approve = (r, list) => { r.okay = { stamp: stamp(r), price: r.pick?.price ?? null, kinds: [...new Set([...(r.okay?.stamp === stamp(r) ? r.okay.kinds : []), ...list.map((x) => x.kind)])] }; };
  function pending(r, info) {
    const list = reasons(r, info), ok = r?.okay?.stamp === (r && stamp(r)) ? r.okay : null;
    return ok ? list.filter((x) => !ok.kinds.includes(x.kind) || (x.kind === 'price' && r.pick.price > (ok.price ?? 0) * 1.1)) : list;
  }

  // ---- מה השתנה בין הבדיקה הקודמת לבדיקה שלפני המילוי ----
  const costOf = (r) => Sal.basket.amount(r);
  // מה שצריך לזכור משורה לפני שבודקים אותה שוב
  const noted = (r) => { const c = costOf(r); return { code: r.pick.code, name: r.pick.name, price: r.pick.price, branch: r.pick.branch ?? null, byKilo: r.pick.method !== 'BY_UNIT', sum: c?.sum ?? 0, about: !!c?.about }; };
  // list: [{ was: noted(row), row: השורה אחרי הבדיקה, missed: האתר לא ענה עליה }].
  // open: כמה מוצרים אזלו בלי תחליף ודאי. before ו-after: סכום המוצרים. גם שינוי של אגורה אחת נספר.
  function changes(list) {
    const lines = [], missed = []; let open = 0, before = 0, after = 0, branch = null, about = false;
    for (const { was, row, missed: silent } of list) {
      const now = row.on ? costOf(row) : null; before += was.sum; after += now?.sum ?? 0; about ||= was.about || !!now?.about;
      if (silent) { missed.push(was.name); continue; }
      const p = row.pick, per = was.byKilo ? ' לק"ג' : '';
      if (!p || p.code !== was.code || !p.inStock) {
        const swapped = row.on && p?.code !== was.code; if (!swapped && !row.skip) open++;
        lines.push({ kind: swapped ? 'swap' : 'gone', name: was.name, text: swapped ? `אזל, ובמקומו ${p.name}` : row.skip ? 'אזל. מדלגים, כמו שביקשתם' : 'אזל או כבר לא נמכר' }); continue;
      }
      if (was.branch && p.branch && p.branch !== was.branch) branch ??= { from: was.branch, to: p.branch };
      if (p.price !== was.price) lines.push({ kind: 'price', name: was.name, text: p.price == null ? 'המחיר כבר לא ידוע' : was.price == null ? `${shekel(p.price)}${per}` : `${shekel(was.price)}${per}, ועכשיו ${shekel(p.price)}${per}` });
      else if (now && Math.abs(now.sum - was.sum) >= .005) lines.push({ kind: 'price', name: was.name, text: `${shekel(was.sum)}, ועכשיו ${shekel(now.sum)}` });   // מבצע שהתחיל או נגמר
    }
    return { lines, open, before: +before.toFixed(2), after: +after.toFixed(2), about, branch, missed, any: lines.length > 0 || missed.length > 0 || !!branch };
  }
  Sal.review = { POLICIES, has, toggle, allows, decide, certain, isLoose, asks, rival, reasons, approve, pending, noted, changes };
})();
