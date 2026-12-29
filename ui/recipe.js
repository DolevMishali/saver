// מתכון: קישור או טקסט, משם רשימת מצרכים, ומשם לרשימת הקניות. קריאת המתכון עצמה: core/recipe.js.
(() => {
  const Sal = globalThis.Sal;
  Sal.parts ??= {};
  const { h, icon, thumb, heading, TICK } = Sal.ui,
    { key } = Sal.matcher,
    { certain } = Sal.review;
  Sal.parts.recipe = (desk) => {
    const { chain, sheet, report, list, say, costText } = desk;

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
            const found = await list.fromRecipe(value);
            if (src.isConnected) {
              close();
              ingredients(found.name, found.list);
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
    function ingredients(title, items) {
      // res: מה יש ברשתות (engines/list.js, probe)
      const rows = items.map(({ g, item }) => ({ g, item, on: false, res: null, el: h('button', { className: 'ing', role: 'checkbox' }) }));
      const info = h('p', { role: 'status' }, 'בודק מה יש בסופר…'),
        go = h('button', { className: 'go', disabled: true }, 'בודק…');
      let left = rows.length;
      const show = (x) => {
        const r = x.res?.rows[desk.cur],
          sure = x.res?.sure.length > 0,
          hit = sure || x.res?.maybe,
          ok = r && certain(r) && r.pick.inStock,
          listed = desk.items.some((e) => key(e.item.query) === key(x.item.query)),
          away = sure ? desk.ids.filter((id) => !x.res.sure.includes(id)).map((id) => chain(id).name) : [];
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
        const undo = list.put(
          pick.map((x) => x.item),
          pick.map((x) => x.res.rows)
        );
        desk.toTop();
        say(pick.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${pick.length} מוצרים נוספו לרשימה`, undo);
      };
      rows.forEach(async (x) => {
        show(x);
        x.res = await list.probe(x.item);
        x.on = !x.g.home && (x.res.sure.length > 0 || x.res.maybe);
        left--;
        info.textContent = left ? `בודק מה יש בסופר… נשארו ${left}` : 'מורידים את הסימון ממה שכבר יש בבית.';
        show(x);
        count();
      });
    }

    return { recipe };
  };
})();
