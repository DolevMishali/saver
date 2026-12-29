// בדיקה חוזרת רגע לפני המילוי: מחיר, מלאי וסניף של מה שעומד להיכנס לסל. מה השתנה נקבע ב-core/review.js (changes).
// תקלת רשת היא לא "אזל": המוצר נשאר בשורה, והמשתמש מחליט אם לנסות שוב או להמשיך לפי המחיר הקודם.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, money, heading } = Sal.ui, { rank, quantity } = Sal.matcher, { decide, noted, changes } = Sal.review, R = Sal.request;
  const FRESH = 2 * 60 * 1000;   // מוצר שנבדק בשתי הדקות האחרונות לא נבדק שוב
  const GIVE_UP = 3;   // אחרי שלוש תקלות ברצף האתר כנראה לא זמין או חוסם, ולא ממשיכים לפנות אליו

  Sal.parts.recheck = (desk) => {
    const { chain, view, home, paint, settle, start, check, toCheck, lane, policyOf, report, quotes } = desk;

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
      const options = rank({ ...e.item, query }, list, { cheap: desk.cheapest, remembered: was.code, own, prefs: desk.prefs, intent: e.item.query });
      const d = decide(options, { known: { ...was }, policy: policyOf(e.item.query) });
      Object.assign(r, { options, chosen: false, learned: false, matched: false, okay: null }, d, d.pick && d.pick.code !== was.code ? quantity(e.item, d.pick) : {});
    }

    // בודק שוב את מה שעומד להיכנס לסל ברשת אחת, ומחזיר מה השתנה. skip: שורות שאין מה לבדוק, כי הן כבר בסל.
    async function recheck(id, { skip = () => false, halted = () => false } = {}) {
      const all = desk.items.filter((e) => e.rows[id]?.on && !skip(e.rows[id])).map((e) => ({ e, row: e.rows[id], was: noted(e.rows[id]), missed: false }));
      const todo = all.filter(({ row }) => isStale(row));
      let failures = 0, error = null, fault = null;
      if (todo.length) Sal.log.step('fill', { kind: 'recheck', store: id, count: todo.length });
      for (const { row } of todo) row.busy = true;
      paint();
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
      const q = quotes();
      const id = q.whole ? (q.gap > 0 ? q.full[0].id : null) : q.part.win >= 0 ? desk.ids[q.part.win] : null;
      return { id, gap: q.whole ? q.gap : q.part.gap, about: q.part.about, whole: q.whole, delivered: q.delivered, count: q.part.count, total: q.part.total, on: q.part.at.join() };
    }

    let cheapest = null;   // הרשת שנבחרה כזולה, כשתקלה מנעה לאמת את זה. נשמר עד הבדיקה המלאה הבאה
    // הבדיקה שלפני המילוי. מחזיר null כששום דבר לא השתנה.
    async function beforeFill(id, options) {
      const first = leader(), news = await recheck(id, options);
      if (options?.halted?.()) return null;
      let now = leader();
      const chosen = first.id === id || cheapest === id;
      cheapest = chosen && news.missed.length ? id : null;
      if (chosen && !news.missed.length && now.id && now.id !== id && now.on === first.on) {   // הרשת שנבחרה כי היא זולה כבר לא הזולה: מאמתים גם את השנייה
        const other = now.id, there = await recheck(other);
        now = leader();
        if (!there.missed.length && now.id === other && now.on === first.on) news.cheaper = now;
        else if (there.missed.length) news.unsure = other;
      }
      return news.any || news.cheaper || news.unsure ? news : null;
    }

    // מסך אחד עם כל מה שהשתנה. שום דבר עוד לא נשלח לסל.
    function show(id, news) {
      const { lines, open, before, after, about, branch, missed, cheaper, unsure, error, fault } = news, shop = chain(id).name;
      const near = (v) => (about ? 'כ-' : '') + money(v), moved = Math.abs(after - before) >= .005;
      const title = open ? (open === 1 ? 'מוצר אחד כבר לא זמין' : `${open} מוצרים כבר לא זמינים`)
        : moved ? `הסל ${after > before ? 'עלה' : 'ירד'} מ-${near(before)} ל-${near(after)}`
          : missed.length && !lines.length && !branch ? 'לא הצלחתי לבדוק שוב' : 'משהו השתנה מאז הבדיקה';
      const go = () => {
        for (const x of news.rows) if (x.missed) x.row.vouchedAt = Date.now();   // המשתמש ראה שזה לא נבדק, ובחר להמשיך
        const list = toCheck(id);
        if (list.length) check(id, list, false); else desk.fill(id);
      };
      const names = missed.length > 3 ? `${missed.slice(0, 3).join(', ')} ועוד ${missed.length - 3}` : missed.join(', ');
      const scope = cheaper && (cheaper.whole ? (cheaper.delivered ? 'כולל משלוח' : 'לפני משלוח') : `ב-${cheaper.count} מתוך ${cheaper.total} מוצרים, לפני משלוח`);
      const other = cheaper && chain(cheaper.id).name;
      const onward = (className) => h('button', { className, onclick: go }, missed.length ? 'להמשיך לפי המחיר הקודם' : open ? 'לבדיקת מה שחסר' : `להמשיך ב${shop}`);
      const head = heading('h1', title);
      head.className = 'long';
      Sal.back = () => { home(); return true; };
      view('news', h('div', { className: 'screen' },
        h('header', { className: 'head' }, h('div', { className: 'bar' }, head),
          h('p', { className: 'small', role: 'status' }, `${shop}, רגע לפני המילוי. שום דבר עוד לא נכנס לסל.`)),
        h('main', { className: 'roll list check' },
          moved && !open && h('p', { className: 'small' }, 'סכום המוצרים, לפני משלוח.'),
          cheaper && h('div', { className: 'why' }, h('p', {}, `עכשיו ${other} זול ב${cheaper.about ? 'כ-' : '-'}${money(cheaper.gap)}`), h('p', {}, `${scope}. איפה למלא?`)),
          unsure && h('p', {}, `ייתכן ש${chain(unsure).name} זול יותר עכשיו, אבל לא הצלחתי לבדוק שם שוב.`),
          branch && h('p', {}, `הסניף התחלף: ${branch.from}, ועכשיו ${branch.to}. המחירים והמלאי הם של הסניף החדש.`),
          lines.length > 0 && h('ul', { className: 'facts-list' }, lines.map((x) => h('li', {}, h('b', {}, x.name), h('span', {}, x.text)))),
          missed.length > 0 && h('div', { className: 'why' }, h('p', {}, `לא נבדקו שוב: ${names}`), h('p', {}, `${error ?? 'הבדיקה נעצרה'}. המוצרים נשארו ברשימה, עם המחיר הקודם.`))),
        h('div', { className: 'dock' }, h('footer', {},
          missed.length > 0 && h('button', { className: 'go', onclick: () => desk.fill(id) }, 'לבדוק שוב'),
          cheaper && h('button', { className: 'go', onclick: () => start(cheaper.id) }, `למלא ב${other}`),
          missed.length || cheaper ? h('div', { className: 'act' }, onward('side wide')) : onward('go'),
          h('div', { className: 'act' }, h('button', { className: 'side wide', onclick: home }, 'חזרה לרשימה'),
            fault && h('button', { className: 'side wide', onclick: () => report(fault) }, 'דיווח על תקלה'))))));
    }

    // אחרי כניסה לחשבון המחיר, המלאי והסניף יכולים להיות אחרים, ולכן בודקים הכול שוב
    function forget(id) {
      for (const e of desk.items) if (e.rows[id]) Object.assign(e.rows[id], { checkedAt: 0, vouchedAt: 0 });
    }

    return { beforeFill, showNews: show, forgetChecks: forget };
  };
})();
