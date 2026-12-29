// מסכי השוואת המחירים: התשובה, והטבלה לפי מוצר. המספרים והמשפטים באים מוכנים מ-engines/compare.js, וכאן רק מציירים אותם.
// desk הוא הגשר ל-panel.js.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, money, icon, heading, TICK } = Sal.ui;

  Sal.parts.compare = (desk) => {
    const { compare, chain, shopInfo, sheet, paint, search, start, check, toCheck, shareList, report, level } = desk;
    const small = (text) => h('p', { className: 'small' }, text);

    // ---- הסל ברשת אחת ----
    function source(x) {
      return h('details', {},
        h('summary', {}, 'פירוט מוצרים ומקור'),
        h('p', { className: 'small' },
          `${Sal.demo ? 'נתוני הדגמה' : 'אתר ' + x.name} · אונליין · ${x.branches.length ? 'סניף ' + x.branches.join(', ') : 'סניף לא ידוע'}`,
          x.checkedAt && ` · נבדק ב־${new Date(x.checkedAt).toLocaleTimeString('he-IL')} · מועד עדכון המקור לא ידוע`),
        x.lines.map((l) => h('div', { className: 'detail' }, h('b', {}, l.name, ' · ', l.cost), small(l.text))));
    }
    function terms({ id, quote }) {
      const known = shopInfo(id);
      return small([
        quote.delivery == null ? 'משלוח לא ידוע' : 'דמי המשלוח כמו שהופיעו ' + (Sal.demo ? 'בהדגמה' : known.seen),
        known.pickup != null && 'איסוף עצמי ' + money(known.pickup),
        'מינימום ' + (quote.minimum == null ? 'לא ידוע' : money(quote.minimum))
      ].filter(Boolean).join(' · '));
    }
    function siteLink(id) {
      const site = shopInfo(id).home, text = 'פתיחת אתר הרשת';
      if (Sal.demo) return null;
      return Sal.openStore
        ? h('button', { className: 'link', onclick: () => Sal.openStore(id, site) }, text)
        : h('a', { className: 'link', href: site, target: '_blank', rel: 'noopener noreferrer' }, text);
    }
    function nextLabel({ id, name, quote }) {
      if (!quote.count) return 'חזרה להשלמה';
      if (!quote.full || toCheck(id).length) return 'בדיקת הסל ב' + name;
      return (Sal.demo ? 'הדמיית מילוי סל ב' : 'ניסיון מילוי סל ב') + name;
    }
    function offer(x, close) {
      const { id, name, quote } = x;
      function retry() {
        close();
        for (const e of x.failed) {
          delete e.rows[id];
          search(e, [id]);
        }
        paint();
      }
      function next() {
        close();
        desk.setCurrent(id);
        paint();
        if (!quote.count) {
          for (const e of desk.items) if (!e.rows[id]?.on) e.open = true;
          paint();
        } else if (toCheck(id).length) check(id, toCheck(id), false);
        else if (!quote.full) check(id, [...desk.items], true);
        else start(id);
      }
      return h('article', { className: 'offer' },
        h('div', { className: 'between' }, h('strong', {}, name), h('b', {}, x.big)),
        x.parts && h('p', { className: 'parts' }, x.parts),
        x.alone && h('p', { className: 'small alone' }, x.alone),
        x.issues.length > 0 && h('div', { className: 'issues' }, x.issues.map((t) => h('p', {}, t))),
        x.failed.length > 0 && h('button', { className: 'link', onclick: retry }, 'לנסות שוב ב' + name),
        x.notes.length > 0 && small(x.notes.join(' · ')),
        terms(x),
        source(x),
        h('div', { className: 'links' }, h('button', { className: 'link', onclick: () => shareList(id, false) }, 'העתקת רשימה'), siteLink(id)),
        h('button', { className: x.first ? 'go' : 'alt', onclick: next }, nextLabel(x)));
    }

    // ---- התשובה ----
    function showCompare() {
      if (!desk.items.length) return;
      const a = compare.answer();
      Sal.log.mark('compare', a.trace);
      sheet('השוואת מחירים', 'journey', (close) => [
        h('div', { className: 'flow' },
          heading('h2', a.title),
          a.overview.map((x) => h('div', { className: 'overview' }, h('b', {}, x.name), h('span', {}, x.text))),
          a.explain.map((t) => h('p', {}, t)),
          a.outs.length > 0 && h('div', { className: 'issues outs' },
            h('p', {}, h('b', {}, `לא נכלל בסכומים, באף רשת (${a.outs.length}):`)),
            a.outs.map((x) => h('p', {}, `${x.name}: ${x.why}`))),
          a.cover && small(a.cover),
          a.offers.map((x) => offer(x, close)),
          a.several && h('button', { className: 'link', onclick: () => { close(); showMatrix(); } }, 'השוואה לפי מוצר'),
          h('button', { className: 'link', onclick: () => { close(); report(null, null, { title: 'פירוט ההשוואה', lines: a.trace }); } }, 'משהו לא נכון? דיווח'),
          small((Sal.demo ? 'הדגמה בלבד · המחירים והמבצעים מומצאים. ' : 'מלאי, מבצעים ומועדון לא אומתו. כתובת או מועד אחר יכולים לשנות את המשלוח. ')
            + 'הזמנה, תשלום, ביטול והחזר מתבצעים מול הרשת.')),
        h('button', { className: 'alt', onclick: close }, 'חזרה לרשימה')
      ]);
    }

    // ---- הטבלה ----
    const sub = (...kids) => h('span', { className: 'sub' }, ...kids);
    function sameProduct({ entry, tried }) {
      if (tried) return sub(tried);
      return h('button', { className: 'link small', disabled: !!entry.aligning, onclick: () => level(entry) }, entry.aligning ? 'מחפש…' : 'להשוות את אותו מוצר');
    }
    const line = (x, style) => h('div', { className: 'grid r', style },
      h('span', {},
        h('span', { className: 'name' }, x.name),
        x.sub != null && sub(x.sub),
        x.same && h('span', { className: 'sub same' }, icon(TICK, 4), 'אותו מוצר בדיוק'),
        x.picks.map((t) => sub(t)),
        x.note && sub(x.note),
        x.level && sameProduct(x)),
      x.cells.map((c) => h('span', { className: c.win ? 'cost win' : 'cost' }, c.per ? h('span', {}, c.text, h('i', { className: 'per' }, c.per)) : c.text)));

    let redraw = null;   // מצייר מחדש את הטבלה כשהיא פתוחה
    function showMatrix() {
      const { ids } = desk, style = `grid-template-columns:minmax(0,1fr) repeat(${ids.length},${ids.length > 2 ? 68 : 84}px)`;
      const title = heading('h2', ''), about = h('p', {}), tally = h('p', { className: 'small', hidden: true });
      const grid = h('div', { className: 'roll' }), end = h('div', { className: 'end' });
      sheet('השוואה בין הרשתות', '', (close) => {
        const back = h('button', { className: 'alt', onclick: () => { close(); showCompare(); } }, 'חזרה להשוואה');
        redraw = () => {
          if (!title.isConnected && grid.childNodes.length) { redraw = null; return; }   // החלון נסגר
          const t = compare.table();
          title.textContent = t.title;
          about.textContent = t.sub;
          tally.textContent = t.tally;
          tally.hidden = !t.tally;
          grid.replaceChildren(...t.lines.map((x) => line(x, style)));
          end.replaceChildren(...t.notes.map((text) => h('p', { className: 'small', role: 'status' }, text)), back);
        };
        redraw();
        return [
          h('div', { className: 'top' }, title, about, tally),
          h('div', { className: 'grid hd', style }, h('span'), ids.map((id) => h('span', {}, chain(id).name))),
          grid, end
        ];
      });
    }

    return { showCompare, redraw: () => redraw?.() };
  };
})();
