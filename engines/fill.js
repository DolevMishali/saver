// מנוע מילוי הסל: מה מחכה להחלטה, בדיקה חוזרת רגע לפני, הוספה של כל מוצר, ומה בסוף באמת בסל.
// הכללים עצמם ב-core/review.js וב-core/ledger.js (הרישום של מה שהכנסנו).
// שום דבר כאן לא לוחץ על הזמנה או תשלום, ומוצר שמחכה להחלטה לא נשלח.
// מנוע לא מכיר מסך. host:
//   state                    { items, ids, cheapest, prefs }, תמיד המצב הנוכחי
//   chain(id), shopInfo(id)  המתאם של הרשת, והמשלוח
//   checkLogin               באפליקציה בודקים חיבור לחשבון לפני המילוי. בתוסף המשתמש כבר באתר
//   match, compare           המנועים האחרים
//   load(key), save(key, v), policyOf(query), changed()
(() => {
  const Sal = globalThis.Sal, G = Sal.ledger, R = Sal.request;
  const { rank, quantity } = Sal.matcher, { decide, noted, changes, pending, reasons, approve } = Sal.review, { money, kg, weight } = Sal.line;

  const FRESH = 2 * 60 * 1000;   // מוצר שנבדק בשתי הדקות האחרונות לא נבדק שוב
  const GIVE_UP = 3;   // אחרי שלוש תקלות ברצף האתר כנראה לא זמין או חוסם, ולא ממשיכים לפנות אליו
  const UNKNOWN = ['timeout', 'net', 'replaced', 'load'];   // תקלות שאחריהן אי אפשר לדעת אם המוצר נכנס
  const few = (list) => (list.length > 3 ? `${list.slice(0, 3).join(', ')} ועוד ${list.length - 3}` : list.join(', '));

  function fill({ state, chain, shopInfo, checkLogin, match, compare, load, save, policyOf, changed }) {
    const { settle, lane, learn } = match, { loading } = compare;

    // ---- הרישום של מה שהכנסנו לסל של כל רשת. נשמר מיד, כי האפליקציה יכולה להיסגר באמצע מילוי ----
    const books = {};
    const open = async (id) => (books[id] ??= G.prune((await load('cart:' + id)) ?? {}));
    const keep = (id) => save('cart:' + id, books[id]);
    function dropBooks() { for (const id of Object.keys(books)) delete books[id]; }
    const ours = (id, r) => !!G.mine(books[id], r);

    // ---- מה מחכה להחלטה ----
    // המשתמש לא נגע באתר בכמות שהכנסנו, או שלא נגע ברשימה: אין מה לשאול לפני שמחליפים כמות
    function untouched(id, r) {
      const x = G.mine(books[id], r);
      return !!x && (r.pick.inCart == null || G.same(r.pick.inCart, x.qty) || (r.method === x.method && G.same(r.qty, x.qty)));
    }
    const info = (e, id) => ({ shop: chain(id).name, others: state.ids.filter((x) => x !== id).map((x) => ({ name: chain(x).name, row: e.rows[x] })), sent: untouched(id, e.rows[id]) });
    // מה שכבר נכנס לסל ולא השתנה לא נשאל שוב
    function waits(e, id) {
      const r = e.rows[id];
      return !r || (G.inside(books[id], r) && (r.pick.inStock || r.pick.inCart != null)) ? [] : pending(r, info(e, id));
    }
    const toCheck = (id) => state.items.filter((e) => waits(e, id).length);
    // המשתמש אישר את הכרטיס
    function accept(e, id) {
      const r = e.rows[id], list = reasons(r, info(e, id));
      if (r.packIssue || e.swap === id) return;
      if (!r.twin && r.pick?.inStock) { r.chosen = true; r.answered = true; }
      approve(r, list);
      if (r.chosen) learn(id, e.item.query, r);
      settle();
    }

    // ---- מה נשאר בסל באתר, וכבר לא ברשימה ----
    const filling = new Set();
    // קורא את הסל מהאתר ומיישר לפיו את הרישום. מחזיר קוד -> כמות, או null כשאי אפשר לדעת: זה לא אותו דבר כמו סל ריק.
    // idle: קריאה ברקע. אם בינתיים התחיל מילוי, התשובה כבר ישנה ולא נוגעים ברישום.
    async function readCart(id, idle = false) {
      const shop = chain(id), book = await open(id);
      if (!shop.cart) return null;
      const sample = Object.entries(book).filter(([, x]) => x.sure && !x.gone).map(([code, x]) => ({ code, q: x.q }))[0];
      let site = null;
      try { site = await shop.cart(sample); } catch (e) { Sal.log.fault('fill', { ...e.info, kind: 'cart', store: id, quiet: true }); }
      if (idle && filling.has(id)) return null;
      const now = site && new Map(site.items.map((x) => [x.code, x.qty]));
      if (now) G.see(book, now); else G.unread(book);
      keep(id);
      return now;
    }
    // "להשאיר כמו שזה באתר" בכרטיס הבדיקה: המוצר ברשימה, רק לא נוגעים בו
    const wanted = (id) => new Set(state.items.map((e) => e.rows[id]).filter((r) => r?.pick && (!r.skip || !untouched(id, r))).map((r) => r.pick.code));
    const left = (id) => (loading(id) ? [] : G.left(books[id], wanted(id)));
    const named = (list) => few(list.map((x) => {
      const weighed = x.method === 'BY_WEIGHT';
      return x.name + (x.qty === 1 && !weighed ? '' : ` (${weighed ? weight(x.qty) : x.qty})`);
    }));
    // מה להגיד במסך הבית: [{ id, text }]. מה שהמשתמש כבר סגר ב-dismiss לא חוזר
    const untold = (id) => left(id).filter((x) => !x.told);
    const leftovers = () => state.ids.map((id) => [id, untold(id)]).filter(([, l]) => l.length).map(([id, l]) => ({
      id, text: l.every((x) => x.known) ? `עדיין בסל באתר ${chain(id).name}, ולא ברשימה: ${named(l)}.` : `הכנסתי לסל באתר ${chain(id).name}, וכבר לא ברשימה: ${named(l)}. כדאי לבדוק שם.`
    }));
    function dismiss() {
      for (const id of state.ids) {
        const list = untold(id);
        for (const x of list) books[id][x.code].told = true;
        if (list.length) keep(id);
      }
      changed();
    }
    const checked = {};   // בכל רשת: על אילו מוצרים שנשארו כבר בדקנו מול האתר
    const forgetCheck = (id) => { delete checked[id]; };
    // בודק מול האתר, ברקע ופעם אחת לכל מצב, אם מה שנשאר עדיין שם
    function verifyLeft() {
      for (const id of state.ids) {
        const codes = loading(id) ? '' : G.left(books[id], wanted(id), true).map((x) => x.code).join('|');
        if (!codes || checked[id] === codes || filling.has(id) || !chain(id).cart) continue;
        checked[id] = codes;
        (async () => {
          const out = checkLogin && chain(id).needsLogin && !(await chain(id).loggedIn().catch(() => false));
          if (out) G.unread(books[id]); else await readCart(id, true);
          changed();
        })();
      }
    }

    // ---- בדיקה חוזרת: מחיר, מלאי וסניף של מה שעומד להיכנס לסל. מה השתנה נקבע ב-core/review.js (changes) ----
    // תקלת רשת היא לא "אזל": המוצר נשאר בשורה, והמשתמש מחליט אם לנסות שוב או להמשיך לפי המחיר הקודם.
    const isStale = (r) => Date.now() - Math.max(r.checkedAt ?? 0, r.vouchedAt ?? 0) > FRESH;
    // המוצר של השורה, כמו שהאתר מוסר אותו עכשיו. זורק כשהאתר לא ענה, ומחזיר product: null כשהוא ענה והמוצר לא שם.
    async function look(id, e, r) {
      const { pick } = r, found = await chain(id).search(r.search ?? e.item.query);
      let product = found.find((o) => o.code === pick.code && (r.chosen || r.own || R.suits(e.item.query, o) !== false)) ?? null;
      if (!product && pick.barcode && chain(id).byBarcode) {   // נבחר לפי ברקוד, ולא מופיע בחיפוש לפי שם
        const [other] = await chain(id).byBarcode(pick.barcode);
        if (other?.code === pick.code) product = other;
      }
      return { found, product };
    }
    function apply(id, e, r, { found, product }) {
      const was = r.pick;
      if (product?.inStock) {
        Object.assign(was, { price: product.price, promo: product.promo, discounted: product.discounted, branch: product.branch ?? was.branch, inCart: product.inCart });
        return;
      }
      // אזל או נעלם: אותה מדיניות תחליף כמו בחיפוש רגיל
      const query = R.fresh(e.item.query) ? e.item.query : r.search, own = r.chosen || r.own ? was.code : null;
      const list = product && !found.some((o) => o.code === product.code) ? [...found, product] : found;
      const options = rank({ ...e.item, query }, list, { cheap: state.cheapest, remembered: was.code, own, prefs: state.prefs, intent: e.item.query });
      const d = decide(options, { known: { ...was }, policy: policyOf(e.item.query) });
      Object.assign(r, { options, chosen: false, learned: false, matched: false, okay: null }, d, d.pick && d.pick.code !== was.code ? quantity(e.item, d.pick) : {});
    }
    // בודק שוב את מה שעומד להיכנס לסל ברשת אחת, ומחזיר מה השתנה. skip: שורות שאין מה לבדוק, כי הן כבר בסל.
    async function recheck(id, { skip = (r) => false, halted = () => false } = {}) {
      const all = state.items.filter((e) => e.rows[id]?.on && !skip(e.rows[id])).map((e) => ({ e, row: e.rows[id], was: noted(e.rows[id]), missed: false }));
      const todo = all.filter(({ row }) => isStale(row));
      let failures = 0, error = null, fault = null;
      if (todo.length) Sal.log.step('fill', { kind: 'recheck', store: id, count: todo.length });
      for (const { row } of todo) row.busy = true;
      changed();
      await Promise.all(todo.map((x) => lane(id, async () => {
        const { e, row } = x;
        try {
          if (halted() || failures >= GIVE_UP) { x.missed = true; return; }
          const answer = await look(id, e, row);
          failures = 0;
          if (e.rows[id] !== row) return;   // השורה הוחלפה בינתיים
          apply(id, e, row, answer);
          row.checkedAt = Date.now();
        } catch (problem) {
          failures++;
          x.missed = true;
          error = problem.message;
          fault = Sal.log.fault('search', { store: id, item: e.item.query, error: problem });
        } finally { row.busy = false; }
      })));
      settle();
      return { ...changes(all), rows: all, error, fault };
    }
    // מי זול עכשיו, ועל אילו מוצרים. משווים את התשובה לפני הבדיקה ואחריה רק כשהיא על אותם מוצרים.
    function leader() {
      const q = compare.quotes();
      const id = q.whole ? (q.gap > 0 ? q.full[0].id : null) : q.part.win >= 0 ? state.ids[q.part.win] : null;
      return { id, gap: q.whole ? q.gap : q.part.gap, about: q.part.about, whole: q.whole, delivered: q.delivered, count: q.part.count, total: q.part.total, on: q.part.at.join() };
    }
    let cheapest = null;   // הרשת שנבחרה כזולה, כשתקלה מנעה לאמת את זה. נשמר עד הבדיקה המלאה הבאה
    // מחזיר null כששום דבר לא השתנה
    async function news(id, options) {
      const first = leader(), found = await recheck(id, options);
      if (options.halted()) return null;
      let now = leader(), cheaper = null, unsure = null;
      const chosen = first.id === id || cheapest === id, missed = found.missed.length > 0;
      cheapest = chosen && missed ? id : null;
      if (chosen && !missed && now.id && now.id !== id && now.on === first.on) {   // הרשת שנבחרה כי היא זולה כבר לא הזולה: מאמתים גם את השנייה
        const other = now.id, there = await recheck(other);
        now = leader();
        if (there.missed.length) unsure = other;
        else if (now.id === other && now.on === first.on) cheaper = now;
      }
      return found.any || cheaper || unsure ? { ...found, cheaper, unsure } : null;
    }
    // המשתמש ראה מה לא נבדק שוב, ובחר להמשיך
    function vouch(found) { for (const x of found.rows) if (x.missed) x.row.vouchedAt = Date.now(); }
    // אחרי כניסה לחשבון המחיר, המלאי והסניף יכולים להיות אחרים, ולכן בודקים הכול שוב
    function forgetChecks(id) { for (const e of state.items) if (e.rows[id]) Object.assign(e.rows[id], { checkedAt: 0, vouchedAt: 0 }); }

    // ---- המילוי ----
    // מילוי מקביל לאותה רשת היה מוסיף פעמיים
    async function exclusive(id, work) {
      if (filling.has(id)) return;
      filling.add(id);
      try { await work(); } finally { filling.delete(id); }
    }
    // מה ייכנס, לפי סדר הרשימה. מה שמחכה להחלטה לא נכנס, גם אם דילגו על הכרטיסיות
    const plan = (id) => state.items.filter((e) => e.rows[id]?.on && !waits(e, id).length).reverse().map((e) => ({ e, r: e.rows[id] }));

    // ממלא את מה ש-plan החזיר. watch: { halted(), phase('recheck'), item(i, 'now' | 'in' | 'fail') }
    // מחזיר { kind }: 'done' (עם good, failed, gone), או למה זה לא קרה:
    //   'offline' האתר לא ענה · 'login' צריך להיכנס לחשבון · 'news' משהו השתנה מאז הבדיקה · 'check' שורות שצריך לשאול עליהן · 'stopped' המשתמש עצר
    async function run(id, todo, watch) {
      const shop = chain(id), stopped = { kind: 'stopped', begun: false };
      if (checkLogin && shop.needsLogin) {   // גם מרענן את האסימון של האתר לפני ההוספה
        let ok;
        try { ok = await shop.loggedIn(); } catch (e) { return { kind: 'offline', error: e, fault: Sal.log.fault('login', { store: id, error: e }) }; }
        if (watch.halted()) return stopped;
        if (!ok) return { kind: 'login' };
      }
      const book = await open(id), site = await readCart(id);
      if (watch.halted()) return stopped;
      watch.phase('recheck');
      const found = await news(id, { skip: (r) => G.inside(book, r, !!site), halted: watch.halted });
      if (watch.halted()) return stopped;
      if (found) return { kind: 'news', news: found };
      if (site) {   // מה שהמשתמש שינה באתר מאז החיפוש: שואלים לפני שדורסים
        for (const { r } of todo) r.pick.inCart = site.get(r.pick.code) ?? null;
        const list = todo.filter(({ e }) => waits(e, id).length).map(({ e }) => e);
        if (list.length) return { kind: 'check', list };
      }
      return addAll(id, todo, site, watch);
    }

    async function addAll(id, todo, site, watch) {
      const book = books[id], gone = [], held = [], failed = [], began = Date.now();
      let current = true;   // האם site נקרא אחרי השליחה האחרונה שיכלה לשנות את הסל
      Sal.log.step('fill', { kind: 'start', store: id, count: todo.length });
      for (const [i, { e, r }] of todo.entries()) {
        if (watch.halted()) {
          Sal.log.step('fill', { kind: 'stopped', store: id, done: i, failed: failed.length });
          return { kind: 'stopped', begun: true };
        }
        watch.item(i, 'now');
        const { code } = r.pick, there = site?.get(code) ?? null;
        if (G.removed(book, r)) { gone.push({ e, r }); watch.item(i, 'fail'); continue; }
        if (G.inside(book, r, !!site)) { watch.item(i, 'in'); continue; }   // כבר נכנס, וכך לא דורסים שינוי שנעשה באתר
        if (there != null && !G.mine(book, r)) {   // המשתמש שם אותו בסל בעצמו
          if (G.same(there, r.qty)) { watch.item(i, 'in'); continue; }
          r.pick.inCart = there;
          if (waits(e, id).length) { held.push(r); watch.item(i, 'fail'); continue; }
        }
        const t0 = Date.now(), undo = G.begin(book, r, there ?? r.pick.inCart ?? null);
        await keep(id);
        try {
          const now = await chain(id).add(code, r.method, r.qty);
          G.done(book, code);
          current = !!now?.items;
          if (current) site = new Map(now.items.map((x) => [x.code, x.qty]));
          Object.assign(r, { sent: `${code}|${r.method}|${r.qty}`, sentAt: Date.now() });
          watch.item(i, 'in');
          await keep(id);
          await learn(id, e.item.query, r);
        } catch (x) {
          // האתר סירב: לא נכנס. שינה את הכמות: נכנס, אבל אחרת. לא ענה: אי אפשר לדעת, והרישום נשאר לא סגור עד שקוראים את הסל
          const kind = x.info?.kind;
          if (kind === 'qty' || UNKNOWN.includes(kind)) current = false;
          if (kind === 'qty') G.done(book, code, x.info.got); else if (!UNKNOWN.includes(kind)) undo();
          keep(id);
          failed.push({ e, r, why: x.message, fault: Sal.log.fault('fill', { store: id, item: { q: e.item.query, name: r.pick.name, code }, error: x, asked: r.qty, byWeight: kg(r) || null, place: i + 1, ms: Date.now() - t0 }) });
          watch.item(i, 'fail');
        }
      }
      // סל שנקרא לפני השליחה האחרונה לא יודע עליה, ולכן קוראים שוב. לא נקרא: הרישום נשאר, ולא טוענים שנכנס
      if (!current) site = await readCart(id);
      else if (site) { G.see(book, site); keep(id); }
      if (site) {   // האתר לא ענה, אבל המוצר בסל שהוא החזיר אחר כך: הוא נכנס
        for (const f of [...failed]) if (G.inside(book, f.r, true)) failed.splice(failed.indexOf(f), 1);
      }
      Sal.log.step('fill', { kind: 'end', store: id, count: todo.length, failed: failed.length, ms: Date.now() - began });
      if (watch.halted() && failed.length === todo.length) return { kind: 'stopped', begun: false };
      const out = new Set([...failed.map((f) => f.r), ...gone.map((g) => g.r), ...held]);
      return { kind: 'done', good: todo.filter((x) => !out.has(x.r)), failed, gone };
    }
    // מה שהמשתמש הסיר באתר ולא הוספנו: ביקש להוסיף שוב
    function allowAgain(id, gone) {
      for (const { r } of gone) delete books[id][r.pick.code];
      keep(id);
    }

    // ---- הסיכום ----
    function summary(id, { good, failed, gone }) {
      const shop = chain(id), rows = good.map((x) => x.r), { sum, unpriced } = Sal.basket.total(rows), { delivery } = shopInfo(id);
      const old = left(id), known = old.filter((x) => x.known), maybe = old.filter((x) => !x.known), goneNames = gone.map(({ r }) => r.pick.name);
      const altered = rows.map((r) => ({ r, x: G.mine(books[id], r) })).filter(({ r, x }) => x?.there != null && !G.same(x.there, r.qty)).map(({ r, x }) => `${r.pick.name} ${x.there}, וכאן ${r.qty}`);
      const waiting = state.items.filter((e) => {
        const r = e.rows[id];
        return !r?.skip && !r?.twin && !gone.some((g) => g.r === r) && (!r?.on || waits(e, id).length);
      });
      if (waiting.length) {
        const n = (f) => waiting.filter((e) => f(e.rows[id])).length;
        Sal.log.fault('fill', {
          kind: 'left', store: id, items: waiting.map((e) => ({ q: e.item.query })),
          missing: n((r) => !r?.pick), soldOut: n((r) => r?.pick && !r.pick.inStock), notSure: n((r) => r?.pick?.inStock && !r.on)
        });
      }
      const asked = waiting.map((e) => e.item.query);
      // לדיווח. site: מה שהאתר מראה בסל, כשכבר קראנו אותו
      function trace(site = null, error = null) {
        const lines = Sal.trace.fill({ shop: shop.name, good: rows, failed: failed.map((f) => `${f.r.pick.name}: ${f.why}`), left: asked, gone: goneNames, old: old.map((x) => x.name), sum, unpriced, delivery, site, error });
        Sal.log.mark('fill', lines);
        return lines;
      }
      // אחרי המילוי הסל של האתר הוא הקובע. מחזיר את הסכומים שלו ומה שונה ממה שחישבנו, או site: null כשלא נקרא
      async function real() {
        let site;
        try {
          site = await shop.bill();
          if (!(site?.products >= 0)) throw Sal.site.fail('אין סכום', { kind: 'shape' });
        } catch (e) {
          Sal.log.fault('checkout', { store: id, error: e, quiet: true });
          return { site: null, lines: [], trace: trace(null, e.message) };
        }
        const story = trace(site), d = Sal.basket.differences(rows, site, new Set([...old.map((x) => x.code), ...gone.map(({ r }) => r.pick.code)]));
        const lines = [
          d.extra.length > 0 && `בסל באתר יש גם מה שלא מילאתי עכשיו: ${few(d.extra)}.`,
          d.prices.length > 0 && `מחיר שונה באתר: ${few(d.prices.map((x) => `${x.name} ${money(x.there)}, וכאן ${money(x.here)}`))}.`,
          !altered.length && d.qty.length > 0 && `כמות שונה באתר: ${few(d.qty.map((x) => `${x.name} ${x.there}, וכאן ${x.here}`))}.`,
          d.saved > 0 && `המוצרים זולים באתר ב-${money(d.saved)} מסכום המחירים, כנראה בגלל מבצעים.`,
          !site.items && !unpriced && Math.abs(site.products - sum) >= .05 && `המוצרים באתר עולים ${money(site.products)}, וחישבתי ${money(sum)}.`
        ].filter(Boolean);
        Sal.log.step('fill', { kind: 'bill', store: id, delivery: site.delivery != null, extra: d.extra.length, prices: d.prices.length });
        return { site, lines, trace: story };
      }
      return {
        bill: Sal.basket.bill({ sum, delivery, partial: unpriced > 0 }), unpriced,
        // מה שנשאר בסל מקודם, ומה שהשתנה שם. נאמר בכל רשת, גם כשהסכום או הסל לא נקראו
        notes: [
          known.length > 0 && `נשאר בסל באתר, ולא ברשימה שלכם: ${named(known)}. הכנסתי קודם ולא הסרתי. אפשר להסיר שם.`,
          maybe.length > 0 && `הכנסתי קודם לסל, וכבר לא ברשימה: ${named(maybe)}. לא הצלחתי לקרוא את הסל, ולכן כדאי לבדוק באתר.`,
          ...known.filter((x) => x.had > 0).map((x) => `${x.name} היה בסל לפניי, בכמות ${x.had}.`),
          gone.length > 0 && `הסרתם באתר, ולכן לא הוספתי שוב: ${goneNames.join(', ')}.`,
          altered.length > 0 && `כמות שונה באתר: ${altered.join(', ')}. השארתי כמו שם.`
        ].filter(Boolean),
        out: [...failed.map((f) => f.r.pick.name), ...asked],
        skipped: state.items.filter((e) => e.rows[id]?.skip).map((e) => e.item.query),
        swapped: rows.filter((r) => r.granted).map((r) => `${r.pick.name} (${r.substitute})`),
        trace, real
      };
    }

    return {
      open, dropBooks, ours, info, waits, toCheck, accept,
      leftovers, dismiss, verifyLeft, forgetCheck,
      exclusive, plan, run, vouch, forgetChecks, allowAgain, summary
    };
  }
  (Sal.engines ??= {}).fill = fill;
})();
