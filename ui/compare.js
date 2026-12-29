// השוואת המחירים: כמה השורות ברות השוואה, כמה עולה כל סל, ומה נשאר בחוץ ולמה. הכללים עצמם ב-core/like.js וב-core/basket.js.
// desk הוא הגשר ל-panel.js: המצב והפעולות נשארים שם.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, money, icon, heading, TICK } = Sal.ui,
    L = Sal.like,
    R = Sal.request;
  const { mine } = Sal.align,
    { verdict } = Sal.barcode,
    { uneven, split, variants } = Sal.basket;
  Sal.parts.compare = (desk) => {
    const {
      chain,
      shopInfo,
      sheet,
      paint,
      rowsOf,
      priceIssue,
      openIn,
      loading,
      kg,
      weight,
      amount,
      about,
      costText,
      asText,
      search,
      start,
      check,
      toCheck,
      shareList,
      report,
      level,
      sigOf
    } = desk;

    // כמה השורה הזו ברת השוואה עכשיו. מי שבחר חברה מסוימת ברשת אחת לא מושווה לחברה אחרת שנבחרה לבד ברשת השנייה.
    function levelOf(e) {
      const rows = desk.ids.map((id) => e.rows[id]),
        l = L.level(rows, e.item.query),
        own = rows.filter((r) => r && mine(r)).length;
      return l.level === 'size' && own && own < rows.length && !(l.weighed && R.fresh(e.item.query))
        ? { ...l, level: 'brandless' }
        : l; // לפרי ולירק במשקל אין חברה
    }
    // כמה עולה השורה בכל רשת, לפי סדר הרשתות. הכלל: core/basket.js, amount
    const costsOf = (e) => {
      const rows = desk.ids.map((id) => e.rows[id]),
        base = L.weights(rows, e.item.query)?.base ?? null;
      return rows.map((r) => Sal.basket.amount(r, base));
    };
    const near = (v, about) => (about ? 'כ-' : '') + money(v),
      byStore = (e) =>
        desk.ids.filter((id) => {
          const r = e.rows[id];
          return r?.on && about(r);
        });
    // איפה קילו (או 100 גרם, או ליטר) זול יותר
    const cheapAt = (list) => {
      const all = list.map((v) => v.value),
        low = Math.min(...all),
        at = desk.ids.filter((_, i) => all[i] === low);
      return at.length < desk.ids.length ? `. זול יותר ב${at.map((id) => chain(id).name).join(' וב')}` : '. אותו מחיר';
    };
    const levelAt = (rows) => {
      const e = desk.items.find((x) => desk.ids.some((id) => x.rows[id] && rows.includes(x.rows[id])));
      return !!e && L.fair(levelOf(e));
    };
    const perName = (base) => (base === '100 גרם' ? 'ל-100 גרם' : base === '10 מטר' ? 'ל-10 מטר' : 'ל' + base);
    const perText = (e) => {
      const list = L.unitPrices(desk.ids.map((id) => e.rows[id]));
      return list?.every(Boolean)
        ? list.map((v, i) => `${chain(desk.ids[i]).name} ${money(v.value)}`).join(' · ') +
            ' ' +
            perName(list[0].base) +
            cheapAt(list)
        : '';
    };
    // מוצר שנשקל: המחיר לקילו הוא מה שמשווים
    const kiloText = (e) => {
      const rows = desk.ids.map((id) => e.rows[id]);
      return rows.every((r) => r?.pick?.price != null && r.pick.method !== 'BY_UNIT')
        ? 'לק"ג: ' +
            rows.map((r, i) => `${chain(desk.ids[i]).name} ${money(r.pick.price)}`).join(' · ') +
            cheapAt(rows.map((r) => ({ value: r.pick.price })))
        : perText(e);
    };
    // מה שכתוב על השורה כשזה לא אותו מוצר בדיוק
    function likeText(e) {
      if (desk.ids.length < 2 || e.aligning || !desk.ids.every((id) => e.rows[id]?.on)) return null;
      const { level: l, unknown, why, scaled, grams } = levelOf(e),
        rows = desk.ids.map((id) => e.rows[id]);
      const packs =
          scaled || l === 'packs'
            ? rows.map((r) => (kg(r) ? weight(r.qty) : L.label(r.pick) && (r.qty > 1 ? `${r.qty} × ` : '') + L.label(r.pick)))
            : [],
        apart = packs.length && packs.every(Boolean) ? packs.map((t, i) => `${chain(desk.ids[i]).name} ${t}`).join(' · ') : '';
      if (l === 'same') return null;
      const loose = byStore(e),
        pack = `${loose.every((id) => e.rows[id].pick.method === 'BY_PACKAGE') ? 'חבילה שנשקלת' : 'מוצר שנשקל'} ב${loose.map((id) => chain(id).name).join(' וב')}, המחיר הסופי לפי המשקל`;
      if (loose.length && L.fair({ level: l }))
        return { ok: true, text: `${pack}. משווים לפי ${weight(grams / 1000)} בכל רשת`, per: kiloText(e) };
      if (loose.length && l !== 'other' && l !== 'brandless')
        return {
          text: `${pack}. ${l === 'packs' ? 'המשקל שונה בין הרשתות' : 'המשקל לא ידוע'}, ולכן לא משווים סכום`,
          per: kiloText(e)
        };
      if (l === 'brand' || l === 'size')
        return {
          ok: true,
          text: (l === 'brand' ? 'אותה חברה ואותו גודל' : 'אותו גודל, חברה אחרת') + (scaled && apart ? ` (${apart})` : '')
        };
      if (l === 'packs')
        return {
          text:
            why === 'qty'
              ? 'כמות שונה בין הרשתות'
              : unknown
                ? 'הגודל לא ידוע בכל הרשתות'
                : 'אריזות שונות' + (apart ? `: ${apart}` : ''),
          per: perText(e)
        };
      if (l === 'other') return { text: 'מוצרים שונים, ולכן לא משווים מחיר', per: '' };
      if (l === 'brandless') return { text: 'אותו גודל, אבל לא החברה שבחרתם', per: perText(e) };
      return { text: 'הגודל לא ידוע, ולכן לא משווים מחיר', per: perText(e) };
    }

    // דילוג רק באחת הרשתות מקטין את הסל שלה, ולכן אי אפשר להשוות
    const lopsided = () =>
      desk.items.some((e) => {
        const n = desk.ids.filter((id) => e.rows[id]?.skip).length;
        return n && n < desk.ids.length;
      });
    function summary() {
      const q = quotes(),
        fair =
          q.gap != null &&
          q.full.length === desk.ids.length &&
          !lopsided() &&
          !desk.ids.some((id) => loading(id) || openIn(id).length),
        win = fair && q.gap > 0 ? q.full[0] : null;
      return { q, fair, win, gap: q.gap, short: q.partial.filter((x) => x.short) };
    }

    const ship = (id) => ({ delivery: shopInfo(id).delivery ?? null, minimum: shopInfo(id).minimum ?? null });
    const unlike = () => uneven(desk.ids.map(rowsOf), levelAt);
    const quotes = () =>
      Sal.basket.rankQuotes(
        desk.ids.map((id) => ({
          id,
          name: chain(id).name,
          rows: desk.items.map((e) => e.rows[id]),
          ...ship(id)
        })),
        levelAt
      );
    const by = (gap, about) => `ב${about ? 'כ-' : '-'}${money(gap)}`,
      ofAll = (part) => `ב-${part.count} מתוך ${part.total} מוצרים`;
    const partTitle = (part) =>
      part.win >= 0
        ? `${chain(desk.ids[part.win]).name} זול ${by(part.gap, part.about)} ${ofAll(part)}`
        : `אותו מחיר ${ofAll(part)}`;
    const commonText = (part) =>
      `ב-${part.count} ${part.count === 1 ? 'מוצר' : 'מוצרים'} מתוך ${part.total} משווים אותה כמות: ${desk.ids.map((id, i) => `${chain(id).name} ${near(part.sums[i], part.abouts[i])}`).join(', ')}, לפני משלוח.`;
    // למה מוצר יצא מהסכום. הוא יוצא בכל הרשתות, והסיבה נאמרת פעם אחת
    function whyOut(e, costs) {
      const short = (r) =>
        !r || r.busy
          ? 'עוד מחפשים'
          : r.error
            ? 'החיפוש נכשל'
            : r.skip
              ? 'דילגתם'
              : r.packIssue
                ? 'דרושה בחירה'
                : !r.pick
                  ? 'לא נמצא'
                  : !r.pick.inStock
                    ? 'אזל'
                    : r.twin
                      ? 'כבר בשורה אחרת'
                      : !r.on
                        ? 'דרושה בחירה'
                        : r.pick.price == null
                          ? 'אין מחיר'
                          : 'המשקל לא ידוע';
      const lost = new Map();
      desk.ids.forEach((id, i) => {
        if (!costs[i]) {
          const t = short(e.rows[id]);
          lost.set(t, [...(lost.get(t) ?? []), chain(id).name]);
        }
      });
      if (lost.size)
        return [...lost]
          .map(([t, at]) =>
            at.length === desk.ids.length && desk.ids.length > 1 ? `${t} בכל הרשתות` : `${t} ב${at.join(' וב')}`
          )
          .join(', ');
      const { level: l, why, weighed, unknown } = levelOf(e);
      return l === 'packs' && !unknown
        ? why === 'qty'
          ? 'כמות שונה'
          : weighed
            ? 'משקל שונה'
            : 'אריזות שונות'
        : l === 'other'
          ? 'מוצרים שונים'
          : l === 'brandless'
            ? 'לא החברה שבחרתם'
            : 'הגודל לא ידוע';
    }
    const leftOut = (q) =>
      desk.ids.length < 2
        ? []
        : desk.items
            .map((e, i) =>
              q.part.at[i]
                ? null
                : {
                    name: e.item.query,
                    why: whyOut(
                      e,
                      q.quotes.map((x) => x.costs[i])
                    )
                  }
            )
            .filter(Boolean);
    // כמה זהים המוצרים שבתוך הסכום
    function coverage(q) {
      const n = { same: 0, brand: 0, size: 0, weighed: 0 },
        some = (k, one, many) => (k === 1 ? one : `${k} ${many}`);
      desk.items.forEach((e, i) => {
        if (q.part.at[i]) {
          const { level: l, weighed } = levelOf(e);
          n[weighed ? 'weighed' : l]++;
        }
      });
      if (n.same === desk.items.length) return 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.';
      const all = [
        n.same && `${some(n.same, 'מוצר אחד זהה', 'מוצרים זהים')} לפי ברקוד`,
        n.brand && `${some(n.brand, 'מוצר אחד', 'מוצרים')} מאותה חברה ובאותו גודל`,
        n.size && `${some(n.size, 'מוצר אחד', 'מוצרים')} באותו גודל של חברה אחרת`,
        n.weighed && `${some(n.weighed, 'מוצר אחד', 'מוצרים')} במשקל, לפי אותו משקל`
      ].filter(Boolean);
      return all.length ? all.join('. ') + '.' : '';
    }
    // המסך עונה לפי הסדר: מי זול ובכמה, על אילו מוצרים, מה נשאר בחוץ ולמה, ורק אז הרשתות אחת אחת.
    // כלל: שני סכומים זה ליד זה הם תמיד על אותם מוצרים. מה שיש רק ברשת אחת נאמר בשורה משלו, עם מספר המוצרים.
    // למה יצא ככה, לדיווח (core/trace.js)
    const traced = (e, i, q) => ({
      ask: asText(e.item),
      why:
        desk.ids.length < 2
          ? null
          : q.part.at[i]
            ? ''
            : whyOut(
                e,
                q.quotes.map((x) => x.costs[i])
              ),
      rows: desk.ids.map((id, j) => ({ name: chain(id).name, row: e.rows[id], cost: q.quotes[j].costs[i] }))
    });
    const traceCompare = (title, q) =>
      Sal.trace.compare({
        title,
        count: q.part.count,
        total: desk.items.length,
        shops: q.quotes.map((x, i) => ({
          name: x.name,
          sum: x.sum,
          about: x.about,
          part: q.part.sums[i],
          partAbout: q.part.abouts[i],
          count: x.count - x.unpriced,
          delivery: x.delivery,
          minimum: x.minimum
        })),
        lines: desk.items.map((e, i) => traced(e, i, q))
      });
    function showCompare() {
      if (!desk.items.length) return;
      const q = quotes(),
        { quotes: all, full, partial, delivered, unknown, gap, whole, part } = q,
        several = desk.ids.length > 1,
        first = full[0],
        outs = leftOut(q),
        short = partial.filter((x) => x.short),
        loose = desk.items.filter((e, i) => part.at[i] && all.some((x) => x.costs[i].about));
      const ship = delivered ? 'כולל משלוח' : 'לפני משלוח',
        shops = (l) => l.map((x) => x.name).join(' וב');
      const title = !several
        ? first
          ? 'סל מלא ב' + first.name
          : 'אין כרגע סל מלא'
        : !part.count
          ? 'אין מוצר שאפשר להשוות'
          : !whole
            ? partTitle(part)
            : gap == null
              ? first
                ? `רק ב${first.name} הסל מגיע למינימום`
                : 'הסל קטן ממינימום ההזמנה'
              : gap === 0
                ? `אותו מחיר, ${ship}`
                : `${first.name} זול ${by(gap, part.about)}, ${ship}`;
      const explain = [
        !several && !first && 'פתחו את הפירוט כדי לראות מה חסר. אפשר לחזור לרשימה ולבחור חלופה.',
        several && !whole && part.count > 0 && 'הסכומים כאן הם רק על המוצרים שאפשר להשוות בכל הרשתות, לפני משלוח.',
        whole && gap != null && !delivered && `לא ידוע כמה עולה המשלוח ב${unknown.join(' וב')}, וזה יכול לשנות מי זול יותר.`,
        whole && short.length > 0 && `ב${shops(short)} הסל מתחת למינימום ההזמנה.`,
        loose.length > 0 &&
          `${loose.map((e) => e.item.query).join(', ')}: ${loose.length === 1 ? 'נשקל' : 'נשקלים'} בחנות, ולכן הסכום משוער.${part.steady ? '' : ' ההכרעה תלויה במשקל הזה.'}`
      ].filter(Boolean);
      const trace = traceCompare(title, q);
      Sal.log.mark('compare', trace);
      sheet('השוואת מחירים', 'journey', (close) => {
        const paid = (i) => whole && delivered && all[i].delivery != null,
          same = (i) => (whole ? +(all[i].sum + (paid(i) ? all[i].delivery : 0)).toFixed(2) : part.sums[i]),
          basis = (i) => (paid(i) ? 'כולל משלוח' : 'לפני משלוח');
        function offer(q) {
          const { id, rows } = q,
            at = all.indexOf(q),
            picks = rows.map((r) => r?.pick).filter(Boolean);
          const branches = [...new Set(picks.map((p) => p.branch).filter(Boolean))];
          const time = Math.min(...rows.map((r) => r?.checkedAt).filter(Boolean));
          const site = shopInfo(id).home;
          const chooseShop = () => {
            close();
            desk.setCurrent(id);
            paint();
          };
          const details = h(
            'details',
            {},
            h('summary', {}, 'פירוט מוצרים ומקור'),
            h(
              'p',
              { className: 'small' },
              (Sal.demo ? 'נתוני הדגמה' : 'אתר ' + q.name) +
                ' · אונליין · ' +
                (branches.length ? 'סניף ' + branches.join(', ') : 'סניף לא ידוע'),
              Number.isFinite(time) && ' · נבדק ב־' + new Date(time).toLocaleTimeString('he-IL') + ' · מועד עדכון המקור לא ידוע'
            ),
            desk.items.map((e, i) => {
              const r = rows[i],
                p = r?.pick,
                per = p && Sal.basket.perUnit(p),
                c = q.costs[i];
              return h(
                'div',
                { className: 'detail' },
                h('b', {}, e.item.query, ' · ', r?.on ? (c ? near(c.sum, c.about) : costText(r) || 'מחיר לא ידוע') : 'לא נכלל'),
                h(
                  'p',
                  { className: 'small' },
                  r?.on
                    ? [
                        p.name,
                        p.brand,
                        p.unit,
                        '× ' + amount(r),
                        per && money(per.value) + ' ל־' + per.base,
                        p.promo &&
                          Sal.basket.line(r) < p.price * r.qty &&
                          'כולל מבצע ' + p.promo.qty + ' ב־' + money(p.promo.price)
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : priceIssue(r)
                )
              );
            })
          );
          const count = q.count - q.unpriced,
            b = Sal.basket.bill({ sum: q.sum, delivery: q.delivery }),
            known = shopInfo(id),
            m = (v) => near(v, q.about);
          const big = !count
            ? 'לא ניתן לחשב סך הכול'
            : !several
              ? m(b.big)
              : !part.count
                ? 'אין מה להשוות'
                : near(same(at), whole ? q.about : part.abouts[at]);
          const money2 =
            b.total == null
              ? 'מוצרים בלבד, לפני משלוח'
              : 'כולל משלוח · מוצרים ' + m(b.products) + ' + משלוח ' + money(b.delivery);
          const parts = !count
            ? ''
            : !several
              ? (q.full
                  ? ''
                  : 'סכום חלקי, בלי ' +
                    (desk.items.length - count === 1 ? 'מוצר אחד' : desk.items.length - count + ' מוצרים') +
                    ' · ') + money2
              : !whole
                ? part.count
                  ? `על ${part.count} המוצרים שמשווים, לפני משלוח`
                  : ''
                : paid(at)
                  ? money2
                  : 'מוצרים בלבד, לפני משלוח' + (q.delivery == null ? '' : ' · משלוח ' + money(q.delivery));
          // הסל של הרשת הזו לבדה: כמה מוצרים בו וכמה הוא עולה. לא להשוואה, ולכן בשורה קטנה עם מספר המוצרים
          const alone =
            several &&
            !whole &&
            count > 0 &&
            `${q.full ? 'כל הסל כאן' : 'מה שיש לו מחיר כאן'}, ${count} מתוך ${desk.items.length}: ${m(b.big)} ${b.total == null ? 'לפני משלוח' : 'כולל משלוח'}`;
          const issues = several
            ? []
            : rows.map((r, i) => priceIssue(r) && desk.items[i].item.query + ' · ' + priceIssue(r)).filter(Boolean);
          const failed = desk.items.filter((e) => e.rows[id]?.error);
          const retry = () => {
            close();
            for (const e of failed) {
              delete e.rows[id];
              search(e, [id]);
            }
            paint();
          };
          return h(
            'article',
            { className: 'offer' },
            h('div', { className: 'between' }, h('strong', {}, q.name), h('b', {}, big)),
            parts && h('p', { className: 'parts' }, parts),
            alone && h('p', { className: 'small alone' }, alone),
            issues.length > 0 &&
              h(
                'div',
                { className: 'issues' },
                issues.map((t) => h('p', {}, t))
              ),
            failed.length > 0 && h('button', { className: 'link', onclick: retry }, 'לנסות שוב ב' + q.name),
            ((!several && count > 0) || q.short || q.clubUnknown) &&
              h(
                'p',
                { className: 'small' },
                [
                  !several && count > 0 && 'תומחרו ' + count + ' מתוך ' + desk.items.length,
                  q.short && 'מתחת למינימום',
                  q.clubUnknown && 'הטבת מועדון לא אומתה'
                ]
                  .filter(Boolean)
                  .join(' · ')
              ),
            h(
              'p',
              { className: 'small' },
              [
                q.delivery == null ? 'משלוח לא ידוע' : 'דמי המשלוח כמו שהופיעו ' + (Sal.demo ? 'בהדגמה' : known.seen),
                known.pickup != null && 'איסוף עצמי ' + money(known.pickup),
                'מינימום ' + (q.minimum == null ? 'לא ידוע' : money(q.minimum))
              ]
                .filter(Boolean)
                .join(' · ')
            ),
            details,
            h(
              'div',
              { className: 'links' },
              h('button', { className: 'link', onclick: () => shareList(id, false) }, 'העתקת רשימה'),
              !Sal.demo &&
                (Sal.openStore
                  ? h('button', { className: 'link', onclick: () => Sal.openStore(id, site) }, 'פתיחת אתר הרשת')
                  : h('a', { className: 'link', href: site, target: '_blank', rel: 'noopener noreferrer' }, 'פתיחת אתר הרשת'))
            ),
            h(
              'button',
              {
                className: q === first ? 'go' : 'alt',
                onclick: () => {
                  chooseShop();
                  if (!q.count) {
                    desk.items.forEach((e) => {
                      if (!e.rows[id]?.on) e.open = true;
                    });
                    paint();
                    return;
                  }
                  if (toCheck(id).length) check(id, toCheck(id), false);
                  else if (!q.full) check(id, [...desk.items], true);
                  else start(id);
                }
              },
              !q.count
                ? 'חזרה להשלמה'
                : !q.full || toCheck(id).length
                  ? 'בדיקת הסל ב' + q.name
                  : Sal.demo
                    ? 'הדמיית מילוי סל ב' + q.name
                    : 'ניסיון מילוי סל ב' + q.name
            )
          );
        }
        const cover = several ? coverage(q) : '';
        return [
          h(
            'div',
            { className: 'flow' },
            heading('h2', title),
            several &&
              part.count > 0 &&
              all.map((x, i) =>
                h(
                  'div',
                  { className: 'overview' },
                  h('b', {}, x.name),
                  h(
                    'span',
                    {},
                    near(same(i), whole ? x.about : part.abouts[i]) + ' ' + basis(i) + (x.short ? ' · מתחת למינימום' : '')
                  )
                )
              ),
            explain.map((t) => h('p', {}, t)),
            outs.length > 0 &&
              h(
                'div',
                { className: 'issues outs' },
                h('p', {}, h('b', {}, `לא נכלל בסכומים, באף רשת (${outs.length}):`)),
                outs.map((x) => h('p', {}, `${x.name}: ${x.why}`))
              ),
            cover && h('p', { className: 'small' }, cover),
            [...full, ...partial].map(offer),
            several &&
              h(
                'button',
                {
                  className: 'link',
                  onclick: () => {
                    close();
                    showMatrix();
                  }
                },
                'השוואה לפי מוצר'
              ),
            h(
              'button',
              {
                className: 'link',
                onclick: () => {
                  close();
                  report(null, null, { title: 'פירוט ההשוואה', lines: trace });
                }
              },
              'משהו לא נכון? דיווח'
            ),
            h(
              'p',
              { className: 'small' },
              (Sal.demo
                ? 'הדגמה בלבד · המחירים והמבצעים מומצאים. '
                : 'מלאי, מבצעים ומועדון לא אומתו. כתובת או מועד אחר יכולים לשנות את המשלוח. ') +
                'הזמנה, תשלום, ביטול והחזר מתבצעים מול הרשת.'
            )
          ),
          h('button', { className: 'alt', onclick: close }, 'חזרה לרשימה')
        ];
      });
    }

    let redraw = null; // מצייר מחדש את הטבלה כשהיא פתוחה
    function showMatrix() {
      const top = h('div', { className: 'top' }),
        grid = h('div', { className: 'roll' }),
        end = h('div', { className: 'end' }),
        cols = `grid-template-columns:minmax(0,1fr) repeat(${desk.ids.length},${desk.ids.length > 2 ? 68 : 84}px)`;
      const title = heading('h2', ''),
        sub = h('p', {}),
        tally = h('p', { className: 'small', hidden: true });
      top.append(title, sub, tally);
      const close = sheet('השוואה בין הרשתות', '', (shut) => {
        redraw = () => {
          const { q, fair, win, gap, short } = summary(),
            { part, delivered } = q,
            odd = desk.ids.length > 1 ? unlike() : [],
            outs = leftOut(q);
          title.textContent = win
            ? `${win.name} זול ${by(gap, part.about)}${delivered ? '' : ', לפני משלוח'}`
            : fair
              ? 'אותו מחיר'
              : part.count && part.count < part.total
                ? partTitle(part)
                : 'אי אפשר להכריע';
          const kinds = desk.items.map((e) => verdict(desk.ids.map((id) => e.rows[id]))),
            exact = kinds.filter((k) => k === 'same').length;
          tally.hidden = !exact;
          tally.textContent =
            exact === desk.items.length
              ? 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.'
              : `ב-${exact} מתוך ${desk.items.length} זה בדיוק אותו מוצר, לפי ברקוד.`;
          sub.textContent = fair
            ? `אותה כמות בכל המוצרים. ${delivered ? 'כולל משלוח, לפני מבצעים.' : 'לפני מבצעים ומשלוח.'}`
            : desk.ids.some(loading)
              ? 'עוד מחפש מוצרים…'
              : outs.length
                ? `לא נכלל בסכומים, באף רשת: ${outs.map((x) => `${x.name} (${x.why})`).join(', ')}.${odd.length ? ' במה שנמכר אחרת בכל רשת מוצג מחיר ליחידה, כשהוא ידוע.' : ''}`
                : short.length
                  ? `המוצרים ברי השוואה, אבל ב${short.map((x) => x.name).join(' וב')} הסל קטן ממינימום ההזמנה, ${money(short[0].minimum)}.`
                  : 'לא ניתן לאמת זהות וכמות של כל המוצרים.';
          grid.replaceChildren(
            ...desk.items.map((e, at) => {
              const rows = desk.ids.map((id) => e.rows[id]),
                paid = costsOf(e),
                costs = paid.map((c) => c?.sum ?? null),
                isOdd = odd.includes(e.item.query),
                r = e.rows[desk.cur],
                vs = variants(rows),
                note = likeText(e),
                units = L.unitPrices(rows);
              // אריזות שונות: הזול נקבע לפי מחיר מנורמל (ל-100 גרם/לליטר), לא לפי מחיר האריזה
              const pers = isOdd ? units : null,
                perWin =
                  note && note.per && pers?.every(Boolean) && new Set(pers.map((p) => p.value)).size > 1
                    ? Math.min(...pers.map((p) => p.value))
                    : null;
              const min =
                !isOdd && L.fair(levelOf(e)) && costs.every((c) => c != null) && new Set(costs).size > 1
                  ? Math.min(...costs)
                  : null;
              return h(
                'div',
                { className: 'grid r', style: cols },
                h(
                  'span',
                  {},
                  h('span', { className: 'name' }, vs || !r?.on ? e.item.query : r.pick.name),
                  !vs &&
                    r?.on &&
                    h('span', { className: 'sub' }, kg(r) ? weight(r.qty) : r.qty > 1 ? `${r.qty} יחידות` : r.pick.unit),
                  // נבחר מוצר אחר באחת הרשתות: אומרים מה נבחר בכל אחת, ולא רק ברשת הנוכחית
                  kinds[at] === 'same' && h('span', { className: 'sub same' }, icon(TICK, 4), 'אותו מוצר בדיוק'),
                  vs &&
                    vs.map(
                      (v, i) =>
                        v &&
                        h('span', { className: 'sub' }, `${chain(desk.ids[i]).name}: ${v.name}${v.unit ? ` · ${v.unit}` : ''}`)
                    ),
                  note && h('span', { className: 'sub' }, vs ? note.text.replace(/: .*/, '') : note.text),
                  kinds[at] === 'other' &&
                    !desk.cheapest &&
                    (e.apart?.sig === sigOf(e)
                      ? h('span', { className: 'sub' }, e.apart.text)
                      : h(
                          'button',
                          { className: 'link small', disabled: !!e.aligning, onclick: () => level(e) },
                          e.aligning ? 'מחפש…' : 'להשוות את אותו מוצר'
                        ))
                ),
                rows.map((x, i) =>
                  h(
                    'span',
                    {
                      className:
                        (costs[i] != null && costs[i] === min) || (perWin != null && pers[i].value === perWin)
                          ? 'cost win'
                          : 'cost'
                    },
                    !x
                      ? '…'
                      : x.skip
                        ? 'בלי'
                        : !x.pick || !x.pick.inStock
                          ? 'אין'
                          : x.twin
                            ? '–'
                            : !x.on
                              ? '?'
                              : costs[i] == null
                                ? x.pick.price == null
                                  ? '?'
                                  : h('span', {}, x.pick.price.toFixed(2), h('i', { className: 'per' }, 'לק"ג'))
                                : isOdd && note?.per && pers?.[i]
                                  ? h('span', {}, pers[i].value.toFixed(2), h('i', { className: 'per' }, perName(pers[i].base)))
                                  : (paid[i].about ? 'כ-' : '') + costs[i].toFixed(2)
                  )
                )
              );
            })
          );
          // פיצול שווה רק כשהחיסכון גדול מדמי משלוח נוספים אפשריים
          const sp = fair
            ? split(
                desk.ids.map((id) => desk.items.map((e) => e.rows[id])),
                {
                  costs: q.quotes.map((x) => x.costs),
                  deliveries: desk.ids.map((id) => ship(id).delivery),
                  minimums: desk.ids.map((id) => ship(id).minimum)
                }
              )
            : null;
          // אי אפשר להכריע על כל הסל, אבל כן על המוצרים הזהים
          const shared = !fair && part.count > 0 && !desk.ids.some(loading);
          end.replaceChildren(
            ...[
              shared && h('p', { className: 'small', role: 'status' }, commonText(part)),
              sp &&
                sp.saving >= 10 &&
                h(
                  'p',
                  { className: 'small', role: 'status' },
                  `אם מפצלים (${sp.parts
                    .map((p, i) => (p.count ? `${p.count} ב${q.quotes[i].name}` : null))
                    .filter(Boolean)
                    .join(
                      ', '
                    )}): ${near(sp.sum, part.about)}, חיסכון של ${near(sp.saving, part.about)} מול הסל הזול. ${sp.delivered ? 'כולל משלוח מכל רשת.' : 'לפני דמי משלוח נוספים, שיכולים למחוק את החיסכון.'}`
                ),
              h(
                'button',
                {
                  className: 'alt',
                  onclick: () => {
                    shut();
                    showCompare();
                  }
                },
                'חזרה להשוואה'
              )
            ].filter(Boolean)
          );
        };
        redraw();
        return [
          top,
          h(
            'div',
            { className: 'grid hd', style: cols },
            h('span'),
            desk.ids.map((id) => h('span', {}, chain(id).name))
          ),
          grid,
          end
        ];
      });
      const old = redraw;
      redraw = () => (title.isConnected ? old() : (redraw = null));
      return close;
    }

    return { levelOf, costsOf, near, byStore, likeText, quotes, traced, showCompare, redraw: () => redraw?.() };
  };
})();
