// מסכי המילוי: הסל מתמלא, מסך הסיום, והשורה "עדיין בסל באתר" במסך הבית. ההחלטות והפניות לאתר: engines/fill.js.
// שום דבר כאן לא לוחץ על הזמנה או תשלום.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, bill, icon, picture, heading, TICK } = Sal.ui, { amount, kg } = Sal.line;

  Sal.parts.fill = (desk) => {
    const { app, filler, chain, view, home, say, start, check, report, rowsOf, loginSheet, showNews } = desk;

    // ---- מה נשאר בסל באתר ----
    function stayLine() {
      const { ui } = desk, list = filler.leftovers(), sig = JSON.stringify(list);
      filler.verifyLeft();
      if (sig === ui.staySig) return;
      ui.staySig = sig;
      ui.stay.hidden = !list.length;
      ui.stay.replaceChildren(...list.map((x) => h('p', {}, x.text)), ...(list.length ? [h('button', { className: 'link small', onclick: filler.dismiss }, 'הבנתי')] : []));
    }

    // ---- המילוי ----
    const fill = (id) => filler.exclusive(id, () => fillNow(id));

    // מצייר את המסך, ומחזיר את מה שהמנוע מעדכן בו תוך כדי
    function progress(todo) {
      let halted = false;
      const now = h('p', { role: 'status' }, 'בודק חיבור לחשבון…');
      const stop = h('button', { className: 'alt', onclick: () => { halted = true; stop.disabled = true; stop.textContent = 'עוצר…'; } }, 'עצירה');
      const rail = h('div', { className: 'rail' }), box = h('div', { className: 'belt', 'aria-hidden': 'true' }, todo.map(({ r }) => picture(r.pick.name, r.pick.image)), rail);
      const lines = todo.map(({ r }) => h('li', {}, h('span', { className: 'dot' }, icon(TICK, 4)), h('span', { className: 'n' }, r.pick.name), h('span', { className: 'q' }, (kg(r) ? '' : 'x') + amount(r))));
      function move(i) {
        [...box.children].slice(0, -1).forEach((el, j) => {
          el.style.transform = `translateX(${(j - i) * 190}px) scale(${j === i ? 1 : .72})`;
          el.style.visibility = Math.abs(j - i) > 3 ? 'hidden' : '';
        });
        rail.style.backgroundPosition = `${i * -190}px 0`;
      }
      view('fill', h('div', { className: 'screen' },
        h('div', { className: 'title' }, heading('h1', 'הסל מתמלא'), now), box,
        h('ul', { className: 'steps roll' }, lines),
        h('div', { className: 'low' },
          h('span', { className: 'small' }, app && !Sal.native ? 'אפשר לעבור ללשונית אחרת, אבל לא לסגור את זו.' : 'משאירים את האפליקציה פתוחה עד הסוף.'), stop)));
      move(0);
      return {
        halted: () => halted,
        phase() { now.textContent = 'בודק שוב מחירים ומלאי…'; },
        item(i, state) {
          lines[i].className = state;
          if (state !== 'now') return;
          move(i);
          now.textContent = `${i + 1} מתוך ${todo.length}: ${todo[i].r.pick.name}`;
          lines[i].scrollIntoView({ block: 'nearest' });
        }
      };
    }

    async function fillNow(id) {
      Sal.back = () => true;
      const todo = filler.plan(id);
      if (!todo.length) { home(); say('אין מה למלא כרגע.'); return; }
      const result = await filler.run(id, todo, progress(todo));
      const next = {
        stopped() { home(); if (result.begun) say('המילוי נעצר. מה שכבר נכנס נשאר בסל.'); },
        offline() { home(); say(result.error.message, () => report(result.fault), 'דיווח'); },
        login() { home(); askLogin(id); },
        news() { showNews(id, result.news); },
        check() { check(id, result.list, false); },
        done() {
          if (result.good.length) desk.bought(result.good.map(({ e }) => e.item.query));
          finish(id, result);
        }
      };
      next[result.kind]();
    }

    function askLogin(id) {
      const { name } = chain(id), other = desk.ids.find((x) => x !== id && !chain(x).needsLogin && rowsOf(x).some((r) => r.on));
      loginSheet(id, {
        title: `נכנסים פעם אחת ל${name}`,
        text: 'הרשימה מוכנה. הסל נשמר בחשבון שלכם באתר, ולכן נכנסים לפני המילוי.',
        strong: 'מיד אחרי הכניסה הסל יתמלא לבד. אם משהו ישתנה בחשבון שלכם, נשאל קודם.',
        yes: `כניסה באתר ${name}`,
        no: other ? `להמשיך ב${chain(other).name}, בלי כניסה עכשיו` : 'לא עכשיו',
        done(entered, pressed) {
          if (!entered) { if (pressed && other) start(other); return; }
          // החיפוש נעשה כאורח. אחרי הכניסה הכול נבדק שוב, כדי לא לדרוס בשקט כמות או מחיר שהשתנו בחשבון.
          filler.forgetChecks(id);
          if (desk.screen === 'home' && !desk.sheetOpen) fill(id);
        }
      });
    }

    // ---- הסיום ----
    const AT = [[2, -12, 14], [25, -4, 44], [49, 6, 24], [72, 14, 4]];   // המוצרים שמציצים מהשקית
    const peek = (good) => h('div', { className: 'peek', 'aria-hidden': 'true' }, good.slice(0, AT.length).map(({ r }, i) => {
      const [left, turn, up] = AT[i];
      return h('span', { className: 'pic', style: `left:${left}%;bottom:calc(min(270px,72%) - 34px + ${up}px);transform:rotate(${turn}deg)` }, picture(r.pick.name, r.pick.image));
    }));

    // הכפתור רק מוביל לדף התשלום. האפליקציה לא לוחצת שם על כלום: הזמנה ותשלום הם של המשתמש בלבד.
    function toSite(id) {
      const shop = chain(id), text = Sal.demo ? 'הדמיית מעבר לאתר הרשת' : 'לבדיקת הסל באתר ' + shop.name;
      const open = async () => { try { await shop.openCheckout(); } catch (e) { Sal.log.fault('checkout', { store: id, error: e }); } };
      if (shop.openCheckout) return h('button', { className: 'go ink', onclick: open }, text);
      if (app) return h('a', { className: 'go ink', href: shop.checkoutUrl, target: '_blank' }, text);
      return [h('a', { className: 'go ink', href: shop.checkoutUrl }, text), h('button', { className: 'alt', onclick: () => location.reload() }, 'הצגת הסל')];
    }

    function finish(id, result) {
      const { good, failed, gone } = result, shop = chain(id), n = good.length, s = filler.summary(id, result);
      const { unpriced, out, skipped, swapped } = s, partial = out.length || skipped.length || gone.length;
      const weighed = unpriced === 1 ? 'בלי מוצר אחד שנשקל בחנות' : unpriced ? `בלי ${unpriced} מוצרים שנשקלים בחנות` : null;
      const sack = h('div', { className: 'sack', role: 'status' }), told = h('div', { className: 'told-site', role: 'status' });
      let story = null;
      const amounts = (...args) => sack.replaceChildren(...bill(...args).filter(Boolean));
      const estimate = (note) => amounts(s.bill, weighed, note);
      const again = () => { filler.allowAgain(id, gone); fill(id); };
      function tell(lines = []) {
        told.replaceChildren(...s.notes.map((t) => h('p', { className: 'stays' }, t)),
          ...(gone.length ? [h('button', { className: 'link small', onclick: again }, 'להוסיף שוב')] : []), ...lines.map((t) => h('p', {}, t)));
        told.hidden = !told.childNodes.length;
      }
      async function real() {
        estimate('קורא את הסכום מהסל באתר…');
        const { site, lines, trace } = await s.real();
        story = trace;
        if (!sack.isConnected) return;
        if (!site) { estimate('הסכום הסופי באתר'); return; }
        amounts(Sal.basket.bill({ site }), site.items?.some((x) => x.weighed) && 'מה שנשקל יתעדכן לפי המשקל בפועל');
        tell(lines);
      }
      const back = () => { filler.forgetCheck(id); home(); return true; };
      Sal.back = back;
      tell();
      view('done', h('div', { className: 'screen' },
        h('div', { className: 'title' },
          heading('h1', n ? (partial ? 'הסל התמלא חלקית' : 'הסל מוכן') : 'הסל לא התמלא'),
          h('p', { role: 'status' }, n ? `${n === 1 ? 'מוצר אחד מחכה' : `${n} מוצרים מחכים`} ב${shop.name}` : (failed[0]?.why ?? (gone.length ? 'המוצרים הוסרו מהסל באתר' : '')))),
        h('div', { className: 'show' }, peek(good), sack),
        h('div', { className: 'end white' }, told,
          out.length > 0 && h('p', { className: 'bad' }, `לא נכנסו לסל: ${out.join(', ')}${n && failed[0] ? ` (${failed[0].why})` : ''}`),
          skipped.length > 0 && h('p', {}, `דילגתם: ${skipped.join(', ')}`),
          swapped.length > 0 && h('p', {}, `תחליפים: ${swapped.join(', ')}`),
          n ? toSite(id) : h('button', { className: 'go ink', onclick: () => fill(id) }, 'לנסות שוב'),
          h('button', { className: 'alt', onclick: back }, 'שכחתי משהו, חזרה לרשימה'),
          h('button', { className: 'link small', onclick: () => report(failed[0]?.fault ?? null, null, { title: 'פירוט המילוי', lines: story ?? s.trace() }) }, 'משהו לא נכון? דיווח'),
          h('p', { className: 'small mid' }, (n && Sal.native && !shop.needsLogin ? `אם עוד לא נכנסתם לחשבון, ${shop.name} תבקש את זה עכשיו. ` : '') + 'ההזמנה והתשלום רק בידיים שלכם.'))));
      story = s.trace();
      if (n && shop.bill) real();
      else if (n) estimate('הסכום הסופי באתר');
      else sack.replaceChildren(h('span', {}, 'שום דבר לא נכנס לסל'));
    }

    return { fill, stayLine };
  };
})();
