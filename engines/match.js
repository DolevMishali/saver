// מנוע התאמת המוצרים: מפריט ברשימה למוצר אחד בכל רשת. מחפש, מדרג, זוכר בחירות, ומיישר את הרשתות לאותו מוצר או לאותו גודל.
// הכללים עצמם הם פונקציות טהורות ב-core/. כאן רק הסדר ביניהם והפניות לרשתות.
// מנוע לא מכיר מסך: אין כאן document, ‏Sal.ui או desk. מה שהמסך צריך לדעת עובר ב-host:
//   chain(id)                המתאם של הרשת
//   state                    { items, ids, cur, cheapest, prefs }, תמיד המצב הנוכחי. רק items נכתב מכאן
//   load(key), save(key, v)  האחסון
//   policyOf(query)          מה לעשות כשהמוצר הרגיל אזל
//   savePacks(packs)         האריזות שנבחרו
//   changed()                משהו בשורות השתנה
//   say(text, undo)          הודעה למשתמש
//   onRow(entry, what)       'closed' השאלה נענתה, 'asking' מחכים לתשובה, 'replaced' השורה היא מוצר אחר
//
// entry: { n, item, rows: { [רשת]: row }, saved, ... }.  row: { search, options, pick, sure, qty, method, chosen, learned, on, ... }
(() => {
  const Sal = globalThis.Sal;
  const { rank, quantity, step, key, packPlan, widen, ordinary } = Sal.matcher;
  const { decide, certain, asks } = Sal.review;
  const { targets, has, takes, mine, closed } = Sal.align;
  const { ask, alias, recall, remember } = Sal.clarify;
  const R = Sal.request, L = Sal.like;

  const PARALLEL = 3;   // חיפושים במקביל בכל רשת
  const BARCODE_WAIT = 9000;
  const NO_PACK = 'האריזה המבוקשת לא נמצאה ברשת הזו', PICK_PACK = 'בחרו אריזה אחת להשוואה';

  function match({ chain, state, load, save, policyOf, savePacks, changed, say, onRow }) {
    const rowsOf = (e) => state.ids.map((id) => e.rows[id]);
    const names = (ids) => ids.map((id) => chain(id).name).join(' וב');
    // הפריט נערך או נמחק בזמן שחיכינו לרשת
    const moved = (e, item) => e.item !== item || !state.items.includes(e);

    // ---- בחירות זכורות ----
    const mem = {};
    const memory = async (id) => (mem[id] ??= (await load('picks:' + id)) ?? {});
    // תחליף חד-פעמי לא מוחק את המוצר הרגיל: כשהרגיל יחזור למלאי, הוא ייבחר שוב.
    function learn(id, query, r) {
      if (state.prefs.remember === false) return;
      if (r.usual && !r.usual.gone && r.pick.code !== r.usual.code) return;
      remember(mem[id], query, r.pick.code, r.search, { ...r.pick, kept: !!r.kept }, !!(r.chosen || r.own));
      return save('picks:' + id, mem[id]);
    }
    const memories = () => ({ ...mem });
    function setMemories(ids, list) {
      for (const id of ids) {
        mem[id] = list[id] ?? {};
        save('picks:' + id, mem[id]);
      }
    }
    // רק מהזיכרון של המנוע. מי שקורא מוחק גם מהאחסון
    function dropMemories() { for (const id of Object.keys(mem)) delete mem[id]; }

    // ---- תור: כמה חיפושים במקביל בכל רשת ----
    const lanes = {};
    function lane(id, job) {
      const l = (lanes[id] ??= { busy: 0, wait: [] });
      return new Promise((done) => {
        const run = async () => {
          l.busy++;
          try { done(await job()); } finally { l.busy--; l.wait.shift()?.(); }
        };
        if (l.busy < PARALLEL) run(); else l.wait.push(run);
      });
    }

    // ---- חיפוש ברשת אחת ----
    const order = (item, query, products, known) => rank({ ...item, query }, products, { cheap: state.cheapest, remembered: known?.code, own: known?.own ? known.code : null, prefs: state.prefs, intent: item.query });
    // got: מה הרשת החזירה בכל חיפוש, לפני הדירוג. לדיווח בלבד, ולא נשמר
    async function seek(id, query, got) {
      const list = await chain(id).search(query);
      if (got && got.length < 5) got.push({ q: query, n: list.length, first: list.slice(0, 6) });
      return list;
    }
    const find = async (id, item, query, known, got) => order(item, query, await seek(id, query, got), known);
    const fine = (list) => list.some((o) => o.sure);

    // מה שזכור לפריט הזה ברשת הזו: בחירה מהרשימה השמורה, ואחרת מהקניות הקודמות
    async function knownFor(id, item, saved) {
      if (saved?.chosen) return { query: saved.search, code: saved.code, barcode: saved.barcode ?? null, own: true, kept: saved.kept, name: saved.name };
      return state.prefs.remember === false ? null : recall(await memory(id), item.query);
    }
    // האתר מצא רק את המילה כמו שנכתבה: מנסים יחיד במקום רבים, ולהפך
    async function otherForms(id, item, search, options, known, got) {
      for (const q of R.forms(search)) {
        const more = await find(id, item, q, known, got);
        if (fine(more) || (!options.length && more.length)) { search = q; options = more; }
        if (fine(more)) break;
      }
      const base = !fine(options) && R.plainly(item.query);   // "בננות אורגניות" ואין: מציעים בננה, ושואלים
      if (base) {
        const more = order(item, item.query, await seek(id, base, got), known).filter((o) => o.produce || o.method === 'BY_WEIGHT');
        const codes = new Set(more.map((o) => o.code));
        if (more.length) { search = base; options = [...more, ...options.filter((o) => !codes.has(o.code))]; }
      }
      return { search, options };
    }
    // הבחירה השמורה לא בטוחה: היא מוצעת שנייה ברשימה, כדי שיהיה אפשר לבחור בה שוב
    function withDoubt(options, doubt) {
      const o = options.find((x) => x.code === doubt.code) ?? (doubt.inStock ? { ...doubt, sure: false, fit: false, score: 0, liked: 0, special: 0 } : null);
      return o && o !== options[0] ? [options[0], o, ...options.filter((x) => x !== o && x !== options[0])] : options;
    }

    // פריט אחד ברשת אחת. מחזיר שורה, גם כשהחיפוש נכשל (error)
    async function lookup(id, item, saved) {
      const t0 = Date.now(), got = [];
      let known = await knownFor(id, item, saved), doubt = null;
      try {
        const name = ordinary(item.query);   // "קמח רגיל" מחפשים כ"קמח"
        if (R.trust(item.query, known) === 'no') known = null;
        let search = known?.query ?? alias(name) ?? name;
        const found = await seek(id, search, got);
        R.saw(item.query, found);
        // בחירה שמורה עוברת את אותו כלל כמו תוצאה חדשה, עכשיו כשהרשת אמרה באיזה מדף היא
        const trust = R.trust(item.query, known, found), here = saved?.chosen && trust === 'no' ? 'ask' : trust;
        if (here !== 'yes') {
          if (here === 'ask') doubt = found.find((o) => o.code === known.code) ?? known;
          known = null;
        }
        let options = order(item, search, found, known);
        if (!options.length && search !== item.query) {
          search = item.query;
          options = await find(id, item, search, known, got);
        }
        if (known?.code && known.barcode && !options.some((o) => o.code === known.code)) {   // מוצר שנמצא לפי ברקוד לא תמיד מופיע בחיפוש לפי שם
          const p = await byCode(id, known.barcode);
          if (p?.code === known.code) options = order(item, search, [...options, p], known);
        }
        if (!fine(options) && !(known && options.some((o) => o.code === known.code))) ({ search, options } = await otherForms(id, item, search, options, known, got));
        // לא נמצא, או שנמצאו רק מוצרים אחרים שמתחילים באותה מילה: מחפשים שוב בשם מתאים או פשוט יותר
        let tried = [search];
        if (!known) {
          ({ search, options, tried } = await widen({
            item: search === name ? { ...item, query: name } : item, search, options,
            ask: (q) => seek(id, q, got), opts: { cheap: state.cheapest, prefs: state.prefs, intent: item.query }
          }));
        }
        if (!options.length) Sal.log.fault('search', { kind: 'notfound', store: id, item: { q: search } });
        // הרגיל אזל או נעלם: המדיניות של הפריט קובעת אם לקחת תחליף, לדלג או לשאול. בכל מקרה השורה מסומנת.
        const d = decide(options, { known, policy: policyOf(item.query) });
        if (doubt?.name && options.length) options = withDoubt(options, doubt); else doubt = null;
        return { item, search, options, tried, got, ...d, doubt: doubt?.name ?? null, own: !!known?.own && d.learned, paid: known?.price ?? null, ...(d.pick ? quantity(item, d.pick) : {}) };
      } catch (e) {
        return { item, search: item.query, options: [], pick: null, error: e.message, fault: Sal.log.fault('search', { store: id, item: item.query, error: e, ms: Date.now() - t0 }) };
      }
    }

    // ---- חיפוש בכל הרשתות ----
    async function search(e, list = state.ids) {
      await Promise.all(list.map((id) => searchIn(e, id)));
      await even(e);
    }
    // קודם אותו ברקוד, ואחר כך אותה חברה ואותו גודל, ואז אותו גודל
    async function even(e, told) {
      await shelf(e);
      await align(e, told);
      await fit(e);
    }
    // רשת אחת הראתה שזה פרי או ירק מהמדף, ורשת אחרת כבר בחרה משהו אחר באותו שם: מחפשים בה שוב, הפעם עם הכלל. פעם אחת לפריט.
    async function shelf(e) {
      const q = e.item.query;
      if (e.shelved === q || R.fresh(q) !== 'shelf' || state.ids.some((id) => !e.rows[id] || e.rows[id].busy)) return;
      e.shelved = q;
      const wrong = (r) => r.pick && certain(r) && !r.chosen && !r.own && !r.touched && !r.sent && !r.skip && R.suits(q, r.pick) !== true;
      await Promise.all(state.ids.filter((id) => wrong(e.rows[id])).map((id) => searchIn(e, id)));
    }
    async function searchIn(e, id) {
      const { item } = e, saved = e.saved?.[id];
      const r = await lane(id, () => lookup(id, item, saved));
      if (moved(e, item) || !state.ids.includes(id)) return;
      if (e.refinement && !saved?.chosen && r.search !== e.refinement) {
        e.rows[id] = r;
        await refine(e, e.refinement, [id]);
        return;
      }
      const s = e.saved?.[id];
      if (s && s.code === r.pick?.code) Object.assign(r, { method: s.method, qty: s.qty, touched: s.touched ?? true, sent: s.sent, sentAt: s.sentAt });
      // ניסיון חוזר יכול להסתיים אחרי שהמשתמש כבר שינה את המשקל ברשת אחרת
      const peer = rowsOf(e).find((a) => a?.touched && a.method === 'BY_WEIGHT' && a.on);
      if (peer && r.method === 'BY_WEIGHT' && r.pick && !r.touched) {
        const increment = step(r.pick, r.method);
        r.qty = +(Math.ceil(peer.qty / increment - 1e-6) * increment).toFixed(3);
        r.touched = true;
      }
      r.checkedAt = Date.now();
      e.rows[id] = r;
      settle();
    }

    // ---- אותו מוצר בכל הרשתות, לפי ברקוד (core/align.js) ----
    // מחפש ברשת אחת לפי ברקוד. null כשאין, כשהרשת לא עונה בזמן, או כשהיא לא יודעת לחפש כך.
    const codes = new Map();
    function byCode(id, barcode) {
      const k = `${id}|${barcode}`;
      if (codes.has(k)) return codes.get(k);
      if (!chain(id).byBarcode) return Promise.resolve(null);
      const late = () => new Promise((_, no) => setTimeout(() => no(Sal.site.fail('אין תשובה מהאתר', { kind: 'timeout' })), BARCODE_WAIT));
      const found = lane(id, () => Promise.race([chain(id).byBarcode(barcode).then((l) => l[0] ?? null), late()]).catch((x) => {
        codes.delete(k);
        Sal.log.fault('search', { store: id, error: x, byBarcode: true, quiet: true });
        return null;
      }));
      codes.set(k, found);
      return found;
    }
    // המוצר עם הברקוד הזה ברשת: מתוך מה שכבר נמצא, ואחרת בחיפוש לפי ברקוד
    // any: המשתמש בחר את המוצר הזה בעצמו ברשת אחרת, ולכן הוא מתאים גם אם הכלל היה פוסל אותו
    async function locate(e, id, barcode, any = false) {
      const r = e.rows[id], here = has(r, barcode);
      if (here) return any || R.suits(e.item.query, here) === true ? here : null;
      const p = await byCode(id, barcode);
      if (!p) return null;
      const known = r.options.find((o) => o.code === p.code);
      if (known) { known.barcode = barcode; return known; }
      return rank({ ...e.item, query: r.search }, [p], { prefs: state.prefs, intent: e.item.query, any })[0] ?? null;
    }
    // מוצר אחר נכנס לשורה, עם הכמות שכבר שונתה בו בפעם הקודמת
    function swapPick(e, id, p) {
      const r = e.rows[id], s = e.saved?.[id];
      Object.assign(r, { pick: p, note: null, error: null }, quantity(r.item, p));
      return s?.code === p.code ? { method: s.method, qty: s.qty, touched: s.touched ?? true } : null;
    }
    // שורה שאיש לא בחר בה עוברת למוצר שיש גם ברשתות האחרות. בחירה של המשתמש, מוצר זכור ו"הכי זול" נשארים כמו שהם.
    async function align(e, told = false) {
      const { item } = e, rows = () => rowsOf(e);
      if (state.ids.length < 2 || e.aligning || rows().some((r) => !r || r.busy)) return;
      if (e.packPlan) return completePack(e);
      if (state.cheapest) return;
      const want = targets(rows()).slice(0, 2), held = rows().some((r) => !closed(r) && mine(r));
      if (!want.length) return;
      let best = null;
      e.aligning = true;
      try {
        for (const barcode of want) {
          const any = rows().some((r) => r && (r.chosen || r.own) && r.pick?.barcode === barcode);
          const at = async (id) => {
            const r = e.rows[id];
            if (closed(r)) return null;
            if (mine(r)) return r.pick.barcode === barcode ? r.pick : null;
            return locate(e, id, barcode, any);
          };
          const found = Object.fromEntries(await Promise.all(state.ids.map(async (id) => [id, await at(id)])));
          if (moved(e, item)) return;
          const fits = state.ids.filter((id) => found[id] && (mine(e.rows[id]) || takes(e.rows[id], found[id], held)));
          if (!best || fits.length > best.fits.length) best = { barcode, found, fits, any };
          if (fits.length === state.ids.length) break;
        }
        if (state.cheapest || best.fits.length < 2) return;
        const changedIn = [];
        for (const id of best.fits) {
          const r = e.rows[id], p = best.found[id];
          if (!r || r.busy || mine(r) || !takes(r, p, held)) continue;   // בינתיים בחרו כאן משהו
          Object.assign(r, { matched: true, doubt: null, own: best.any });
          if (r.pick?.code === p.code) { r.pick.barcode ??= best.barcode; continue; }
          if (!r.options.includes(p)) r.options = [p, ...r.options];
          delete p.cheaper;
          Object.assign(r, swapPick(e, id, p));
          changedIn.push(id);
        }
        if (told && changedIn.length) say(`אותו מוצר נבחר גם ב${names(changedIn)}`);
      } finally { e.aligning = false; settle(); }
    }
    // חלב וקפה: האריזה נבחרת פעם אחת לכל הרשתות (resolvePack). ברשת שהחיפוש בשם לא החזיר בה את האריזה הזו, מחפשים אותה לפי ברקוד.
    async function completePack(e) {
      const plan = e.packPlan, one = plan.target && Object.values(plan.target.products)[0], { item } = e;
      if (!one?.barcode) return;
      const lacks = state.ids.filter((id) => { const r = e.rows[id]; return !plan.target.products[id] && !r.error && !r.sent && !r.skip; });
      if (!lacks.length) return;
      e.aligning = true;
      changed();
      try {
        for (const [id, p] of await Promise.all(lacks.map(async (id) => /** @type {[string, any]} */ ([id, await locate(e, id, one.barcode)])))) {
          if (moved(e, item)) return;
          const r = e.rows[id];
          if (!p?.inStock || !Sal.barcode.same(one, p)) continue;
          p.sure = true;
          if (!r.options.includes(p)) r.options = [...r.options, p];
        }
      } finally { e.aligning = false; settle(); }
    }

    // ---- אותו גודל בכל הרשתות, כשאין ברקוד משותף לכולן (core/like.js) ----
    const wantOf = (e) => (e.item.size && !e.item.units ? e.item.size : null);
    async function fit(e) {
      const { item } = e, rows = () => rowsOf(e), busy = () => rows().some((r) => !r || r.busy);
      const gone = () => moved(e, item) || state.cheapest || e.packPlan;
      if (state.ids.length < 2 || e.aligning || busy() || gone() || R.fresh(item.query)) return;
      if (rows().every((r) => r.pick) && L.judge(rows(), item.query).level === 'same' && !wantOf(e)) return;
      e.aligning = true;
      try {
        const want = wantOf(e), tried = (e.tried ??= new Set());
        const more = async (id, add) => {   // חיפוש אחד נוסף ברשת הזו. מה שחדש בו מצטרף לתוצאות
          const r = e.rows[id], q = `${r.search ?? item.query} ${add}`, k = `${id}|${q}`;
          if (closed(r) || mine(r) || !r.pick || tried.has(k)) return;
          tried.add(k);
          const found = await lane(id, () => chain(id).search(q)).catch((x) => { Sal.log.fault('search', { store: id, item: q, error: x, quiet: true }); return []; });
          if (e.rows[id] !== r) return;
          const have = new Set(r.options.map((o) => o.code));
          r.options = [...r.options, ...rank({ ...item, query: r.search }, found, { prefs: state.prefs, intent: item.query }).filter((o) => !have.has(o.code))];
        };
        if (want) await Promise.all(L.without(rows(), want).map((i) => more(state.ids[i], Sal.parser.amountText({ size: want }))));   // גודל שכתבו קודם לכול
        if (gone() || busy()) return;
        let p = L.plan(rows(), want);
        for (let turn = 0; turn < 2 && (!p || !p.full || (!turn && p.other.length)); turn++) {   // ברשת שחסר בה אותו דבר מחפשים עוד פעם או פעמיים: עם שם החברה, ואז עם הגודל
          const a = p?.anchor ?? e.rows[state.cur]?.pick;
          if (!a?.inStock) break;
          const add = turn ? L.label(a) : L.brandText(a, item.query);
          const lacks = p ? [...p.lacks, ...(turn ? [] : p.other)].map((i) => state.ids[i]) : state.ids.filter((id) => id !== state.cur);
          if (!add) continue;
          await Promise.all(lacks.map((id) => more(id, add)));
          if (gone() || busy()) return;
          p = L.plan(rows(), want) ?? p;
        }
        if (!p) return;
        state.ids.forEach((id, i) => {
          const r = e.rows[id], x = p.row[i];
          if (!x || mine(r)) return;
          let before = null;
          if (r.pick !== x.pick) {
            delete x.pick.cheaper;
            before = swapPick(e, id, x.pick);
            r.fitted = true;
          }
          r.times = 1;
          if (p.full && x.times > 1 && !item.size && !item.units && !r.touched && r.method === 'BY_UNIT') {   // 2 של 500 גרם מול קילו
            r.times = x.times;
            r.qty = quantity(r.item, x.pick).qty * x.times;
          }
          Object.assign(r, before);
        });
      } finally { e.aligning = false; e.sized = true; settle(); }
    }
    // גדלים שיש בכל הרשתות. נבחר אחד לבד, ומי שפותח את השורה יכול להחליף בבת אחת בכולן
    const sizesOf = (e) => (state.ids.length < 2 || e.item.units || e.packPlan ? [] : L.sizes(rowsOf(e)).filter((s) => s.shops.size === state.ids.length));
    // המשתמש בחר גודל: הוא קובע בכל הרשתות, ונשאר על הפריט
    function pickSize(e, size) {
      e.item = { ...e.item, size };
      e.tried = null;
      onRow(e, 'closed');
      for (const r of rowsOf(e)) {
        if (!r?.pick) continue;
        Object.assign(r, { item: { ...r.item, size }, learned: false, chosen: false, touched: false, matched: false, times: 1 });
        if (!r.packIssue) Object.assign(r, quantity(r.item, r.pick));
      }
      settle();
      fit(e);
    }

    // לבקשת המשתמש ממסך ההשוואה: אותו מוצר גם במקום בחירה קודמת. מתחילים מהמוצר של הרשת הנוכחית.
    async function level(e) {
      const { ids, cur } = state, { item } = e;
      const from = [cur, ...ids.filter((id) => id !== cur)].map((id) => e.rows[id]?.pick).filter((p) => p?.barcode && p.inStock);
      let best = null;
      e.aligning = true;
      changed();
      try {
        for (const p of from) {
          const found = await Promise.all(ids.map((id) => (e.rows[id]?.pick === p ? p : e.rows[id] && !e.rows[id].busy ? locate(e, id, p.barcode, true) : null)));
          if (moved(e, item)) return;
          const n = found.filter((x) => x?.inStock).length;
          if (!best || n > best.n) best = { n, found };
          if (n === ids.length) break;
        }
        const lacks = ids.filter((id, i) => !best?.found[i]?.inStock);
        if (best?.n > 1) {
          ids.forEach((id, i) => {
            const r = e.rows[id], p = best.found[i];
            if (!p?.inStock || r.pick === p) return;
            if (!r.options.includes(p)) r.options = [p, ...r.options];
            choose(e, r, p);
          });
        }
        e.apart = lacks.length ? { sig: sigOf(e), text: `לא מצאתי את אותו מוצר ב${names(lacks)}` } : null;
      } finally { e.aligning = false; settle(); }
    }
    const sigOf = (e) => rowsOf(e).map((r) => r?.pick?.code).join('|');

    // ---- אריזה אחת לכל הרשתות (חלב וקפה) ----
    const packKey = (e, query) => key(query) + '|' + (e.item.size ? e.item.size.value + e.item.size.unit : '');
    // נקבעת פעם אחת, אחרי שכל הרשתות ענו
    function resolvePack(e, selected) {
      const rows = rowsOf(e), { prefs } = state;
      if (e.loose || e.swap || rows.some((r) => !r || r.busy)) return;   // loose: בחרו מוצר שלא באריזות המוצעות, והשורה נבנית סביבו
      const queries = new Set(rows.filter((r) => r.pick).map((r) => r.search));
      const query = e.refinement || (ask(e.item.query) && queries.size === 1 ? [...queries][0] : e.item.query);
      if (ask(query)) {
        if (queries.size > 1 && /^(חלב|קפה)$/.test(query)) for (const r of rows) r.learned = r.chosen = r.answered = false;
        return;
      }
      const prefKey = packKey(e, query), options = Object.fromEntries(state.ids.map((id) => [id, e.rows[id]]));
      let token = selected || e.packToken || (prefs.remember !== false && prefs.packs?.[prefKey]);
      let plan = packPlan(query, e.item, options, token);
      if (!plan) return;
      if (!token && !plan.target) {   // המוצר הזכור בכל רשת הוא אותה אריזה, למשל אחרי שדרוג מגרסה שלא שמרה אריזות: לא שואלים שוב
        const known = state.ids.filter((id) => e.rows[id].learned && e.rows[id].pick?.inStock);
        if (known.some((id) => !plan.choices.some((c) => c.products[id] === e.rows[id].pick))) { e.loose = true; return; }   // הרגיל שלהם הוא מוצר שלא באריזות האלה
        const usual = known.length && plan.choices.find((c) => known.every((id) => c.products[id] === e.rows[id].pick));
        if (usual) { token = usual.token; plan = packPlan(query, e.item, options, token); }
      }
      if (selected) {
        e.packToken = selected;
        if (prefs.remember !== false) savePacks({ ...prefs.packs, [prefKey]: selected });
      }
      e.packPlan = plan;
      for (const id of state.ids) {
        const r = e.rows[id], pack = plan.target?.products[id];
        if (r.error || (!selected && r.sent)) continue;
        if (selected) r.skip = null;
        r.packIssue = pack ? null : plan.target || token || plan.explicit ? NO_PACK : PICK_PACK;
        if (!pack || (!selected && r.pick === pack)) continue;
        if (!selected && r.substitute) { r.packIssue = 'נדרש אישור לתחליף'; continue; }
        const qty = r.touched && r.method === pack.method ? r.qty : null;
        Object.assign(r, quantity(e.item, pack), { pick: pack, note: null, okay: null, substitute: null, chosen: !!selected, learned: !!token, answered: true, packed: true });
        if (qty) r.qty = qty;
        if (selected) learn(id, e.item.query, r);
      }
    }
    function pickPack(e, token) {
      resolvePack(e, token);
      onRow(e, 'closed');
      settle();
      even(e);
    }
    const mustPickPack = (r) => r.packIssue === PICK_PACK;

    // ---- מה ייכנס לסל ----
    const grow = (r, by) => { r.qty = +(r.qty + by).toFixed(3); r.touched = true; };
    const ready = (r) => !r.packIssue && certain(r) && r.pick.inStock && !r.skip && !r.busy && !r.error && !asks(r)
      && (!r.substitute || r.chosen || r.granted) && (!r.item.repeat || r.learned || r.chosen);
    // מוצר ודאי, במלאי, ופעם אחת בלבד, כי האתר דורס כמות קודמת.
    function settle() {
      const { ids } = state;
      for (const e of state.items) resolvePack(e);
      for (const id of ids) {
        const seen = new Map();
        for (const e of [...state.items].sort((a, b) => a.n - b.n)) {
          const r = e.rows[id];
          if (!r) continue;
          r.on = ready(r);
          r.twin = null;
          if (!r.on) continue;
          if (seen.has(r.pick.code)) { r.on = false; r.twin = seen.get(r.pick.code); } else seen.set(r.pick.code, e);
        }
      }
      // אותו מוצר בכל הרשתות: פשוט מגדילים את הכמות של השורה הראשונה
      for (const e of state.items) {
        const t = ids.length && e.rows[ids[0]]?.twin;
        if (!t || !ids.every((id) => e.rows[id] && e.rows[id].twin === t && e.rows[id].method === t.rows[id].method)) continue;
        if (e.item.size && !e.sized && ids.length > 1 && !state.cheapest && !e.packPlan) continue;   // "24 גלילים" ו"32 גלילים": קודם מחפשים את הגודל שכתבו
        for (const id of ids) grow(t.rows[id], e.rows[id].qty);
        state.items = state.items.filter((x) => x !== e);
        say(`${e.item.query} כבר ברשימה, הכמות גדלה`);
        return settle();
      }
      changed();
    }

    // ---- בחירה של המשתמש ----
    const kindOf = (e, r, p) => R.kind(e.item.query, p, {
      also: [e.refinement, r.search, r.pick && !e.swap ? R.title(r.pick) : null],
      peers: state.ids.flatMap((id) => e.rows[id]?.options ?? []).filter((o) => R.kind(e.item.query, o) === 'same')
    });
    function choose(e, r, p, extra = {}) {
      if (!p.inStock) return;
      const pack = e.packPlan?.choices.find((c) => state.ids.some((id) => e.rows[id] === r && c.products[id] === p));
      if (pack) return pickPack(e, pack.token);
      // מוצר מסוג אחר מזיז את כל השורה. כשהבקשה עוד לא הובנה, הבחירה היא התשובה למה התכוונו, והבקשה נשארת
      const id = state.ids.find((x) => e.rows[x] === r), sure = certain(r) || !!r.doubt || !!e.swap;
      const what = sure && !r.usual && p.code !== r.pick?.code ? kindOf(e, r, p) : 'same';
      if (what === 'other') return become(e, id, p);
      const old = { qty: r.qty, method: r.method };
      delete p.cheaper;
      Object.assign(r, {
        note: null, pick: p, learned: false, chosen: true, matched: false, error: null, substitute: null, granted: false, only: false, skip: null,
        doubt: null, packIssue: null, packed: false, fitted: false, own: false, kept: !!r.doubt && what === 'ask'
      }, quantity(r.item, p));
      if (r.touched && old.method === r.method && step(p, r.method) === 1) r.qty = Math.ceil(old.qty);
      Object.assign(r, extra);
      r.times = 1;
      e.swap = what === 'ask' && !r.kept ? id : e.swap === id ? null : e.swap;
      if (e.swap === id) { onRow(e, 'asking'); settle(); return; }   // לא ברור אם זה עדיין מה שביקשו: שואלים, ולא שומרים עד שעונים
      onRow(e, 'closed');
      learn(id, e.item.query, r);
      around(e, r);
    }
    // התשובה לשאלה ש-choose השאיר ב-e.swap: האם זה עדיין מה שביקשו
    function answerSwap(e, same) {
      const id = e.swap, r = e.rows[id];
      e.swap = null;
      if (!same) return become(e, id, r.pick);
      onRow(e, 'closed');
      r.kept = true;
      learn(id, e.item.query, r);
      around(e, r);
    }
    // אותו סוג, חברה או גודל אחר: הבקשה נשארת, ושאר הרשתות מחפשות את מה שנבחר. מה שנבחר בהן יחד עם האריזה הקודמת כבר לא מחייב
    async function around(e, r) {
      const olds = new Map();
      if (e.packPlan) {
        const { prefs } = state, drop = new Set([e.refinement, e.item.query, ...Object.values(e.rows).map((x) => x.search)].filter(Boolean).map((q) => packKey(e, q)));
        if (prefs.packs && prefs.remember !== false) savePacks(Object.fromEntries(Object.entries(prefs.packs).filter(([k]) => !drop.has(k))));   // האריזה הרגילה כבר לא הרגילה
        Object.assign(e, { packPlan: null, packToken: null, loose: true, tried: null });
        for (const x of Object.values(e.rows)) {
          if (x === r) continue;
          x.packIssue = null;
          if (!x.packed) continue;
          olds.set(x, x.touched ? x.qty : null);
          Object.assign(x, { chosen: false, learned: false, touched: false, packed: false, answered: true, matched: false });
        }
      }
      settle();
      await even(e, true);
      for (const [x, qty] of olds) if (qty && x.method === 'BY_UNIT') { x.qty = qty * (x.times > 1 ? x.times : 1); x.touched = true; }
      if (!olds.size) return;
      settle();
      for (const id of state.ids) if (olds.has(e.rows[id]) && e.rows[id].on) learn(id, e.item.query, e.rows[id]);   // גם הרגיל של הרשתות האחרות התחלף
    }
    // השורה הופכת למוצר שנבחר: הוא הבקשה מעכשיו, ובשאר הרשתות מחפשים אותו מההתחלה. מה שכבר בסל באתר נשאר ברישום (core/ledger.js), ולכן האזהרה עליו נשארת
    const FIELDS = ['item', 'rows', 'saved', 'packPlan', 'packToken', 'refinement', 'loose', 'tried', 'sized', 'shelved', 'apart', 'swap'];
    async function become(e, id, p) {
      const was = Object.fromEntries(FIELDS.map((k) => [k, e[k]])), old = e.rows[id], from = e.item.query, query = R.title(p);
      const count = p.method === 'BY_UNIT' && old.method === 'BY_UNIT' && (old.touched || e.item.count) ? old.qty : null;
      const item = { query, count: count > 1 ? Math.ceil(count) : null, size: null, group: e.item.group ?? null };
      delete p.cheaper;
      const r = { item, search: query, options: [p], tried: [query], pick: p, learned: false, chosen: true, own: true, error: null, substitute: null, skip: null, checkedAt: Date.now(), ...quantity(item, p) };
      Object.assign(e, { item, rows: { [id]: r }, saved: null, packPlan: null, packToken: null, refinement: null, loose: false, tried: null, sized: false, shelved: null, apart: null, swap: null });
      onRow(e, 'replaced');
      learn(id, query, r);
      settle();
      say(`השורה עברה מ${from} ל${query}`, () => { Object.assign(e, was); settle(); });
      const more = lane(id, () => find(id, item, query))
        .then((l) => { if (e.rows[id] === r) r.options = [p, ...l.filter((o) => o.code !== p.code)]; })
        .catch((x) => { Sal.log.fault('search', { store: id, item: query, error: x, quiet: true }); });
      await Promise.all([more, ...state.ids.filter((x) => x !== id).map((x) => searchIn(e, x))]);
      if (e.item !== item) return;
      settle();
      await even(e, true);
    }
    // תשובה על סוג המוצר חלה על כל הרשתות
    async function refine(e, query, only = state.ids) {
      const olds = {};
      if (query !== e.refinement) {
        Object.assign(e, { packToken: null, packPlan: null, loose: false });
        for (const r of Object.values(e.rows)) r.packIssue = null;
      }
      e.refinement = query;
      await Promise.all(only.map(async (id) => {
        const r = e.rows[id];
        if (!r) return;
        r.busy = true;
        settle();
        try {
          const got = [], options = await lane(id, () => find(id, e.item, query, null, got).catch((x) => x));
          if (e.refinement !== query || e.rows[id] !== r) return;
          if (options instanceof Error) throw options;
          if (!options.length) throw Sal.site.fail('לא נמצאו מוצרים כאלה. נסו אפשרות אחרת.', { kind: 'notfound' });
          const p = options[0];
          if (r.touched) olds[id] = r.qty;
          Object.assign(r, {
            checkedAt: Date.now(), search: query, got, fitted: false, options, pick: p, learned: false, chosen: false, matched: false, touched: false,
            answered: true, error: null, substitute: null, usual: null, granted: false, only: false, skip: null
          }, quantity(e.item, p));
        } catch (x) {
          Object.assign(r, { pick: null, options: [], error: x.message, fault: Sal.log.fault('search', { store: id, item: query, error: x }) });
        }
        r.busy = false;
      }));
      if (e.refinement !== query) return;   // בינתיים בחרו סוג אחר
      onRow(e, 'closed');
      settle();
      await even(e);
      // רק עכשיו הבחירה נשמרת: קודם מחפשים מוצר שיש בכל הרשתות
      for (const id of only) {
        const r = e.rows[id];
        if (!r?.answered || r.busy || r.search !== query || !r.pick) continue;
        if (olds[id] && r.method !== 'BY_WEIGHT') { r.qty = Math.ceil(olds[id]); r.touched = true; }
        if (!r.chosen && certain(r) && r.pick.inStock && !Sal.review.isLoose(r)) r.chosen = true;
      }
      settle();
      for (const id of only) { const r = e.rows[id]; if (r?.chosen && r.on && !r.packIssue) learn(id, e.item.query, r); }
    }

    return {
      search, even, lookup, lane, settle, grow,
      choose, refine, pickSize, pickPack, answerSwap, level,
      sizesOf, sigOf, mustPickPack,
      memory, learn, memories, setMemories, dropMemories
    };
  }
  (Sal.engines ??= {}).match = match;
})();
