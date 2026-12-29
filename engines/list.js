// מנוע הבנת הרשימה: מטקסט, הקלטה, תמונה או מתכון לפריטים, ומה שקורה לפריטים ברשימה (הוספה, איחוד, עריכה, כמות, שמירה).
// הכללים עצמם ב-core/parser.js, ‏core/speech.js, ‏core/scan.js ו-core/recipe.js. איזה מוצר מתאים לכל פריט: engines/match.js.
// מנוע לא מכיר מסך. מה שהוא צריך עובר ב-host:
//   state            { items, ids, cur }, תמיד המצב הנוכחי. רק items נכתב מכאן
//   match            מנוע ההתאמה
//   fetchPage(url)   הבאת דף של מתכון
//   onRow(entry, what)
//
// פריט (item): { query, count, size, group, ... }.  שורה ברשימה (entry): { n, item, rows: { [רשת]: row }, saved }
(() => {
  const Sal = globalThis.Sal;
  const { parse } = Sal.parser, { key, quantity, step } = Sal.matcher, { certain } = Sal.review, { kept } = Sal.speech;

  function list({ state, match, fetchPage, onRow }) {
    const { search, even, settle, grow, learn } = match;
    let seq = 0;

    // ---- ממקור כלשהו לפריטים ----
    const fromText = (text) => parse(text);

    // שורות של הקלטה: מה ייכנס, מה להציע בצד, והאם הכול ברור כל כך שאפשר לסיים בלי לשאול
    function fromSpeech(rows) {
      const inside = kept(rows), first = (r, i) => rows.findIndex((x) => x.item && x.item.query === r.item.query && (!x.out || x.out === r.out)) === i;
      const offers = rows.filter((r, i) => r.item && ['maybe', 'not', 'gone'].includes(r.out) && first(r, i));
      return {
        items: inside.filter((r) => r.item).map((r) => r.item),
        offers,
        clear: inside.every((r) => r.item && !r.why.length && !r.whose) && !offers.some((r) => r.out === 'maybe')
      };
    }

    // מה שהזיהוי בטלפון ראה. מסומן מראש רק מה שבטוח
    const fromPhoto = (seen) => Sal.scan.scan(seen).map((f) => ({
      item: f.query ? { query: f.query, count: f.count > 1 ? f.count : null, size: f.size, group: null } : null,
      status: f.status, bare: f.query && !f.type, on: f.status === 'sure', box: f.box
    }));

    // קישור למתכון, או רשימת מרכיבים שהודבקה. g: המרכיב כמו שהוא במתכון
    async function fromRecipe(value) {
      const url = Sal.recipe.link(value);
      const found = url ? Sal.recipe.fromHtml(await fetchPage(url)) : { name: 'המרכיבים שלך', lines: value.split(/\n+/) };
      const all = found ? Sal.recipe.ingredients(found.lines) : [];
      if (!all.length) throw Sal.site.fail('לא מצאתי כאן רשימת מרכיבים. אפשר להעתיק אותה מהאתר ולהדביק כאן.', { kind: 'unread', lines: found?.lines.length ?? 0 });
      return { name: found.name, list: all.map((g) => ({ g, item: { ...(parse(g.line)[0] ?? { query: g.query, count: null, size: null, group: null }), units: true } })) };
    }
    // מה יש מהפריט הזה ברשתות, לפני שהוא ברשימה. sure: איפה יש מוצר ודאי. maybe: נמצא רק מוצר שלא בטוח שהוא המתאים
    async function probe(item) {
      const { ids } = state, found = await Promise.all(ids.map((id) => match.lane(id, () => match.lookup(id, item))));
      const sure = ids.filter((id, i) => certain(found[i]) && found[i].pick.inStock);
      return { rows: Object.fromEntries(ids.map((id, i) => [id, found[i]])), sure, maybe: !sure.length && found.some((r) => r.options.some((o) => o.inStock)) };
    }

    // ---- הרשימה ----
    const byName = (query) => state.items.find((e) => key(e.item.query) === key(query));
    const alike = (a, b) => key(a.query) === key(b.query) && a.size?.unit === b.size?.unit && a.size?.value === b.size?.value;

    // מוסיף לרשימה ומחזיר פעולת ביטול. rows: תוצאות חיפוש שכבר יש (ממתכון).
    function put(items, rows = []) {
      const undo = [], fresh = [];
      items.forEach((item, i) => {
        const same = [...state.items, ...fresh].find((e) => alike(e.item, item));
        if (!same) { fresh.push({ n: ++seq, item, rows: rows[i] ?? {} }); return; }
        const old = same.item;
        let grew = false;
        for (const id of state.ids) {
          const r = same.rows[id];
          if (!r?.pick) continue;
          const q = quantity(item, r.pick);
          if (q.method !== r.method) continue;
          grow(r, q.qty);
          undo.push(() => grow(r, -q.qty));
          grew = true;
        }
        if (grew) return;
        same.item = { ...old, count: (old.count ?? 1) + (item.count ?? 1) };
        if (state.items.includes(same)) search(same);
        undo.push(() => { same.item = old; search(same); });
      });
      state.items = [...fresh, ...state.items];
      if (fresh.length) Sal.log.step('list', { kind: 'added', count: fresh.length });
      settle();
      for (const e of fresh) {
        const need = state.ids.filter((id) => !e.rows[id]);
        if (need.length) search(e, need); else even(e);
      }
      return () => {
        undo.forEach((f) => f());
        state.items = state.items.filter((e) => !fresh.includes(e));
        settle();
      };
    }
    function add(text) {
      const items = fromText(text);
      if (items.length) put(items);
      return items.length;
    }
    // הסרה וניקוי מחזירים פעולת ביטול
    function remove(e) {
      const at = state.items.indexOf(e);
      state.items = state.items.filter((x) => x !== e);
      settle();
      return () => { state.items.splice(at, 0, e); settle(); };
    }
    function clear() {
      const old = state.items;
      state.items = [];
      settle();
      return () => { state.items = old; settle(); };
    }
    // עריכת הטקסט: מחפשים מחדש בכל הרשתות, וזוכרים את התיקון לפעם הבאה
    async function edit(e, text) {
      const [item, ...more] = fromText(text);
      if (!item) return;
      const was = e.item, lost = state.ids.filter((id) => e.rows[id] && !e.rows[id].pick);
      item.group ??= was.group;
      Object.assign(e, { item, packToken: null, packPlan: null, refinement: null, loose: false, swap: null, rows: {}, saved: null });
      onRow(e, 'replaced');
      settle();
      if (more.length) put(more);
      await search(e);
      for (const id of lost) if (e.item === item && e.rows[id]?.on) learn(id, was.query, e.rows[id]);
    }
    // הכמות משתנה בכל הרשתות: ביחידות צעד אחד בכל רשת, ובמשקל לאותו משקל. מחזיר false כשלא נשאר כלום, ואז השורה יורדת
    function change(e, dir) {
      const a = e.rows[state.cur], kg = (r) => r.method === 'BY_WEIGHT';
      if (!a?.pick) return false;
      a.skip = null;
      const steps = (r) => step(r.pick, r.method) * (r.times > 1 && !kg(r) ? r.times : 1);   // 2 של 500 גרם מול קילו: מוסיפים עוד 2
      const next = +(a.qty + dir * steps(a)).toFixed(3);
      if (next <= 1e-6) return false;
      for (const id of state.ids) {
        const r = e.rows[id];
        if (!r?.pick) continue;
        const s = steps(r);
        if (r === a) r.qty = next;
        else if (kg(r) && kg(a)) r.qty = +(Math.max(1, Math.ceil(next / s - 1e-6)) * s).toFixed(3);
        else r.qty = +Math.max(s, r.qty + dir * s).toFixed(3);
        r.touched = true;
      }
      settle();
      return true;
    }

    // ---- שמירה וטעינה ----
    const saved = (r) => ({
      code: r.pick.code, barcode: r.pick.barcode ?? undefined, name: r.pick.name, search: r.search, chosen: r.chosen, kept: r.kept || undefined,
      method: r.method, qty: r.qty, touched: !!r.touched, sent: r.sent, sentAt: r.sentAt
    });
    // גם רשת שכבויה עכשיו: מה שנבחר בה נשמר
    const keep = (e) => Object.fromEntries(Object.keys(Sal.chains).map((id) => [id, e.rows[id]?.pick ? saved(e.rows[id]) : e.saved?.[id]]).filter(([, v]) => v));
    const snapshot = () => state.items.map((e) => ({ item: e.item, packToken: e.packToken, refinement: e.refinement, loose: e.loose || undefined, q: keep(e) }));
    function restore(items) {
      state.items = items.map((x, i) => ({ n: seq + items.length - i, item: x.item, packToken: x.packToken, refinement: x.refinement, loose: x.loose, saved: x.q, rows: {} }));
      seq += items.length;
      settle();
      state.items.forEach((e) => search(e));
    }
    // בחירה מחדש לפי ההגדרות. מה שהמשתמש בחר ביד נשאר, וכמויות נשמרות כשהמוצר לא מתחלף.
    function again() {
      for (const e of state.items) {
        if (state.ids.some((id) => e.rows[id]?.chosen)) continue;
        e.saved = keep(e);
        e.rows = {};
        search(e);
      }
      settle();
    }

    return { fromText, fromSpeech, fromPhoto, fromRecipe, probe, byName, put, add, remove, clear, edit, change, snapshot, restore, again };
  }
  (Sal.engines ??= {}).list = list;
})();
