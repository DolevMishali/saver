// מילוי הסל: בדיקת חיבור, קריאת הסל מהאתר, הוספה של כל מוצר ומסך הסיום. הרישום של מה שהכנסנו: core/ledger.js.
// שום דבר כאן לא לוחץ על הזמנה או תשלום.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, money, bill, icon, picture, heading, TICK } = Sal.ui,
    { rank, quantity } = Sal.matcher,
    { decide } = Sal.review;
  const G = Sal.ledger,
    R = Sal.request;
  Sal.parts.fill = (desk) => {
    const {
      app,
      books,
      book,
      noted,
      chain,
      shopInfo,
      view,
      home,
      say,
      paint,
      settle,
      start,
      check,
      toCheck,
      waits,
      loading,
      rowsOf,
      lane,
      byCode,
      policyOf,
      learn,
      report,
      kg,
      weight,
      loginSheet
    } = desk;

    const skippedIn = (id) => desk.items.filter((e) => e.rows[id]?.skip);
    const stamp = (r) => `${r.pick.code}|${r.method}|${r.qty}`;
    const filling = new Set();

    // ---- מה נשאר בסל באתר ----
    // המשתמש לא נגע באתר בכמות שהכנסנו, או שלא נגע ברשימה: אין מה לשאול לפני שמחליפים כמות
    const untouched = (id, r) => {
      const x = G.mine(books[id], r);
      return !!x && (r.pick.inCart == null || G.same(r.pick.inCart, x.qty) || (r.method === x.method && G.same(r.qty, x.qty)));
    };
    // קורא את הסל מהאתר ומיישר לפיו את הרישום. מחזיר קוד -> כמות, או null כשאי אפשר לדעת: זה לא אותו דבר כמו סל ריק.
    // idle: קריאה ברקע. אם בינתיים התחיל מילוי, התשובה כבר ישנה ולא נוגעים ברישום.
    async function readCart(id, idle = false) {
      const shop = chain(id),
        b = await book(id);
      if (!shop.cart) return null;
      const sample = Object.entries(b)
        .filter(([, x]) => x.sure && !x.gone)
        .map(([code, x]) => ({ code, q: x.q }))[0];
      let site = null;
      try {
        site = await shop.cart(sample);
      } catch (e) {
        Sal.log.fault('fill', { ...e.info, kind: 'cart', store: id, quiet: true });
      }
      if (idle && filling.has(id)) return null;
      if (!site) {
        G.unread(b);
        noted(id);
        return null;
      }
      const now = new Map(site.items.map((x) => [x.code, x.qty]));
      G.see(b, now);
      noted(id);
      return now;
    }
    // "להשאיר כמו שזה באתר" בכרטיס הבדיקה: המוצר ברשימה, רק לא נוגעים בו
    const wanted = (id) =>
      new Set(
        desk.items
          .map((e) => e.rows[id])
          .filter((r) => r?.pick && (!r.skip || !untouched(id, r)))
          .map((r) => r.pick.code)
      );
    const stale = (id) => (loading(id) ? [] : G.left(books[id], wanted(id)));
    const named = (list) => {
      const t = list.map(
        (x) =>
          `${x.name}${x.qty === 1 && x.method !== 'BY_WEIGHT' ? '' : ` (${x.method === 'BY_WEIGHT' ? weight(x.qty) : x.qty})`}`
      );
      return t.length > 3 ? `${t.slice(0, 3).join(', ')} ועוד ${t.length - 3}` : t.join(', ');
    };
    const checked = {}; // בכל רשת: על אילו מוצרים שנשארו כבר בדקנו מול האתר
    function stayLine() {
      const { ui } = desk;
      const parts = desk.ids.map((id) => [id, stale(id).filter((x) => !x.told)]).filter(([, l]) => l.length);
      for (const id of desk.ids) {
        const k = loading(id)
          ? ''
          : G.left(books[id], wanted(id), true)
              .map((x) => x.code)
              .join('|');
        if (!k || checked[id] === k || filling.has(id) || !chain(id).cart) continue;
        checked[id] = k;
        (async () => {
          if (
            chain(id).needsLogin &&
            app &&
            !(await chain(id)
              .loggedIn()
              .catch(() => false))
          ) {
            G.unread(books[id]);
            paint();
            return;
          }
          await readCart(id, true);
          paint();
        })();
      }
      const sig = JSON.stringify(parts);
      if (sig === ui.staySig) return;
      ui.staySig = sig;
      ui.stay.hidden = !parts.length;
      ui.stay.replaceChildren(
        ...[
          ...parts.map(([id, l]) =>
            h(
              'p',
              {},
              l.every((x) => x.known)
                ? `עדיין בסל באתר ${chain(id).name}, ולא ברשימה: ${named(l)}.`
                : `הכנסתי לסל באתר ${chain(id).name}, וכבר לא ברשימה: ${named(l)}. כדאי לבדוק שם.`
            )
          ),
          parts.length > 0 &&
            h(
              'button',
              {
                className: 'link small',
                onclick: () => {
                  for (const [id, l] of parts) {
                    for (const x of l) books[id][x.code].told = true;
                    noted(id);
                  }
                  paint();
                }
              },
              'הבנתי'
            )
        ].filter(Boolean)
      );
    }
    async function fill(id) {
      if (filling.has(id)) return;
      filling.add(id); // מילוי מקביל לאותה רשת היה מוסיף פעמיים
      try {
        await fillNow(id);
      } finally {
        filling.delete(id);
      }
    }
    async function fillNow(id) {
      Sal.back = () => true;
      const shop = chain(id),
        todo = desk.items
          .filter((e) => e.rows[id]?.on && !waits(e, id).length)
          .reverse()
          .map((e) => ({ e, r: e.rows[id] }));
      if (!todo.length) {
        home();
        say('אין מה למלא כרגע.');
        return;
      }
      const now = h('p', { role: 'status' }, 'בודק חיבור לחשבון…'); // מה שמחכה להחלטה לא נכנס, גם אם דילגו על הכרטיסיות
      let stopped = false;
      const stop = h(
        'button',
        {
          className: 'alt',
          onclick: () => {
            stopped = true;
            stop.disabled = true;
            stop.textContent = 'עוצר…';
          }
        },
        'עצירה'
      );
      const belt = todo.map(({ r }) => picture(r.pick.name, r.pick.image)),
        rail = h('div', { className: 'rail' }),
        box = h('div', { className: 'belt', 'aria-hidden': 'true' }, belt, rail);
      const lines = todo.map(({ r }) =>
        h(
          'li',
          {},
          h('span', { className: 'dot' }, icon(TICK, 4)),
          h('span', { className: 'n' }, r.pick.name),
          h('span', { className: 'q' }, kg(r) ? weight(r.qty) : `x${r.qty}`)
        )
      );
      const move = (i) => {
        [...box.children].slice(0, -1).forEach((el, j) => {
          el.style.transform = `translateX(${(j - i) * 190}px) scale(${j === i ? 1 : 0.72})`;
          el.style.visibility = Math.abs(j - i) > 3 ? 'hidden' : '';
        });
        rail.style.backgroundPosition = `${i * -190}px 0`;
      };
      view(
        'fill',
        h(
          'div',
          { className: 'screen' },
          h('div', { className: 'title' }, heading('h1', 'הסל מתמלא'), now),
          box,
          h('ul', { className: 'steps roll' }, lines),
          h(
            'div',
            { className: 'low' },
            h(
              'span',
              { className: 'small' },
              app && !Sal.native ? 'אפשר לעבור ללשונית אחרת, אבל לא לסגור את זו.' : 'משאירים את האפליקציה פתוחה עד הסוף.'
            ),
            stop
          )
        )
      );
      move(0);
      if (app && shop.needsLogin) {
        // גם מרענן את האסימון של האתר לפני ההוספה
        let ok;
        try {
          ok = await shop.loggedIn();
        } catch (e) {
          const f = Sal.log.fault('login', { store: id, error: e });
          home();
          say(e.message, () => report(f), 'דיווח');
          return;
        }
        if (stopped) {
          home();
          return;
        }
        if (!ok) {
          const other = desk.ids.find((x) => x !== id && !chain(x).needsLogin && rowsOf(x).some((r) => r.on));
          home();
          loginSheet(id, {
            title: `נכנסים פעם אחת ל${shop.name}`,
            text: 'הרשימה מוכנה. הסל נשמר בחשבון שלכם באתר, ולכן נכנסים לפני המילוי.',
            strong: 'מיד אחרי הכניסה הסל יתמלא לבד. אם משהו ישתנה בחשבון שלכם, נשאל קודם.',
            yes: `כניסה באתר ${shop.name}`,
            no: other ? `להמשיך ב${chain(other).name}, בלי כניסה עכשיו` : 'לא עכשיו',
            done: (inNow, pressed) => {
              if (inNow) entered(id);
              else if (pressed && other) start(other);
            }
          });
          return;
        }
      }
      const b = await book(id);
      let site = await readCart(id);
      if (stopped) {
        home();
        return;
      }
      if (site) {
        // מה שהמשתמש שינה באתר מאז החיפוש: שואלים לפני שדורסים
        for (const { r } of todo) r.pick.inCart = site.get(r.pick.code) ?? null;
        const list = todo.filter(({ e }) => waits(e, id).length).map(({ e }) => e);
        if (list.length) {
          check(id, list, false);
          return;
        }
      }
      const gone = [],
        held = [],
        failed = [],
        began = Date.now();
      Sal.log.step('fill', { kind: 'start', store: id, count: todo.length });
      for (const [i, { e, r }] of todo.entries()) {
        if (stopped) {
          Sal.log.step('fill', { kind: 'stopped', store: id, done: i, failed: failed.length });
          home();
          say('המילוי נעצר. מה שכבר נכנס נשאר בסל.');
          return;
        }
        move(i);
        now.textContent = `${i + 1} מתוך ${todo.length}: ${r.pick.name}`;
        lines[i].className = 'now';
        lines[i].scrollIntoView({ block: 'nearest' });
        const code = r.pick.code,
          there = site?.get(code) ?? null;
        if (G.removed(b, r)) {
          gone.push({ e, r });
          lines[i].className = 'fail';
          continue;
        }
        if (G.inside(b, r, !!site)) {
          lines[i].className = 'in';
          continue;
        } // כבר נכנס, וכך לא דורסים שינוי שנעשה באתר
        if (there != null && !G.mine(b, r)) {
          // המשתמש שם אותו בסל בעצמו
          if (G.same(there, r.qty)) {
            lines[i].className = 'in';
            continue;
          }
          r.pick.inCart = there;
          if (waits(e, id).length) {
            held.push(r);
            lines[i].className = 'fail';
            continue;
          }
        }
        const t0 = Date.now(),
          undo = G.begin(b, r, there ?? r.pick.inCart ?? null);
        await noted(id);
        try {
          const now = await shop.add(code, r.method, r.qty);
          G.done(b, code);
          if (now?.items) site = new Map(now.items.map((x) => [x.code, x.qty]));
          Object.assign(r, { sent: stamp(r), sentAt: Date.now() });
          lines[i].className = 'in';
          await noted(id);
          await learn(id, e.item.query, r);
        } catch (x) {
          // האתר סירב: לא נכנס. שינה את הכמות: נכנס, אבל אחרת. לא ענה: אי אפשר לדעת, והרישום נשאר לא סגור עד שקוראים את הסל
          if (x.info?.kind === 'qty') G.done(b, code, x.info.got);
          else if (!['timeout', 'net', 'replaced', 'load'].includes(x.info?.kind)) undo();
          noted(id);
          failed.push({
            e,
            r,
            why: x.message,
            fault: Sal.log.fault('fill', {
              store: id,
              item: { q: e.item.query, name: r.pick.name, code: r.pick.code },
              error: x,
              asked: r.qty,
              byWeight: kg(r) || null,
              place: i + 1,
              ms: Date.now() - t0
            })
          });
          lines[i].className = 'fail';
        }
      }
      if (site) {
        // האתר לא ענה, אבל המוצר בסל שהוא החזיר אחר כך: הוא נכנס
        G.see(b, site);
        noted(id);
        for (const f of [...failed]) if (G.inside(b, f.r, true)) failed.splice(failed.indexOf(f), 1);
      }
      Sal.log.step('fill', { kind: 'end', store: id, count: todo.length, failed: failed.length, ms: Date.now() - began });
      if (stopped && failed.length === todo.length) {
        home();
        return;
      }
      const good = todo.filter((x) => ![...failed, ...gone].some((f) => f.r === x.r) && !held.includes(x.r));
      if (good.length) desk.bought(good.map(({ e }) => e.item.query));
      finish(id, good, failed, gone);
    }

    // החיפוש נעשה כאורח. אחרי הכניסה בודקים שוב מחיר, מלאי ומה כבר בסל של החשבון, כדי לא לדרוס בשקט כמות שכבר יש שם.
    async function entered(id) {
      const todo = desk.items
        .filter((e) => e.rows[id]?.on)
        .reverse()
        .map((e) => ({ e, r: e.rows[id] }));
      const was0 = new Map(todo.map(({ r }) => [r, r.pick.price]));
      todo.forEach(({ r }) => {
        r.busy = true;
      });
      paint();
      await Promise.all(
        todo.map(({ e, r }) =>
          lane(id, async () => {
            const found = await chain(id)
                .search(r.search)
                .catch((x) => {
                  Sal.log.fault('search', { store: id, item: e.item.query, error: x, signedIn: true });
                  return [];
                }),
              was = r.pick;
            let p = found.find((o) => o.code === was.code && (r.chosen || r.own || R.suits(e.item.query, o) !== false));
            if (!p && found.length && was.barcode) {
              desk.forgetCode(id, was.barcode);
              const o = await byCode(id, was.barcode);
              if (o?.code === was.code) p = o;
            } // נבחר לפי ברקוד, ולא מופיע בחיפוש לפי שם
            if (p && (p.price !== was.price || p.inCart != null || !p.inStock))
              Sal.log.step('fill', {
                kind: 'changed',
                store: id,
                inCart: p.inCart,
                inStock: p.inStock,
                priceMoved: p.price !== was.price
              });
            if (p?.inStock) {
              r.was = was0.get(r);
              Object.assign(r.pick, { price: p.price, inCart: p.inCart });
            } else if (found.length) {
              // אזל או נעלם בחשבון: אותה מדיניות תחליף כמו בחיפוש רגיל
              const options = rank({ ...e.item, query: R.fresh(e.item.query) ? e.item.query : r.search }, found, {
                cheap: desk.cheapest,
                remembered: was.code,
                own: r.chosen || r.own ? was.code : null,
                prefs: desk.prefs,
                intent: e.item.query
              });
              const d = decide(options, { known: { ...was }, policy: policyOf(e.item.query) });
              Object.assign(
                r,
                { options, chosen: false, okay: null, was: null },
                d,
                d.pick && d.pick.code !== was.code ? quantity(e.item, d.pick) : {}
              );
            } else {
              r.error = 'לא ניתן לאמת את המוצר אחרי ההתחברות. נסו שוב.';
              r.pick = null;
              r.options = [];
            }
            r.checkedAt = Date.now();
            r.busy = false;
          })
        )
      );
      settle();
      if (desk.screen !== 'home' || desk.sheetOpen) return;
      const list = toCheck(id);
      if (list.length) check(id, list, false);
      else fill(id);
    }

    function finish(id, good, failed, gone) {
      const shop = chain(id),
        n = good.length,
        { sum: total, unpriced } = Sal.basket.total(good.map((x) => x.r)),
        terms = shopInfo(id);
      const weighed = unpriced === 1 ? 'בלי מוצר אחד שנשקל בחנות' : unpriced ? `בלי ${unpriced} מוצרים שנשקלים בחנות` : null,
        sack = h('div', { className: 'sack', role: 'status' }),
        told = h('div', { className: 'told-site', role: 'status' }),
        old = stale(id),
        known = old.filter((x) => x.known),
        maybe = old.filter((x) => !x.known);
      const estimate = (note) =>
        sack.replaceChildren(
          ...bill(Sal.basket.bill({ sum: total, delivery: terms.delivery, partial: unpriced > 0 }), weighed, note).filter(Boolean)
        );
      // מה שנשאר בסל מקודם, ומה שהשתנה שם. נאמר בכל רשת, גם כשהסכום או הסל לא נקראו
      const changed = good
        .map(({ r }) => ({ r, x: G.mine(books[id], r) }))
        .filter(({ r, x }) => x?.there != null && !G.same(x.there, r.qty))
        .map(({ r, x }) => `${r.pick.name} ${x.there}, וכאן ${r.qty}`);
      const notes = [
        known.length > 0 && `נשאר בסל באתר, ולא ברשימה שלכם: ${named(known)}. הכנסתי קודם ולא הסרתי. אפשר להסיר שם.`,
        maybe.length > 0 && `הכנסתי קודם לסל, וכבר לא ברשימה: ${named(maybe)}. לא הצלחתי לקרוא את הסל, ולכן כדאי לבדוק באתר.`,
        ...known.filter((x) => x.had > 0).map((x) => `${x.name} היה בסל לפניי, בכמות ${x.had}.`),
        gone.length > 0 && `הסרתם באתר, ולכן לא הוספתי שוב: ${gone.map(({ r }) => r.pick.name).join(', ')}.`,
        changed.length > 0 && `כמות שונה באתר: ${changed.join(', ')}. השארתי כמו שם.`
      ].filter(Boolean);
      const trace = (site = null, error = null) => {
        const l = Sal.trace.fill({
          shop: shop.name,
          good: good.map((x) => x.r),
          failed: failed.map((f) => `${f.r.pick.name}: ${f.why}`),
          left: left.map((e) => e.item.query),
          gone: gone.map(({ r }) => r.pick.name),
          old: old.map((x) => x.name),
          sum: total,
          unpriced,
          delivery: terms.delivery,
          site,
          error
        });
        Sal.log.mark('fill', l);
        return l;
      };
      let story = null;
      const tell = (lines = []) => {
        told.replaceChildren(
          ...[
            ...notes.map((t) => h('p', { className: 'stays' }, t)),
            gone.length > 0 &&
              h(
                'button',
                {
                  className: 'link small',
                  onclick: () => {
                    for (const { r } of gone) delete books[id][r.pick.code];
                    noted(id);
                    fill(id);
                  }
                },
                'להוסיף שוב'
              ),
            ...lines.map((t) => h('p', {}, t))
          ].filter(Boolean)
        );
        told.hidden = !told.childNodes.length;
      };
      tell();
      // אחרי המילוי הסל של האתר הוא הקובע. מציגים את הסכומים שלו, ואומרים מה שונה ממה שחישבנו
      async function real() {
        estimate('קורא את הסכום מהסל באתר…');
        let site;
        try {
          site = await shop.bill();
          if (!(site?.products >= 0)) throw Sal.site.fail('אין סכום', { kind: 'shape' });
        } catch (e) {
          Sal.log.fault('checkout', { store: id, error: e, quiet: true });
          story = trace(null, e.message);
          if (sack.isConnected) estimate('הסכום הסופי באתר');
          return;
        }
        story = trace(site);
        if (!sack.isConnected) return;
        sack.replaceChildren(
          ...bill(Sal.basket.bill({ site }), site.items?.some((x) => x.weighed) && 'מה שנשקל יתעדכן לפי המשקל בפועל').filter(
            Boolean
          )
        );
        const d = Sal.basket.differences(
            good.map((x) => x.r),
            site,
            new Set([...old.map((x) => x.code), ...gone.map(({ r }) => r.pick.code)])
          ),
          names = (l) => (l.length > 3 ? `${l.slice(0, 3).join(', ')} ועוד ${l.length - 3}` : l.join(', '));
        const lines = [
          d.extra.length > 0 && `בסל באתר יש גם מה שלא מילאתי עכשיו: ${names(d.extra)}.`,
          d.prices.length > 0 &&
            `מחיר שונה באתר: ${names(d.prices.map((x) => `${x.name} ${money(x.there)}, וכאן ${money(x.here)}`))}.`,
          !changed.length &&
            d.qty.length > 0 &&
            `כמות שונה באתר: ${names(d.qty.map((x) => `${x.name} ${x.there}, וכאן ${x.here}`))}.`,
          d.saved > 0 && `המוצרים זולים באתר ב-${money(d.saved)} מסכום המחירים, כנראה בגלל מבצעים.`,
          !site.items &&
            !unpriced &&
            Math.abs(site.products - total) >= 0.05 &&
            `המוצרים באתר עולים ${money(site.products)}, וחישבתי ${money(total)}.`
        ].filter(Boolean);
        tell(lines);
        Sal.log.step('fill', {
          kind: 'bill',
          store: id,
          delivery: site.delivery != null,
          extra: d.extra.length,
          prices: d.prices.length
        });
      }
      const left = desk.items.filter((e) => {
          const r = e.rows[id];
          return !r?.skip && !r?.twin && !gone.some((g) => g.r === r) && (!r?.on || waits(e, id).length);
        }),
        out = [...failed.map((f) => f.r.pick.name), ...left.map((e) => e.item.query)];
      if (left.length) {
        const row = left.map((e) => e.rows[id]),
          n = (f) => row.filter(f).length;
        Sal.log.fault('fill', {
          kind: 'left',
          store: id,
          items: left.map((e) => ({ q: e.item.query })),
          missing: n((r) => !r?.pick),
          soldOut: n((r) => r?.pick && !r.pick.inStock),
          notSure: n((r) => r?.pick?.inStock && !r.on)
        });
      }
      const off = skippedIn(id).map((e) => e.item.query),
        swapped = good.filter(({ r }) => r.granted).map(({ r }) => `${r.pick.name} (${r.substitute})`);
      const AT = [
        [2, -12, 14],
        [25, -4, 44],
        [49, 6, 24],
        [72, 14, 4]
      ];
      const pay = Sal.demo ? 'הדמיית מעבר לאתר הרשת' : 'לבדיקת הסל באתר ' + shop.name,
        back = () => {
          delete checked[id];
          home();
          return true;
        };
      Sal.back = back;
      // הכפתור רק מוביל לדף התשלום. האפליקציה לא לוחצת שם על כלום: הזמנה ותשלום הם של המשתמש בלבד.
      view(
        'done',
        h(
          'div',
          { className: 'screen' },
          h(
            'div',
            { className: 'title' },
            heading('h1', n ? (out.length || off.length || gone.length ? 'הסל התמלא חלקית' : 'הסל מוכן') : 'הסל לא התמלא'),
            h(
              'p',
              { role: 'status' },
              !n
                ? (failed[0]?.why ?? (gone.length ? 'המוצרים הוסרו מהסל באתר' : ''))
                : (n === 1 ? 'מוצר אחד מחכה' : `${n} מוצרים מחכים`) + ` ב${shop.name}`
            )
          ),
          h(
            'div',
            { className: 'show' },
            h(
              'div',
              { className: 'peek', 'aria-hidden': 'true' },
              good.slice(0, 4).map(({ r }, i) => {
                const p = h(
                  'span',
                  {
                    className: 'pic',
                    style: `left:${AT[i][0]}%;bottom:calc(min(270px,72%) - 34px + ${AT[i][2]}px);transform:rotate(${AT[i][1]}deg)`
                  },
                  picture(r.pick.name, r.pick.image)
                );
                return p;
              })
            ),
            sack
          ),
          h(
            'div',
            { className: 'end white' },
            told,
            out.length > 0 &&
              h('p', { className: 'bad' }, `לא נכנסו לסל: ${out.join(', ')}${n && failed[0] ? ` (${failed[0].why})` : ''}`),
            off.length > 0 && h('p', {}, `דילגתם: ${off.join(', ')}`),
            swapped.length > 0 && h('p', {}, `תחליפים: ${swapped.join(', ')}`),
            !n
              ? h('button', { className: 'go ink', onclick: () => fill(id) }, 'לנסות שוב')
              : shop.openCheckout
                ? h(
                    'button',
                    {
                      className: 'go ink',
                      onclick: async () => {
                        try {
                          await shop.openCheckout();
                        } catch (e) {
                          Sal.log.fault('checkout', { store: id, error: e });
                        }
                      }
                    },
                    pay
                  )
                : app
                  ? h('a', { className: 'go ink', href: shop.checkoutUrl, target: '_blank' }, pay)
                  : [
                      h('a', { className: 'go ink', href: shop.checkoutUrl }, pay),
                      h('button', { className: 'alt', onclick: () => location.reload() }, 'הצגת הסל')
                    ],
            h('button', { className: 'alt', onclick: back }, 'שכחתי משהו, חזרה לרשימה'),
            h(
              'button',
              {
                className: 'link small',
                onclick: () => report(failed[0]?.fault ?? null, null, { title: 'פירוט המילוי', lines: story ?? trace() })
              },
              'משהו לא נכון? דיווח'
            ),
            h(
              'p',
              { className: 'small mid' },
              n && Sal.native && !shop.needsLogin
                ? `אם עוד לא נכנסתם לחשבון, ${shop.name} תבקש את זה עכשיו. ההזמנה והתשלום רק בידיים שלכם.`
                : 'ההזמנה והתשלום רק בידיים שלכם.'
            )
          )
        )
      );
      story = trace();
      if (n && shop.bill) real();
      else if (n) estimate('הסכום הסופי באתר');
      else sack.replaceChildren(h('span', {}, 'שום דבר לא נכנס לסל'));
    }

    return { fill, untouched, stayLine };
  };
})();
