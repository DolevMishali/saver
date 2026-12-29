// "רגע לפני שממלאים": כרטיס אחד בכל פעם, רק למוצרים שצריכים החלטה, ובסוף סיכום קצר.
// desk הוא הגשר ל-panel.js: המצב והפעולות נשארים שם. מה צריך החלטה נקבע ב-core/review.js.
(() => {
  const Sal = globalThis.Sal, { h, money, bill, icon, picture, heading, TICK } = Sal.ui, { reasons } = Sal.review;
  const YES = { substitute: 'לקחת את התחליף', cheaper: 'לקחת את הזול', twin: 'בסדר, פעם אחת', cart: 'להחליף את הכמות' };
  const BACK = 'M9 5l7 7-7 7';

  function review(desk, { id, list, all }) {
    const shop = desk.chain(id), count = h('p', { className: 'small', role: 'status' }), title = heading('h1', 'רגע לפני שממלאים'), fillBar = h('i'), body = h('main', { className: 'roll list check' }), foot = h('footer');
    let at = 0, sig = '', ended = false, drawn = null;
    const row = (e) => e.rows[id], live = (e) => desk.items.includes(e), busy = (e) => !row(e) || !!row(e).busy;
    title.className = 'long';
    desk.view('review', h('div', { className: 'screen' },
      h('header', { className: 'head' }, h('div', { className: 'bar' }, h('button', { className: 'round', 'aria-label': 'חזרה', onclick: back }, icon(BACK)), title), count, h('div', { className: 'meter', 'aria-hidden': 'true' }, fillBar)),
      body, h('div', { className: 'dock' }, foot)));
    Sal.back = back;

    // חזרה: לכרטיס הקודם, ומהראשון לרשימה
    function back() { if (ended) { ended = false; at = list.length - 1; } else if (at === 0) { desk.home(); return true; } else at--; while (at > 0 && !live(list[at])) at--; show(); return true; }
    function next() {
      do at++; while (at < list.length && (!live(list[at]) || (!all && !desk.waits(list[at], id).length && !busy(list[at]))));
      if (at >= list.length) {   // בחירה או עריכה יכולות להוליד שאלה חדשה
        const more = desk.items.filter((e) => busy(e) || desk.waits(e, id).length); more.forEach((e) => { const i = list.indexOf(e); if (i >= 0) { list.splice(i, 1); at--; } list.push(e); });
        ended = !more.length;
      }
      show();
    }
    function show() { sig = ''; draw(); body.scrollTop = 0; title.focus({ preventScroll: true }); }
    const shut = (e) => { e.editing = e.others = e.rule = false; }, ok = (e) => { shut(e); desk.accept(e, id); next(); }, pass = (e) => { shut(e); desk.skip(e, id); next(); };

    function draw() {
      if (!title.isConnected) return;
      if (ended) { summary(); return; }
      let e = list[at]; if (!live(e)) { next(); return; }
      const r = row(e) ?? { busy: true, item: e.item, options: [] }, p = r.pick, now = JSON.stringify([at, list.length, p?.code, r.qty, r.method, r.busy, r.error, r.skip, r.packIssue, r.substitute, r.options.length, r.search, e.item, e.others, e.editing, e.rule, Sal.review.asks(r), p?.price, p?.inCart, desk.prefs.policy, desk.rule(e)]);
      if (now === sig) return;
      const keep = body.contains(desk.root.activeElement) || foot.contains(desk.root.activeElement) ? desk.root.activeElement.dataset.k : null, typed = drawn === e ? body.querySelector('[data-k=edit]')?.value : null;
      sig = now; drawn = e; count.textContent = `${at + 1} מתוך ${list.length} ${all ? 'ברשימה' : 'לבדיקה'}, ${shop.name}`; fillBar.style.width = `${Math.round((at + 1) / list.length * 100)}%`;
      const why = reasons(r, desk.info(e, id)), main = why[0]?.kind, gone = !p || !p.inStock;
      // אפשרויות לבחירה: השאלה הפתוחה, תחליפים במקום מה שאזל, או מה שהוחלף
      const q = !r.busy && !gone ? desk.question(e, r) : null, o = r.options, use = (x) => [x.name, x === p, () => desk.choose(e, r, x)];
      const spare = main === 'out' || (r.only && !p) ? o.filter((x) => x.inStock).slice(0, 3) : main === 'substitute' ? o.filter((x) => x.inStock && x !== p).slice(0, 2) : main === 'close' ? [Sal.review.rival(r)].filter(Boolean) : main === 'cheaper' ? o.filter((x) => x.name === p.cheaper.than).slice(0, 1) : [];
      const chips = q?.must ? q : spare.length ? { title: main === 'cheaper' ? 'או להישאר עם:' : main === 'close' ? 'או האריזה השנייה:' : 'או במקומו:', chips: spare.map(main === 'close' ? (x) => [`${x.name}, ${x.unit}`, false, () => desk.choose(e, r, x)] : use) } : null;
      const press = (go) => () => { go(); if (!r.busy && !r.packIssue && !e.swap) ok(e); };   // בחירה במוצר מסוים היא גם האישור. שאלת סוג מחפשת קודם, והכרטיס מראה מה נמצא
      const editing = e.editing || (!p && !r.busy && !r.error), field = editing && h('input', { className: 'field', type: 'text', 'data-k': 'edit', value: typed ?? desk.asText(e.item), 'aria-label': `תיקון: ${e.item.query}`, enterkeyhint: 'search', onkeydown: (x) => { if (x.key === 'Enter') { x.preventDefault(); find(); } } }), find = () => { desk.edit(e, field.value); };
      const per = p && p.method === 'BY_UNIT' ? desk.perUnit(p) : null, facts = p ? [p.brand, p.unit, per && `${money(per.value)} ${per.base === 'ליטר' ? 'לליטר' : `ל-${per.base}`}`, desk.kg(r) && p.price != null && `${money(p.price)} לק"ג`].filter(Boolean).join(' · ') : '';
      const ruled = !r.error && !r.busy && (e.rule || r.only || ['substitute', 'out'].includes(main));   // המדיניות מוצגת מעצמה רק כשמשהו אזל
      const name = p?.name ?? e.item.query, step = (dir) => () => { if (dir < 0 && r.qty - Sal.matcher.step(p, r.method) <= 1e-6) pass(e); else desk.change(e, dir); };

      body.replaceChildren(...[
        h('div', { className: 'why', role: 'status' }, r.busy ? h('p', {}, 'מחפש…') : r.skip ? h('p', {}, 'דילגתם על המוצר הזה.') : why.length ? why.map((x) => h('p', {}, x.text)) : h('p', { className: 'fine' }, icon(TICK, 4), 'הכול נראה תקין.')),
        h('div', { className: gone ? 'photo off' : 'photo', style: `background:${Sal.art(name).bg}` }, picture(name, p?.image)),
        h('h2', {}, name), facts && h('p', { className: 'mid facts' }, facts), Sal.text.key(name) !== Sal.text.key(e.item.query) && h('p', { className: 'small mid soft' }, `ברשימה כתבתם: ${desk.asText(e.item)}`),
        chips && !r.busy && h('div', { className: 'more' }, h('p', {}, chips.title), chips.chips.map(([t, on, go]) => h('button', { className: 'chip', 'data-k': 'c' + t, 'aria-pressed': String(on), onclick: press(go) }, t))),
        p && !gone && h('div', { className: 'line deal' }, h('div', { className: 'step' }, h('button', { 'data-k': '+', 'aria-label': `עוד ${name}`, onclick: step(1) }, '+'), h('b', { className: desk.kg(r) ? 'w' : '', 'aria-live': 'polite' }, desk.amount(r)), h('button', { 'data-k': '-', 'aria-label': `פחות ${name}`, onclick: step(-1) }, '−')), h('b', { className: 'price' }, desk.costText(r) || 'המחיר לא ידוע')),
        field && h('div', { className: 'more' }, !p && h('p', {}, 'אפשר לכתוב את זה אחרת:'), h('div', { className: 'edit' }, field, h('button', { onclick: find }, 'חיפוש'))),
        r.error && p && h('p', { className: 'bad mid', role: 'alert' }, r.error),
        h('div', { className: 'more tools' }, o.length > 1 && h('button', { className: 'chip quiet', 'data-k': 'alt', 'aria-expanded': String(!!e.others), onclick: () => { e.others = !e.others; draw(); } }, 'מוצר אחר'), p && h('button', { className: 'chip quiet', 'data-k': 'pen', 'aria-expanded': String(!!e.editing), onclick: () => { e.editing = !e.editing; draw(); body.querySelector('[data-k=edit]')?.focus(); } }, 'עריכה'), !ruled && h('button', { className: 'chip quiet', 'data-k': 'rule', onclick: () => { e.rule = true; draw(); } }, 'אם אזל'), r.error && h('button', { className: 'chip quiet', 'data-k': 'rep', onclick: () => desk.report(r.fault) }, 'דיווח על תקלה')),
        e.others && h('div', { className: 'more' }, desk.otherList(e, r, (x) => { e.others = false; desk.choose(e, r, x); if (!r.packIssue && !e.swap) ok(e); })),
        ruled && desk.policyChips(e, why.length && gone || main === 'substitute' ? 'ובפעם הבאה שהוא אוזל:' : undefined)
      ].filter(Boolean));

      const skip = (cls, text = 'לדלג הפעם') => h('button', { className: cls, 'data-k': 'skip', onclick: () => pass(e) }, text);
      foot.replaceChildren(h('div', { className: 'act' }, ...(r.busy ? [h('button', { className: 'go', disabled: true }, 'מחפש…')]
        : r.skip ? [h('button', { className: 'go', 'data-k': 'go', onclick: next }, 'להמשיך'), h('button', { className: 'side', 'data-k': 'back', onclick: () => desk.unskip(e, id) }, 'להחזיר לקנייה')]
          : r.packIssue ? [skip('go','לדלג הפעם')]
          : main === 'error' ? [h('button', { className: 'go', 'data-k': 'go', onclick: () => { r.busy = true; desk.search(e, [id]); draw(); } }, 'לנסות שוב'), skip('side')]
            : gone ? [skip('go', 'לדלג על זה ולהמשיך')]
              : [h('button', { className: 'go', 'data-k': 'go', onclick: () => ok(e) }, YES[main] ?? (why.length ? 'אישור' : 'בסדר')), main !== 'twin' && skip('side', main === 'cart' ? `להשאיר ${p.inCart}` : 'לדלג הפעם')].filter(Boolean))));
      if (keep) ([...body.querySelectorAll('[data-k]'), ...foot.querySelectorAll('[data-k]')].find((b) => b.dataset.k === keep) ?? title).focus({ preventScroll: true });
    }

    function summary() {
      const on = desk.items.filter((e) => row(e)?.on && !desk.waits(e, id).length), off = desk.items.filter((e) => row(e)?.skip), total = Sal.basket.total(on.map(row)), known = desk.shopInfo(id), cost = Sal.basket.bill({ sum: total.sum, delivery: known.delivery, partial: total.unpriced > 0 }), lacks = known.minimum != null && total.sum < known.minimum, swaps = on.filter((e) => row(e).substitute);
      const now = JSON.stringify(['end', on.length, off.length, total]); if (now === sig) return; sig = now;
      count.textContent = off.length ? `${shop.name}, אחרי הבדיקה` : `הכול נראה תקין, ${shop.name}`; fillBar.style.width = '100%';
      const line = (label, text) => h('li', {}, h('b', {}, label), h('span', {}, text)), names = (l) => l.map((e) => row(e).pick && row(e).on ? row(e).pick.name : e.item.query).join(', ');
      body.replaceChildren(h('div', { className: 'total' }, bill(cost, total.unpriced > 0 && (total.unpriced === 1 ? 'בלי מוצר אחד שנשקל בחנות' : `בלי ${total.unpriced} מוצרים שנשקלים בחנות`))),
        h('ul', { className: 'facts-list' }, ...[line('נכנסים לסל', on.length === 1 ? 'מוצר אחד' : on.length ? `${on.length} מוצרים` : 'כלום'), off.length > 0 && line('דולגו', names(off)), swaps.length > 0 && line('תחליפים', names(swaps)), line('משלוח', known.delivery != null ? `${money(known.delivery)}, כמו שראיתי ${known.seen}. אחרי המילוי אבדוק את הסכום בסל עצמו.` : 'לא ידוע מראש. יופיע באתר של הרשת.'), line('מינימום הזמנה', known.minimum == null ? 'לא ידוע לי. יופיע באתר של הרשת.' : `${money(known.minimum)}${lacks ? `. חסרים עוד ${money(known.minimum - total.sum)}` : ''}`)].filter(Boolean)));
      foot.replaceChildren(h('button', { className: 'go', 'data-k': 'go', disabled: !on.length, onclick: () => desk.fill(id) }, `למלא סל ב${shop.name}`),
        h('div', { className: 'act' }, h('button', { className: 'side wide', onclick: desk.home }, 'חזרה לרשימה'), !all && h('button', { className: 'side wide', onclick: () => { list = desk.items.filter((e) => row(e)); all = true; ended = false; at = 0; if (list.length) show(); } }, 'לעבור על הכול')));
    }
    show(); return draw;
  }
  (Sal.screens ??= {}).review = review;
})();
