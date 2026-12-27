(() => {
  const Sal = globalThis.Sal;
  if (document.getElementById('sal-auto')) return;
  const chain = Sal.chains.shufersal, { parse } = Sal.parser, { rank, quantity, key } = Sal.matcher;

  const store = globalThis.chrome?.storage?.local
    ? { get: async (k) => (await chrome.storage.local.get(k))[k], set: (k, v) => chrome.storage.local.set({ [k]: v }) }
    : { get: async (k) => JSON.parse(localStorage.getItem('sal:' + k) ?? 'null') ?? undefined, set: async (k, v) => localStorage.setItem('sal:' + k, JSON.stringify(v)) };
  const MEM = 'picks:' + chain.id;

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
    }
    e.append(...kids.flat().filter((x) => x != null && x !== false));
    return e;
  };
  const money = (n) => `${n.toFixed(2)} ₪`;

  const host = h('div', { id: 'sal-auto' });
  const root = host.attachShadow({ mode: 'open' });
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;margin:0;font-family:"Segoe UI","Arial Hebrew",Arial,sans-serif}
  .tab,.panel{direction:rtl;color:#1f2a24;font-size:15px;line-height:1.4}
  .tab{position:fixed;right:0;top:42%;z-index:2147483000;background:#175c43;color:#fff;border:0;border-radius:10px 0 0 10px;padding:14px 9px;writing-mode:vertical-rl;font-weight:600;font-size:15px;cursor:pointer}
  .panel{position:fixed;inset:0 0 0 auto;width:min(420px,100vw);z-index:2147483001;background:#fff;box-shadow:0 0 28px #0003;display:flex;flex-direction:column}
  [hidden]{display:none!important}
  header{display:flex;align-items:center;gap:10px;padding:14px 18px;background:#175c43;color:#fff}
  header h2{font-size:18px;font-weight:700;flex:1} header span{font-weight:400;opacity:.85}
  main{flex:1;overflow:auto;padding:18px} footer{padding:14px 18px;border-top:1px solid #dbe3de;background:#f5f8f6}
  button{font:inherit;cursor:pointer;color:inherit} button:disabled{opacity:.5;cursor:default}
  :focus-visible{outline:3px solid #e8a33d;outline-offset:2px}
  .x{background:none;border:0;font-size:24px;line-height:1;width:36px;height:36px}
  .go{width:100%;padding:13px;border:0;border-radius:8px;background:#175c43;color:#fff;font-weight:700;font-size:16px}
  .link{background:none;border:0;padding:6px 0;color:#175c43;text-decoration:underline;font-size:14px}
  label.big{display:block;font-weight:600;margin-bottom:8px}
  textarea{width:100%;height:230px;padding:12px;border:1px solid #a9b8af;border-radius:8px;font:inherit;font-size:16px;line-height:1.7;resize:vertical;direction:rtl;color:inherit;background:#fff}
  .hint{color:#56655c;font-size:14px;margin:8px 0 16px} .opt{display:flex;gap:9px;align-items:center;cursor:pointer}
  input[type=checkbox]{width:19px;height:19px;accent-color:#175c43;flex:none}
  ul{list-style:none;padding:0} .row{padding:13px 0;border-bottom:1px solid #e3e9e5} .row.off .body,.row.off img{opacity:.5}
  .asked{font-size:13px;color:#56655c;margin-bottom:5px} .line{display:flex;gap:10px;align-items:flex-start}
  img{width:52px;height:52px;object-fit:contain;flex:none} .body{flex:1;min-width:0} .name{font-weight:600}
  .meta{font-size:13px;color:#56655c} .warn{font-size:13px;color:#8a4b00} .bad{color:#a3201a;font-size:14px} .ok{color:#175c43;font-weight:600;font-size:14px}
  .ctl{display:flex;align-items:center;gap:14px;margin-top:6px;padding-right:29px} .step{display:flex;align-items:center;border:1px solid #a9b8af;border-radius:7px}
  .step button{border:0;background:none;width:32px;height:32px;font-size:18px} .step b{min-width:58px;text-align:center;font-size:14px;font-weight:600}
  .alts{margin:8px 29px 0 0;border:1px solid #cfd9d3;border-radius:8px;max-height:270px;overflow:auto}
  .alts button{display:flex;gap:9px;align-items:center;width:100%;text-align:right;background:none;border:0;border-bottom:1px solid #e3e9e5;padding:8px 10px}
  .alts button:hover,.alts button[aria-pressed=true]{background:#e8f1ec} .alts img{width:38px;height:38px} .alts .p{font-weight:600;white-space:nowrap}
  .sum{display:flex;justify-content:space-between;font-weight:700;font-size:17px} .small{font-size:13px;color:#56655c;margin:2px 0 10px}`;
  const title = h('h2', {}, 'סל אוטומטי ', h('span', {}, chain.name));
  const main = h('main'), footer = h('footer');
  const panel = h('section', { className: 'panel', hidden: true, 'aria-label': 'סל אוטומטי' },
    h('header', {}, title, h('button', { className: 'x', 'aria-label': 'סגירה', onclick: () => toggle(false) }, '×')), main, footer);
  const tab = h('button', { className: 'tab', onclick: () => toggle(true) }, 'סל אוטומטי');
  root.append(h('style', {}, CSS), tab, panel);
  document.documentElement.append(host);
  // קיצורי המקלדת של האתר לא צריכים לתפוס הקלדה בפאנל
  for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => { if (e.key !== 'Escape') e.stopPropagation(); else toggle(false); });
  function toggle(on = panel.hidden) { panel.hidden = !on; tab.hidden = on; }
  const view = (m, f) => { main.replaceChildren(...m); footer.replaceChildren(...f); main.scrollTop = 0; };

  let rows = [];

  async function compose() {
    const ta = h('textarea', { id: 'l', value: (await store.get('list')) ?? '', placeholder: 'פתיתים\n2 חלב 3%\nירקות (מלפפון, עגבנייה, פלפל)' });
    const cheap = h('input', { type: 'checkbox', checked: !!(await store.get('cheap')) });
    const msg = h('p', { className: 'bad', role: 'alert' });
    const go = h('button', { className: 'go', onclick: run }, 'מצא מוצרים');
    async function run() {
      const items = parse(ta.value);
      if (!items.length) { msg.textContent = 'כתבו לפחות מוצר אחד.'; ta.focus(); return; }
      await store.set('list', ta.value); await store.set('cheap', cheap.checked);
      go.disabled = true;
      let done = 0; const tick = () => { go.textContent = `מחפש… ${done}/${items.length}`; }; tick();
      const mem = (await store.get(MEM)) ?? {}, out = Array(items.length), queue = items.entries();
      await Promise.all([1, 2, 3].map(async () => {
        for (const [i, item] of queue) {
          try {
            const options = rank(item, await chain.search(item.query), { cheap: cheap.checked, remembered: mem[key(item.query)] });
            const pick = options[0] ?? null;
            out[i] = { item, options, pick, on: !!pick?.sure || pick?.code === mem[key(item.query)] && !!pick, ...(pick ? quantity(item, pick) : {}) };
          } catch (e) { out[i] = { item, options: [], pick: null, on: false, error: e.message }; }
          done++; tick();
        }
      }));
      rows = merge(out); review();
    }
    view([h('label', { className: 'big', htmlFor: 'l' }, 'מה קונים?'), ta,
      h('p', { className: 'hint' }, 'שורה לכל מוצר, או מופרד בפסיקים. אפשר לכתוב כמות: "2 חלב", "חצי קילו עגבניות".'),
      h('label', { className: 'opt' }, cheap, 'להעדיף את הזול ביותר לפי מחיר ליחידת מידה')], [msg, go]);
  }

  // אותו מוצר פעמיים ברשימה: מאחדים, כי האתר דורס כמות קודמת.
  function merge(list) {
    const out = [];
    for (const r of list) {
      const same = r.pick && r.on && out.find((o) => o.on && o.pick?.code === r.pick.code && o.method === r.method);
      if (same) { same.qty = +(same.qty + r.qty).toFixed(2); same.item = { ...same.item, query: `${same.item.query} + ${r.item.query}` }; same.joined = true; } else out.push(r);
    }
    return out;
  }

  const kg = (r) => r.method === 'BY_WEIGHT';
  const known = (r) => r.pick.price != null && (r.pick.method === 'BY_UNIT' || kg(r));
  const priceText = (p) => p.price == null ? '' : money(p.price) + (p.method === 'BY_UNIT' ? '' : ' לק"ג');

  function review() {
    const list = h('ul'), foot = h('div');
    const total = () => {
      const on = rows.filter((r) => r.on), sum = on.filter(known).reduce((a, r) => a + r.pick.price * r.qty, 0), rest = on.filter((r) => !known(r)).length;
      foot.replaceChildren(
        h('div', { className: 'sum' }, h('span', {}, 'סכום משוער'), h('span', {}, money(sum))),
        h('p', { className: 'small' }, (rest ? `לא כולל ${rest} מוצרים שמחירם נקבע בשקילה. ` : '') + 'לפני מבצעים ומשלוח.'),
        h('button', { className: 'go', disabled: !on.length, onclick: fill }, `הוסף ${on.length} מוצרים לסל`));
    };
    rows.forEach((r) => {
      const li = h('li'); let open = false;
      const draw = () => {
        const p = r.pick; li.className = 'row' + (r.on ? '' : ' off');
        if (!p) { li.replaceChildren(h('div', { className: 'name' }, r.item.query), h('div', { className: 'bad' }, r.error ?? 'לא נמצא באתר. נסו ניסוח אחר.')); return; }
        const inc = kg(r) ? .5 : 1, set = (q) => { if (q > 0) { r.qty = +q.toFixed(2); draw(); total(); } };
        li.replaceChildren(...[
          h('div', { className: 'asked' }, `ביקשת: ${r.item.query}`),
          h('div', { className: 'line' },
            h('input', { type: 'checkbox', checked: r.on, 'aria-label': `להוסיף ${p.name}`, onchange: (e) => { r.on = e.target.checked; draw(); total(); } }),
            p.image && h('img', { src: p.image, alt: '' }),
            h('div', { className: 'body' }, h('div', { className: 'name' }, p.name),
              h('div', { className: 'meta' }, [p.brand, p.method === 'BY_WEIGHT' ? '' : p.unit, priceText(p)].filter(Boolean).join(' · ')),
              !p.inStock && h('div', { className: 'warn' }, 'חסר במלאי'),
              !p.sure && p.inStock && !r.chosen && h('div', { className: 'warn' }, 'לא בטוח שזה המוצר. סמנו אם כן, או החליפו.'),
              r.note && h('div', { className: 'meta' }, r.note),
              p.inCart != null && h('div', { className: 'warn' }, `כבר בסל (${p.inCart}). הכמות תוחלף בזו שכאן.`))),
          h('div', { className: 'ctl' },
            h('div', { className: 'step' }, h('button', { 'aria-label': 'פחות', onclick: () => set(r.qty - inc) }, '−'), h('b', {}, `${r.qty} ${kg(r) ? 'ק"ג' : "יח'"}`), h('button', { 'aria-label': 'יותר', onclick: () => set(r.qty + inc) }, '+')),
            p.method === 'BY_WEIGHT' && h('button', { className: 'link', onclick: () => { r.method = kg(r) ? 'BY_UNIT' : 'BY_WEIGHT'; r.qty = kg(r) ? 1 : 3; draw(); total(); } }, kg(r) ? 'לפי יחידות' : 'לפי משקל'),
            r.options.length > 1 && h('button', { className: 'link', 'aria-expanded': String(open), onclick: () => { open = !open; draw(); } }, open ? 'סגור' : 'החלף')),
          open && h('div', { className: 'alts' }, r.options.map((o) => h('button', { 'aria-pressed': String(o === p), onclick: () => { Object.assign(r, { note: null, pick: o, on: true, chosen: true }, r.joined ? { qty: 1, method: o.method } : quantity(r.item, o)); open = false; draw(); total(); } },
            o.image && h('img', { src: o.image, alt: '', loading: 'lazy' }), h('div', { className: 'body' }, h('div', {}, o.name), h('div', { className: 'meta' }, [o.brand, o.unit].filter(Boolean).join(' · '))), h('span', { className: 'p' }, priceText(o)))))
        ].filter(Boolean));
      };
      draw(); list.append(li);
    });
    total();
    view([h('button', { className: 'link', onclick: compose }, 'חזרה לעריכת הרשימה'), list], [foot]);
  }

  async function fill() {
    const todo = rows.filter((r) => r.on && r.pick), mem = (await store.get(MEM)) ?? {}, list = h('ul'), foot = h('div', { role: 'status' });
    view([list], [foot]); let ok = 0;
    for (const [i, r] of todo.entries()) {
      foot.textContent = `מוסיף ${i + 1} מתוך ${todo.length}…`;
      const st = h('span', { className: 'meta' }, 'מוסיף…');
      list.append(h('li', { className: 'row' }, h('div', { className: 'name' }, r.pick.name), h('div', { className: 'meta' }, `${r.qty} ${kg(r) ? 'ק"ג' : "יח'"}`), st));
      try {
        await chain.add(r.pick.code, r.method, r.qty);
        ok++; st.className = 'ok'; st.textContent = 'בסל';
        if (!r.joined) mem[key(r.item.query)] = r.pick.code;
      } catch (e) { st.className = 'bad'; st.textContent = e.message; }
    }
    await store.set(MEM, mem);
    foot.replaceChildren(h('p', { className: 'sum' }, `${ok} מתוך ${todo.length} מוצרים נכנסו לסל`),
      h('p', { className: 'small' }, 'את ההזמנה והתשלום משלימים באתר. בפעם הבאה אציע קודם את המוצרים שבחרתם.'),
      h('button', { className: 'go', onclick: () => location.reload() }, 'הצג את הסל'),
      h('button', { className: 'link', onclick: compose }, 'רשימה חדשה'));
  }

  globalThis.chrome?.runtime?.onMessage?.addListener((m) => { if (m === 'sal:toggle') toggle(); });
  compose();
  if (location.hash === '#sal') toggle(true);
})();
