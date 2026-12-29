// מתכון: קישור או טקסט, משם רשימת מצרכים, ומשם לרשימת הקניות. קריאת המתכון עצמה: core/recipe.js.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, icon, thumb, heading, TICK } = Sal.ui,
    { parse } = Sal.parser,
    { key } = Sal.matcher,
    { certain } = Sal.review;
  Sal.parts.recipe = (desk) => {
    const { chain, sheet, report, lane, lookup, put, say, costText } = desk;

    function recipe(text = '', auto = true) {
      sheet('מוצרים ממתכון', '', (close) => {
        const src = h('textarea', { id: 'r', className: 'field', value: text, placeholder: 'https://…' }),
          msg = h('p', { className: 'bad', role: 'alert' }),
          go = h('button', { className: 'go', onclick: run }, 'למצוא את המרכיבים');
        let fault = null;
        const trouble = h(
          'button',
          {
            className: 'link small',
            hidden: true,
            onclick: () => {
              const typed = src.value;
              report(fault, () => recipe(typed, false));
            }
          },
          'דיווח על תקלה'
        );
        async function run() {
          const value = src.value.trim(),
            url = Sal.recipe.link(value);
          msg.textContent = '';
          trouble.hidden = true;
          if (!value) {
            msg.textContent = 'הדביקו קישור למתכון, או את רשימת המרכיבים.';
            src.focus();
            return;
          }
          go.disabled = true;
          go.textContent = 'קורא את המתכון…';
          const site = url ? new URL(url).hostname : null;
          Sal.log.step('recipe', { kind: 'start', fromLink: !!url });
          try {
            const found = url
                ? Sal.recipe.fromHtml(await Sal.fetchPage(url))
                : { name: 'המרכיבים שלך', lines: value.split(/\n+/) },
              list = found ? Sal.recipe.ingredients(found.lines) : [];
            if (!list.length)
              throw Sal.site.fail('לא מצאתי כאן רשימת מרכיבים. אפשר להעתיק אותה מהאתר ולהדביק כאן.', {
                kind: 'unread',
                lines: found?.lines.length ?? 0
              });
            if (src.isConnected) {
              close();
              ingredients(found.name, list);
            }
            return;
          } catch (e) {
            msg.textContent = e.message;
            fault = Sal.log.fault('recipe', { site, error: e });
            trouble.hidden = false;
          }
          go.disabled = false;
          go.textContent = 'למצוא את המרכיבים';
        }
        if (text && auto) setTimeout(run);
        return [
          h(
            'div',
            { className: 'top' },
            heading('h2', 'יש מתכון?'),
            h('label', { htmlFor: 'r' }, 'מדביקים קישור למתכון, או את המרכיבים עצמם. אפשר גם לשתף לכאן מהדפדפן.')
          ),
          h('div', { className: 'end' }, src, msg, trouble, go)
        ];
      });
    }
    function ingredients(title, list) {
      const parsed = list.map((g) => ({
          ...(parse(g.line)[0] ?? { query: g.query, count: null, size: null, group: null }),
          units: true
        })),
        rows = list.map((g, i) => ({
          g,
          item: parsed[i],
          on: false,
          res: null,
          el: h('button', { className: 'ing', role: 'checkbox' })
        }));
      const info = h('p', { role: 'status' }, 'בודק מה יש בסופר…'),
        go = h('button', { className: 'go', disabled: true }, 'בודק…');
      let left = rows.length;
      const found = (x) => x.res && desk.ids.some((id) => certain(x.res[id]) && x.res[id].pick.inStock);
      // נמצאו רק מוצרים שלא בטוח שהם המתאימים: אפשר להוסיף, והבחירה עצמה נעשית ברשימה
      const maybe = (x) => !found(x) && desk.ids.some((id) => x.res?.[id]?.options.some((o) => o.inStock));
      const show = (x) => {
        const r = x.res?.[desk.cur],
          sure = found(x),
          hit = sure || maybe(x),
          ok = r && certain(r) && r.pick.inStock,
          listed = desk.items.some((e) => key(e.item.query) === key(x.item.query)),
          away = sure ? desk.ids.filter((id) => !certain(x.res[id]) || !x.res[id].pick.inStock).map((id) => chain(id).name) : [];
        const need = x.g.raw && x.g.raw !== x.g.query ? `במתכון: ${x.g.raw}` : '';
        x.el.disabled = !hit;
        x.el.setAttribute('aria-checked', String(x.on));
        x.el.onclick = () => {
          x.on = !x.on;
          show(x);
          count();
        };
        x.el.replaceChildren(
          h('span', { className: 'tick' }, icon(TICK, 4)),
          thumb(ok ? r.pick.name : x.g.query, ok ? r.pick.image : null),
          h(
            'div',
            {},
            h('span', { className: 'name' }, ok ? r.pick.name : x.g.query),
            h(
              'span',
              { className: x.res && !hit ? 'sub bad' : 'sub' },
              !x.res
                ? 'בודק…'
                : !hit
                  ? 'לא נמצא בסופר'
                  : !x.on
                    ? [x.g.home ? 'בדרך כלל יש בבית' : 'יש בבית', listed && 'כבר ברשימה שלכם מקודם, ויישאר בה']
                        .filter(Boolean)
                        .join(', ')
                    : [
                        need,
                        !sure && 'לא בטוח איזה מוצר. בוחרים ברשימה',
                        listed && 'כבר ברשימה',
                        away.length && `אין ב${away.join(', ')}`
                      ]
                        .filter(Boolean)
                        .join(', ')
            )
          ),
          h('b', {}, x.on && ok ? costText(r) : '')
        );
      };
      const count = () => {
        const n = rows.filter((x) => x.on).length;
        go.disabled = !n || left > 0;
        go.textContent = left ? 'בודק…' : !n ? 'הכול כבר בבית' : n === 1 ? 'הוספת מוצר אחד לרשימה' : `הוספת ${n} מוצרים לרשימה`;
      };
      const close = sheet(title, '', () => [
        h('div', { className: 'top' }, heading('h2', title), info),
        h(
          'div',
          { className: 'roll' },
          rows.map((x) => x.el)
        ),
        h('div', { className: 'end' }, go)
      ]);
      go.onclick = () => {
        const pick = rows.filter((x) => x.on);
        close();
        const undo = put(
          pick.map((x) => x.item),
          pick.map((x) => x.res)
        );
        desk.toTop();
        say(pick.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${pick.length} מוצרים נוספו לרשימה`, undo);
      };
      rows.forEach(async (x) => {
        show(x);
        const res = await Promise.all(desk.ids.map((id) => lane(id, () => lookup(id, x.item))));
        x.res = Object.fromEntries(desk.ids.map((id, i) => [id, res[i]]));
        x.on = !x.g.home && (found(x) || maybe(x));
        left--;
        info.textContent = left ? `בודק מה יש בסופר… נשארו ${left}` : 'מורידים את הסימון ממה שכבר יש בבית.';
        show(x);
        count();
      });
    }

    return { recipe };
  };
})();
