(() => {
  const Sal = globalThis.Sal;
  if (document.getElementById('sal-auto')) return;
  const app = !!Sal.app;   // דף אפליקציה מלא, לעומת פאנל בתוך אתר הרשת
  const { parse, asText } = Sal.parser, { rank, quantity, step, portions, packPrice, packSize, key } = Sal.matcher;
  const { decide, certain, isLoose, asks, reasons, approve, pending } = Sal.review;
  const { targets, has, takes, mine, closed } = Sal.align, { verdict } = Sal.barcode;
  const { ask, alias, recall, remember } = Sal.clarify, G = Sal.ledger, { uneven, split, variants } = Sal.basket;

  const store = globalThis.chrome?.storage?.local
    ? { get: async (k) => (await chrome.storage.local.get(k))[k], set: (k, v) => chrome.storage.local.set({ [k]: v }), del: (k) => chrome.storage.local.remove(k) }
    : { get: async (k) => { try { return JSON.parse(localStorage.getItem('sal:' + k) ?? 'null') ?? undefined; } catch { return undefined; } }, set: async (k, v) => { try { localStorage.setItem('sal:' + k, JSON.stringify(v)); } catch (e) { if (k !== 'log') Sal.log.fault('storage', { kind: 'full', name: e?.name }); /* ממשיכים בלי לזכור */ } }, del: async (k) => { try { localStorage.removeItem('sal:' + k); } catch { /* אין אחסון */ } } };

  const { h, money, bill, draw, icon, picture, thumb, heading, PLUS, TICK, MIC, GEAR } = Sal.ui;

  const host = h('div', { id: 'sal-auto' });
  const root = host.attachShadow({ mode: 'open' });
  const stage = h('div', { className: 'stage' });
  const panel = h('section', { className: app ? 'panel app' : 'panel', hidden: !app, role: app ? 'main' : 'dialog', 'aria-label': 'Saver', 'data-size': '0' }, stage);
  const tab = h('button', { className: 'tab', hidden: app, onclick: () => toggle(true) }, 'Saver');
  root.append(h('style', {}, Sal.css), tab, panel);
  document.documentElement.append(host);
  // ב-Karantina הספרות 8 ו-0 כמעט זהות, ולכן ספרות תמיד ב-Assistant.
  // בתוסף הגופנים נטענים מקובצי התוסף. באפליקציה הם כבר מוטמעים בדף.
  if (globalThis.chrome?.runtime?.getURL) for (const [family, f, weight] of [['Karantina', 'karantina', '700'], ['Assistant', 'assistant', '400 800']]) for (const [part, unicodeRange] of [['he', 'U+0590-05FF,U+200C-2010,U+20AA'], ['la', f === 'karantina' ? 'U+0000-002D,U+003A-00FF' : 'U+0000-00FF,U+2212']])
    fetch(chrome.runtime.getURL(`brand/fonts/${f}-${part}.woff2`)).then((r) => r.arrayBuffer()).then((b) => new FontFace(family, b, { weight, unicodeRange }).load()).then((face) => document.fonts.add(face)).catch((e) => Sal.log.fault('screen', { error: e, quiet: true }));

  // קיצורי המקלדת של האתר לא צריכים לתפוס הקלדה בפאנל. Escape סוגר חלון פתוח, ואחריו את הפאנל.
  for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => { if (e.key !== 'Escape') e.stopPropagation(); else if (t === 'keydown' && !panel.hidden && !closeSheet?.()) toggle(false); });
  function toggle(on = panel.hidden) {
    if (app) return;
    panel.hidden = !on; tab.hidden = on;
    if (on) stage.querySelector('h1')?.focus({ preventScroll: true }); else { closeSheet?.(); tab.focus({ preventScroll: true }); }
  }
  const SIZES = ['רגיל', 'גדול', 'גדול מאוד'], sizeBtn = h('button', { className: 'round a', onclick: () => { const i = (+panel.dataset.size + 1) % 3; resize(i); store.set('size', i); } }, 'א');
  function resize(i) { panel.dataset.size = i; sizeBtn.setAttribute('aria-label', `גודל הכתב: ${SIZES[i]}. לחיצה מחליפה`); }
  resize(0); store.get('size').then((i) => { if (SIZES[i]) resize(i); });

  let screen = '';
  const view = (name, el) => {
    ui?.live?.stop?.(); closeSheet?.(); if (screen !== name) Sal.log.step('view', { kind: name }); screen = name; stage.replaceChildren(el);
    if (!panel.hidden && [document.body, null].includes(document.activeElement)) el.querySelector('h1')?.focus({ preventScroll: true });   // הכפתור שנלחץ נעלם עם המסך הקודם
  };

  // חלון שעולה מלמטה. build מקבל את close ומחזיר את התוכן.
  let closeSheet = null;
  function sheet(name, className, build, onclose) {
    closeSheet?.();
    ui?.live?.stop?.();
    const back = Sal.back, from = root.activeElement;
    const close = () => { veil.remove(); stage.inert = false; Sal.back = back; closeSheet = null; if (from?.isConnected) from.focus({ preventScroll: true }); return true; };
    const leave = () => { close(); onclose?.(); return true; };
    const veil = h('div', { className: 'veil' });
    veil.append(h('button', { 'aria-label': 'סגירה', onclick: leave }), h('section', { className: 'sheet ' + className, role: 'dialog', 'aria-modal': 'true', 'aria-label': name }, ...build(close)));
    stage.inert = true; Sal.back = closeSheet = leave; panel.append(veil); veil.querySelector('h2')?.focus();
    return close;
  }

  // ---- הרשימה: פריט אחד, ולכל רשת שורה משלו ----
  // entry: { n, item, rows: { [רשת]: row }, saved, open }.  row: { search, options, pick, sure, qty, method, chosen, learned, ... }
  let items = [], ids = [], cur = null, cheapest = false, often = {}, last = null, seq = 0, name = '';
  let prefs = {}, policies = {}, reviewDraw = null;   // הגדרות, מדיניות תחליף לפי פריט, ומסך הכרטיסיות אם הוא פתוח
  const mem = {}, chain = (id) => Sal.chains[id], ready = () => Sal.registry.filter((c) => c.ready).map((c) => c.id), shopInfo = (id) => Sal.registry.find((c) => c.id === id) ?? {};
  const regular = () => ready().filter((id) => !shopInfo(id).trial);   // רשת בניסיון פועלת רק אחרי שהדליקו אותה בהגדרות
  const memory = async (id) => (mem[id] ??= (await store.get('picks:' + id)) ?? {});
  // מה הכנסנו לסל של כל רשת (core/ledger.js). נשמר מיד, כי האפליקציה יכולה להיסגר באמצע מילוי.
  const books = {}, book = async (id) => (books[id] ??= G.prune((await store.get('cart:' + id)) ?? {})), noted = (id) => store.set('cart:' + id, books[id]), warm = (list) => Promise.all(list.flatMap((id) => [memory(id), book(id)]));
  // תחליף חד-פעמי לא מוחק את המוצר הרגיל: כשהרגיל יחזור למלאי, הוא ייבחר שוב.
  const learn = (id, query, r) => { if (prefs.remember === false) return; if (r.usual && !r.usual.gone && r.pick.code !== r.usual.code) return; remember(mem[id], query, r.pick.code, r.search, { ...r.pick, kept: !!r.kept }, !!(r.chosen || r.own)); return store.set('picks:' + id, mem[id]); };
  const policyOf = (query) => policies[key(query)] ?? prefs.policy ?? null;
  function setPolicy(query, policy) { if (policy || prefs.policy) policies[key(query)] = policy ?? 'ask'; else delete policies[key(query)]; store.set('policy', policies); paint(); }
  const rowsOf = (id) => items.map((e) => e.rows[id]).filter(Boolean);

  const R = Sal.request, fine = (list) => list.some((o) => o.sure);
  const order = (item, query, products, known) => rank({ ...item, query }, products, { cheap: cheapest, remembered: known?.code, own: known?.own ? known.code : null, prefs, intent: item.query });
  // got: מה הרשת החזירה בכל חיפוש, לפני הדירוג. לדיווח בלבד, ולא נשמר
  const seek = async (id, query, got) => { const list = await chain(id).search(query); if (got && got.length < 5) got.push({ q: query, n: list.length, first: list.slice(0, 6) }); return list; };
  const find = async (id, item, query, known, got) => order(item, query, await seek(id, query, got), known);
  async function lookup(id, item, saved) {
    let known = saved?.chosen ? { query: saved.search, code: saved.code, barcode: saved.barcode ?? null, own: true, kept: saved.kept, name: saved.name } : prefs.remember === false ? null : recall(await memory(id), item.query), doubt = null, t0 = Date.now(); const got = [];
    try {
      const name = Sal.matcher.ordinary(item.query);   // "קמח רגיל" מחפשים כ"קמח"
      if (R.trust(item.query, known) === 'no') known = null;
      let search = known?.query ?? alias(name) ?? name, found = await seek(id, search, got); R.saw(item.query, found);
      // בחירה שמורה עוברת את אותו כלל כמו תוצאה חדשה, עכשיו כשהרשת אמרה באיזה מדף היא
      const trust = R.trust(item.query, known, found), here = saved?.chosen && trust === 'no' ? 'ask' : trust; if (here !== 'yes') { if (here === 'ask') doubt = found.find((o) => o.code === known.code) ?? known; known = null; }
      let options = order(item, search, found, known);
      if (!options.length && search !== item.query) { search = item.query; options = await find(id, item, search, known, got); }
      if (known?.code && known.barcode && !options.some((o) => o.code === known.code)) {   // מוצר שנמצא לפי ברקוד לא תמיד מופיע בחיפוש לפי שם
        const p = await byCode(id, known.barcode); if (p?.code === known.code) options = order(item, search, [...options, p], known);
      }
      if (!fine(options) && !(known && options.some((o) => o.code === known.code))) {   // האתר מצא רק את המילה כמו שנכתבה: מנסים יחיד במקום רבים, ולהפך
        for (const q of R.forms(search)) { const more = await find(id, item, q, known, got); if (fine(more) || (!options.length && more.length)) { search = q; options = more; } if (fine(more)) break; }
        const base = !fine(options) && R.plainly(item.query);   // "בננות אורגניות" ואין: מציעים בננה, ושואלים
        if (base) { const more = order(item, item.query, await seek(id, base, got), known).filter((o) => o.produce || o.method === 'BY_WEIGHT'), codes = new Set(more.map((o) => o.code)); if (more.length) { search = base; options = [...more, ...options.filter((o) => !codes.has(o.code))]; } }
      }
      // לא נמצא, או שנמצאו רק מוצרים אחרים שמתחילים באותה מילה: מחפשים שוב בשם מתאים או פשוט יותר
      let tried = [search];
      if (!known) ({ search, options, tried } = await Sal.matcher.widen({ item: search === name ? { ...item, query: name } : item, search, options, ask: (q) => seek(id, q, got), opts: { cheap: cheapest, prefs, intent: item.query } }));
      if (!options.length) Sal.log.fault('search', { kind: 'notfound', store: id, item: { q: search } });
      // הרגיל אזל או נעלם: המדיניות של הפריט קובעת אם לקחת תחליף, לדלג או לשאול. בכל מקרה השורה מסומנת.
      const d = decide(options, { known, policy: policyOf(item.query) });
      if (doubt?.name && options.length) { const o = options.find((x) => x.code === doubt.code) ?? (doubt.inStock ? { ...doubt, sure: false, fit: false, score: 0, liked: 0, special: 0 } : null); if (o && o !== options[0]) options = [options[0], o, ...options.filter((x) => x !== o && x !== options[0])]; } else doubt = null;
      return { item, search, options, tried, got, ...d, doubt: doubt?.name ?? null, own: !!known?.own && d.learned, paid: known?.price ?? null, ...(d.pick ? quantity(item, d.pick) : {}) };
    } catch (e) { return { item, search: item.query, options: [], pick: null, error: e.message, fault: Sal.log.fault('search', { store: id, item: item.query, error: e, ms: Date.now() - t0 }) }; }
  }
  // עד שלושה חיפושים במקביל בכל רשת
  const lanes = {};
  function lane(id, job) {
    const l = (lanes[id] ??= { busy: 0, wait: [] });
    return new Promise((done) => {
      const run = async () => { l.busy++; try { done(await job()); } finally { l.busy--; l.wait.shift()?.(); } };
      if (l.busy < 3) run(); else l.wait.push(run);
    });
  }
  const search = async (e, list = ids) => { await Promise.all(list.map((id) => searchIn(e, id))); await even(e); };
  // קודם אותו ברקוד, ואחר כך אותה חברה ואותו גודל, ואז אותו גודל
  const even = async (e, told) => { await shelf(e); await align(e, told); await fit(e); };
  // רשת אחת הראתה שזה פרי או ירק מהמדף, ורשת אחרת כבר בחרה משהו אחר באותו שם: מחפשים בה שוב, הפעם עם הכלל. פעם אחת לפריט.
  async function shelf(e) {
    const q = e.item.query; if (e.shelved === q || R.fresh(q) !== 'shelf' || ids.some((id) => !e.rows[id] || e.rows[id].busy)) return; e.shelved = q;
    await Promise.all(ids.filter((id) => { const r = e.rows[id]; return r.pick && certain(r) && !r.chosen && !r.own && !r.touched && !r.sent && !r.skip && R.suits(q, r.pick) !== true; }).map((id) => searchIn(e, id)));
  }
  async function searchIn(e, id) {
    const { item } = e, saved = e.saved?.[id];
    const r = await lane(id, () => lookup(id, item, saved));
    if (e.item !== item || !items.includes(e) || !ids.includes(id)) return;   // נערך או נמחק בינתיים
    if (e.refinement && !saved?.chosen && r.search !== e.refinement) {
      e.rows[id] = r;
      await refine(e, e.refinement, [id]);
      return;
    }
    const s = e.saved?.[id]; if (s && s.code === r.pick?.code) Object.assign(r, { method: s.method, qty: s.qty, touched: s.touched ?? true, sent: s.sent, sentAt: s.sentAt });
    // A retry may finish after the shopper has changed the weight in another store.
    const peer = ids.map(other=>e.rows[other]).find(a=>a?.touched && a.method==='BY_WEIGHT' && a.on);
    if (peer && r.method==='BY_WEIGHT' && r.pick && !r.touched) {
      const increment=step(r.pick,r.method);
      r.qty=+(Math.ceil(peer.qty/increment-1e-6)*increment).toFixed(3);
      r.touched=true;
    }
    r.checkedAt = Date.now(); e.rows[id] = r;
    settle();
  }

  // ---- אותו מוצר בכל הרשתות, לפי ברקוד (core/align.js) ----
  // מחפש ברשת אחת לפי ברקוד. null כשאין, כשהרשת לא עונה בזמן, או כשהיא לא יודעת לחפש כך.
  const codes = new Map();
  function byCode(id, barcode) {
    const k = `${id}|${barcode}`; if (codes.has(k)) return codes.get(k); if (!chain(id).byBarcode) return Promise.resolve(null);
    const found = lane(id, () => Promise.race([chain(id).byBarcode(barcode).then((l) => l[0] ?? null), new Promise((_, no) => setTimeout(() => no(Sal.site.fail('אין תשובה מהאתר', { kind: 'timeout' })), 9000))]).catch((x) => { codes.delete(k); Sal.log.fault('search', { store: id, error: x, byBarcode: true, quiet: true }); return null; }));
    codes.set(k, found); return found;
  }
  // המוצר עם הברקוד הזה ברשת: מתוך מה שכבר נמצא, ואחרת בחיפוש לפי ברקוד
  // any: המשתמש בחר את המוצר הזה בעצמו ברשת אחרת, ולכן הוא מתאים גם אם הכלל היה פוסל אותו
  async function locate(e, id, barcode, any = false) {
    const r = e.rows[id], here = has(r, barcode); if (here) return any || R.suits(e.item.query, here) === true ? here : null;
    const p = await byCode(id, barcode); if (!p) return null;
    const known = r.options.find((o) => o.code === p.code); if (known) { known.barcode = barcode; return known; }
    return rank({ ...e.item, query: r.search }, [p], { prefs, intent: e.item.query, any })[0] ?? null;
  }
  // שורה שאיש לא בחר בה עוברת למוצר שיש גם ברשתות האחרות. בחירה של המשתמש, מוצר זכור ו"הכי זול" נשארים כמו שהם.
  async function align(e, told = false) {
    const rows = () => ids.map((id) => e.rows[id]), { item } = e;
    if (ids.length < 2 || e.aligning || rows().some((r) => !r || r.busy)) return; if (e.packPlan) return completePack(e); if (cheapest) return;
    const want = targets(rows()).slice(0, 2), held = rows().some((r) => !closed(r) && mine(r)); if (!want.length) return;
    let best = null; e.aligning = true;
    try {
      for (const barcode of want) {
        const any = rows().some((r) => r && (r.chosen || r.own) && r.pick?.barcode === barcode);
        const found = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, closed(e.rows[id]) ? null : mine(e.rows[id]) ? (e.rows[id].pick.barcode === barcode ? e.rows[id].pick : null) : await locate(e, id, barcode, any)])));
        if (e.item !== item || !items.includes(e)) return;
        const fit = ids.filter((id) => found[id] && (mine(e.rows[id]) || takes(e.rows[id], found[id], held)));
        if (!best || fit.length > best.fit.length) best = { barcode, found, fit, any }; if (fit.length === ids.length) break;
      }
      if (cheapest || best.fit.length < 2) return;
      const moved = [];
      for (const id of best.fit) {
        const r = e.rows[id], p = best.found[id]; if (!r || r.busy || mine(r) || !takes(r, p, held)) continue;   // בינתיים בחרו כאן משהו
        r.matched = true; r.doubt = null; r.own = best.any; if (r.pick?.code === p.code) { r.pick.barcode ??= best.barcode; continue; }
        if (!r.options.includes(p)) r.options = [p, ...r.options]; delete p.cheaper;
        Object.assign(r, { pick: p, note: null, error: null }, quantity(r.item, p)); moved.push(chain(id).name);
        const s = e.saved?.[id]; if (s?.code === p.code) Object.assign(r, { method: s.method, qty: s.qty, touched: s.touched ?? true });
      }
      if (told && moved.length) say(`אותו מוצר נבחר גם ב${moved.join(' וב')}`);
    } finally { e.aligning = false; settle(); }
  }
  // חלב וקפה: האריזה נבחרת פעם אחת לכל הרשתות (resolvePack). ברשת שהחיפוש בשם לא החזיר בה את האריזה הזו, מחפשים אותה לפי ברקוד.
  async function completePack(e) {
    const plan = e.packPlan, one = plan.target && Object.values(plan.target.products)[0], { item } = e; if (!one?.barcode) return;
    const lacks = ids.filter((id) => { const r = e.rows[id]; return !plan.target.products[id] && !r.error && !r.sent && !r.skip; }); if (!lacks.length) return;
    e.aligning = true; paint();
    try {
      for (const [id, p] of await Promise.all(lacks.map(async (id) => [id, await locate(e, id, one.barcode)]))) {
        if (e.item !== item || !items.includes(e)) return; const r = e.rows[id];
        if (p?.inStock && Sal.barcode.same(one, p)) { p.sure = true; if (!r.options.includes(p)) r.options = [...r.options, p]; }
      }
    } finally { e.aligning = false; settle(); }
  }
  // ---- אותו גודל בכל הרשתות, כשאין ברקוד משותף לכולן (core/like.js) ----
  const L = Sal.like, wantOf = (e) => (e.item.size && !e.item.units ? e.item.size : null);
  async function fit(e) {
    const rows = () => ids.map((id) => e.rows[id]), { item } = e, busy = () => rows().some((r) => !r || r.busy), gone = () => e.item !== item || !items.includes(e) || cheapest || e.packPlan;
    if (ids.length < 2 || e.aligning || busy() || gone() || R.fresh(item.query)) return; if (ids.every((id) => e.rows[id].pick) && levelOf(e).level === 'same' && !wantOf(e)) return;
    e.aligning = true;
    try {
      const want = wantOf(e), tried = (e.tried ??= new Set());
      const more = async (id, add) => {   // חיפוש אחד נוסף ברשת הזו. מה שחדש בו מצטרף לתוצאות
        const r = e.rows[id], q = `${r.search ?? item.query} ${add}`, k = `${id}|${q}`; if (closed(r) || mine(r) || !r.pick || tried.has(k)) return; tried.add(k);
        const found = await lane(id, () => chain(id).search(q)).catch((x) => { Sal.log.fault('search', { store: id, item: q, error: x, quiet: true }); return []; }); if (e.rows[id] !== r) return;
        const have = new Set(r.options.map((o) => o.code)), fresh = rank({ ...item, query: r.search }, found, { prefs, intent: item.query }).filter((o) => !have.has(o.code)); r.options = [...r.options, ...fresh];
      };
      if (want) await Promise.all(L.without(rows(), want).map((i) => more(ids[i], Sal.parser.amountText({ size: want }))));   // גודל שכתבו קודם לכול
      if (gone() || busy()) return; let p = L.plan(rows(), want);
      for (let turn = 0; turn < 2 && (!p || !p.full || (!turn && p.other.length)); turn++) {   // ברשת שחסר בה אותו דבר מחפשים עוד פעם או פעמיים: עם שם החברה, ואז עם הגודל
        const a = p?.anchor ?? e.rows[cur]?.pick; if (!a?.inStock) break;
        const add = turn ? L.label(a) : L.brandText(a, item.query), lacks = p ? [...p.lacks, ...(turn ? [] : p.other)].map((i) => ids[i]) : ids.filter((id) => id !== cur); if (!add) continue;
        await Promise.all(lacks.map((id) => more(id, add)));
        if (gone() || busy()) return; p = L.plan(rows(), want) ?? p;
      }
      if (!p) return;
      ids.forEach((id, i) => {
        const r = e.rows[id], x = p.row[i]; if (!x || mine(r)) return;
        const moved = r.pick !== x.pick; if (moved) delete x.pick.cheaper;
        if (moved) Object.assign(r, { pick: x.pick, note: null, error: null }, quantity(r.item, x.pick));
        if (moved) r.fitted = true; r.times = 1; if (p.full && x.times > 1 && !item.size && !item.units && !r.touched && r.method === 'BY_UNIT') { r.times = x.times; r.qty = quantity(r.item, x.pick).qty * x.times; }   // 2 של 500 גרם מול קילו
        const s = e.saved?.[id]; if (moved && s?.code === x.pick.code) Object.assign(r, { method: s.method, qty: s.qty, touched: s.touched ?? true });
      });
    } finally { e.aligning = false; e.sized = true; settle(); }
  }
  // כמה השורה הזו ברת השוואה עכשיו. מי שבחר חברה מסוימת ברשת אחת לא מושווה לחברה אחרת שנבחרה לבד ברשת השנייה.
  function levelOf(e) {
    const rows = ids.map((id) => e.rows[id]), l = L.level(rows, e.item.query), own = rows.filter((r) => r && mine(r)).length;
    return l.level === 'size' && own && own < rows.length && !(l.weighed && R.fresh(e.item.query)) ? { ...l, level: 'brandless' } : l;   // לפרי ולירק במשקל אין חברה
  }
  // כמה עולה השורה בכל רשת, לפי סדר הרשתות. הכלל: core/basket.js, amount
  const costsOf = (e) => { const rows = ids.map((id) => e.rows[id]), base = L.weights(rows, e.item.query)?.base ?? null; return rows.map((r) => Sal.basket.amount(r, base)); };
  const near = (v, about) => (about ? 'כ-' : '') + money(v), byStore = (e) => ids.filter((id) => { const r = e.rows[id]; return r?.on && about(r); });
  // איפה קילו (או 100 גרם, או ליטר) זול יותר
  const cheapAt = (list) => { const all = list.map((v) => v.value), low = Math.min(...all), at = ids.filter((_, i) => all[i] === low); return at.length < ids.length ? `. זול יותר ב${at.map((id) => chain(id).name).join(' וב')}` : '. אותו מחיר'; };
  const levelAt = (rows) => { const e = items.find((x) => ids.some((id) => x.rows[id] && rows.includes(x.rows[id]))); return !!e && L.fair(levelOf(e)); };
  const perName = (base) => (base === '100 גרם' ? 'ל-100 גרם' : base === '10 מטר' ? 'ל-10 מטר' : 'ל' + base);
  const perText = (e) => { const list = L.unitPrices(ids.map((id) => e.rows[id])); return list?.every(Boolean) ? list.map((v, i) => `${chain(ids[i]).name} ${money(v.value)}`).join(' · ') + ' ' + perName(list[0].base) + cheapAt(list) : ''; };
  // מוצר שנשקל: המחיר לקילו הוא מה שמשווים
  const kiloText = (e) => { const rows = ids.map((id) => e.rows[id]); return rows.every((r) => r?.pick?.price != null && r.pick.method !== 'BY_UNIT') ? 'לק"ג: ' + rows.map((r, i) => `${chain(ids[i]).name} ${money(r.pick.price)}`).join(' · ') + cheapAt(rows.map((r) => ({ value: r.pick.price }))) : perText(e); };
  // מה שכתוב על השורה כשזה לא אותו מוצר בדיוק
  function likeText(e) {
    if (ids.length < 2 || e.aligning || !ids.every((id) => e.rows[id]?.on)) return null; const { level: l, unknown, why, scaled, weighed, grams, blind } = levelOf(e), rows = ids.map((id) => e.rows[id]);
    const packs = scaled || l === 'packs' ? rows.map((r) => (kg(r) ? weight(r.qty) : L.label(r.pick) && (r.qty > 1 ? `${r.qty} × ` : '') + L.label(r.pick))) : [], apart = packs.length && packs.every(Boolean) ? packs.map((t, i) => `${chain(ids[i]).name} ${t}`).join(' · ') : '';
    if (l === 'same') return null;
    const loose = byStore(e), pack = `${loose.every((id) => e.rows[id].pick.method === 'BY_PACKAGE') ? 'חבילה שנשקלת' : 'מוצר שנשקל'} ב${loose.map((id) => chain(id).name).join(' וב')}, המחיר הסופי לפי המשקל`;
    if (loose.length && L.fair({ level: l })) return { ok: true, text: `${pack}. משווים לפי ${weight(grams / 1000)} בכל רשת`, per: kiloText(e) };
    if (loose.length && l !== 'other' && l !== 'brandless') return { text: `${pack}. ${l === 'packs' ? 'המשקל שונה בין הרשתות' : 'המשקל לא ידוע'}, ולכן לא משווים סכום`, per: kiloText(e) };
    if (l === 'brand' || l === 'size') return { ok: true, text: (l === 'brand' ? 'אותה חברה ואותו גודל' : 'אותו גודל, חברה אחרת') + (scaled && apart ? ` (${apart})` : '') };
    if (l === 'packs') return { text: why === 'qty' ? 'כמות שונה בין הרשתות' : unknown ? 'הגודל לא ידוע בכל הרשתות' : 'אריזות שונות' + (apart ? `: ${apart}` : ''), per: perText(e) };
    if (l === 'other') return { text: 'מוצרים שונים, ולכן לא משווים מחיר', per: '' };
    if (l === 'brandless') return { text: 'אותו גודל, אבל לא החברה שבחרתם', per: perText(e) };
    return { text: 'הגודל לא ידוע, ולכן לא משווים מחיר', per: perText(e) };
  }
  // גדלים שיש בכל הרשתות. האפליקציה בוחרת אחד לבד, ומי שפותח את השורה יכול להחליף בבת אחת בכולן
  const sizesOf = (e) => (ids.length < 2 || e.item.units || e.packPlan ? [] : L.sizes(ids.map((id) => e.rows[id])).filter((s) => s.shops.size === ids.length));
  // המשתמש בחר גודל: הוא קובע בכל הרשתות, ונשאר על הפריט
  function pickSize(e, size) {
    e.item = { ...e.item, size }; e.tried = null; e.open = null;
    for (const id of ids) { const r = e.rows[id]; if (!r?.pick) continue; Object.assign(r, { item: { ...r.item, size }, learned: false, chosen: false, touched: false, matched: false, times: 1 }); if (!r.packIssue) Object.assign(r, quantity(r.item, r.pick)); }
    settle(); fit(e);
  }

  // לבקשת המשתמש ממסך ההשוואה: אותו מוצר גם במקום בחירה קודמת. מתחילים מהמוצר של הרשת הנוכחית.
  async function level(e) {
    const from = [cur, ...ids.filter((id) => id !== cur)].map((id) => e.rows[id]?.pick).filter((p) => p?.barcode && p.inStock), { item } = e; let best = null;
    e.aligning = true; paint();
    try {
      for (const p of from) {
        const found = await Promise.all(ids.map((id) => (e.rows[id]?.pick === p ? p : e.rows[id] && !e.rows[id].busy ? locate(e, id, p.barcode, true) : null))); if (e.item !== item || !items.includes(e)) return;
        const n = found.filter((x) => x?.inStock).length; if (!best || n > best.n) best = { n, found }; if (n === ids.length) break;
      }
      const lacks = ids.filter((id, i) => !best?.found[i]?.inStock).map((id) => chain(id).name);
      if (best?.n > 1) ids.forEach((id, i) => { const r = e.rows[id], p = best.found[i]; if (p?.inStock && r.pick !== p) { if (!r.options.includes(p)) r.options = [p, ...r.options]; choose(e, r, p); } });
      e.apart = lacks.length ? { sig: sigOf(e), text: `לא מצאתי את אותו מוצר ב${lacks.join(' וב')}` } : null;
    } finally { e.aligning = false; settle(); }
  }
  const sigOf = (e) => ids.map((id) => e.rows[id]?.pick?.code).join('|');

  // קובע מה ייכנס לסל: מוצר ודאי, במלאי, ופעם אחת בלבד, כי האתר דורס כמות קודמת.
  // Resolve the requested variant once, after every active store has answered.
  const packKey = (e, query) => key(query) + '|' + (e.item.size ? e.item.size.value + e.item.size.unit : '');
  function resolvePack(e, selected) {
    const rows = ids.map(id => e.rows[id]);
    if (e.loose || e.swap || rows.some(r => !r || r.busy)) return;   // loose: בחרו מוצר שלא באריזות המוצעות, והשורה נבנית סביבו
    const queries = new Set(rows.filter(r => r.pick).map(r => r.search));
    const query = e.refinement || (ask(e.item.query) && queries.size === 1 ? [...queries][0] : e.item.query);
    if (ask(query)) {
      if (queries.size > 1 && /^(חלב|קפה)$/.test(query)) {
        for (const r of rows) r.learned = r.chosen = r.answered = false;
      }
      return;
    }
    const prefKey = packKey(e, query);
    const remembered = prefs.remember !== false && prefs.packs?.[prefKey];
    let token = selected || e.packToken || remembered;
    const options = Object.fromEntries(ids.map(id=>[id,e.rows[id]]));
    let plan = Sal.matcher.packPlan(query,e.item,options,token);
    if (!plan) return;
    if (!token && !plan.target) {   // המוצר הזכור בכל רשת הוא אותה אריזה, למשל אחרי שדרוג מגרסה שלא שמרה אריזות: לא שואלים שוב
      const known = ids.filter(id => e.rows[id].learned && e.rows[id].pick?.inStock);
      if (known.some((id) => !plan.choices.some((c) => c.products[id] === e.rows[id].pick))) { e.loose = true; return; }   // הרגיל שלהם הוא מוצר שלא באריזות האלה
      const usual = known.length && plan.choices.find(c => known.every(id => c.products[id] === e.rows[id].pick));
      if (usual) { token = usual.token; plan = Sal.matcher.packPlan(query,e.item,options,token); }
    }
    if (selected) {
      e.packToken = selected;
      if (prefs.remember !== false) setPrefs({packs:{...prefs.packs,[prefKey]:selected}},false);
    }
    e.packPlan = plan;
    for (const id of ids) {
      const r = e.rows[id], match = plan.target?.products[id];
      if (r.error || (!selected && r.sent)) continue;
      if (selected) r.skip = null;
      r.packIssue = match ? null : plan.target || token || plan.explicit ?
        'האריזה המבוקשת לא נמצאה ברשת הזו' : 'בחרו אריזה אחת להשוואה';
      if (!match || (!selected && r.pick === match)) continue;
      if (!selected && r.substitute) { r.packIssue = 'נדרש אישור לתחליף'; continue; }
      const qty = r.touched && r.method === match.method ? r.qty : null;
      Object.assign(r,quantity(e.item,match),{pick:match, note:null, okay:null,
        substitute:null, chosen:!!selected, learned:!!token, answered:true, packed:true});
      if (qty) r.qty = qty;
      if (selected) learn(id,e.item.query,r);
    }
  }

  function packQuestion(e,r) {
    const plan = e.packPlan;
    if (!plan || !plan.choices.length) return null;
    const labels = plan.choices.map(c => Sal.matcher.packLabel(c.size));
    const choices = plan.choices.map((c,i) => {
      const stores = Object.keys(c.products);
      const scope = stores.length === ids.length ? '' : ' · רק ב' + chain(stores[0]).name;
      const product = c.brand || labels.indexOf(labels[i]) !== labels.lastIndexOf(labels[i]) ?
        ' · ' + [c.name,c.brand].filter(Boolean).join(' ') : '';
      return [labels[i]+product+scope,plan.target===c,()=>{
        resolvePack(e,c.token);
        e.open=null; settle(); even(e);
      }];
    });
    const question = r.packIssue === 'בחרו אריזה אחת להשוואה' && e.refinement ?
      e.refinement + ' · איזו אריזה להשוות?' : r.packIssue;
    return {title:question || 'שינוי האריזה בכל הרשתות',must:!!r.packIssue,chips:choices};
  }

  function settle() {
    for (const e of items) resolvePack(e);
    for (const id of ids) {
      const seen = new Map();
      for (const e of [...items].sort((a, b) => a.n - b.n)) {
        const r = e.rows[id]; if (!r) continue;
        r.on = !r.packIssue && certain(r) && r.pick.inStock && !r.skip && !r.busy && !r.error && !asks(r)
          && (!r.substitute || r.chosen || r.granted) && (!r.item.repeat || r.learned || r.chosen); r.twin = null;
        if (r.on && seen.has(r.pick.code)) { r.on = false; r.twin = seen.get(r.pick.code); } else if (r.on) seen.set(r.pick.code, e);
      }
    }
    // אותו מוצר בכל הרשתות: פשוט מגדילים את הכמות של השורה הראשונה
    for (const e of items) {
      const t = ids.length && e.rows[ids[0]]?.twin;
      if (!t || !ids.every((id) => e.rows[id] && e.rows[id].twin === t && e.rows[id].method === t.rows[id].method)) continue;
      if (e.item.size && !e.sized && ids.length > 1 && !cheapest && !e.packPlan) continue;   // "24 גלילים" ו"32 גלילים": קודם מחפשים את הגודל שכתבו
      for (const id of ids) grow(t.rows[id], e.rows[id].qty);
      items = items.filter((x) => x !== e); say(`${e.item.query} כבר ברשימה, הכמות גדלה`); return settle();
    }
    paint();
  }
  const grow = (r, by) => { r.qty = +(r.qty + by).toFixed(3); r.touched = true; };

  // מוסיף לרשימה ומחזיר פעולת ביטול. rows: תוצאות חיפוש שכבר יש (ממתכון).
  function put(list, rows = []) {
    const undo = [], fresh = [];
    list.forEach((item, i) => {
      const matches = e => key(e.item.query) === key(item.query) && e.item.size?.unit === item.size?.unit && e.item.size?.value === item.size?.value;
      const same = items.find(matches) ?? fresh.find(matches);
      if (!same) { fresh.push({ n: ++seq, item, rows: rows[i] ?? {} }); return; }
      const old = same.item; let grew = false;
      for (const id of ids) { const r = same.rows[id]; if (!r?.pick) continue; const q = quantity(item, r.pick); if (q.method === r.method) { grow(r, q.qty); undo.push(() => grow(r, -q.qty)); grew = true; } }
      if (!grew) { same.item = { ...old, count: (old.count ?? 1) + (item.count ?? 1) }; if (items.includes(same)) search(same); undo.push(() => { same.item = old; search(same); }); }
    });
    items = [...fresh, ...items]; if (fresh.length) Sal.log.step('list', { kind: 'added', count: fresh.length }); settle();
    for (const e of fresh) { const need = ids.filter((id) => !e.rows[id]); if (need.length) search(e, need); else even(e); }
    return () => { undo.forEach((f) => f()); items = items.filter((e) => !fresh.includes(e)); settle(); };
  }
  const add = (text) => { const list = parse(text); if (list.length) put(list); return list.length; };
  function drop(e) {
    const at = items.indexOf(e), sent = ids.some((id) => G.mine(books[id], e.rows[id])), r = e.rows[cur];
    items = items.filter((x) => x !== e); settle();
    say(`${r?.on ? r.pick.name : e.item.query} ירד מהרשימה${sent ? ', אבל עדיין בסל באתר' : ''}`, () => { items.splice(at, 0, e); settle(); });
  }

  // ---- שורה: כמות, מחיר, שאלות ----
  const kg = (r) => r.method === 'BY_WEIGHT', weight = (q) => (q < 1 ? `${Math.round(q * 1000)} גרם` : `${q} ק"ג`), amount = (r) => (kg(r) ? weight(r.qty) : String(r.qty));
  const cost = (r) => { const p = r.pick; return p?.price == null ? null : kg(r) || p.method === 'BY_UNIT' ? Sal.basket.line(r) : packPrice(p) != null && r.method === p.method ? packPrice(p) * r.qty : null; };
  const about = (r) => !kg(r) && r.pick.method !== 'BY_UNIT';   // נשקל בחנות, ולכן המחיר משוער
  const costText = (r) => { const c = cost(r); return c == null ? (r.pick.price == null ? '' : `${money(r.pick.price)} לק"ג`) : (about(r) ? 'כ-' : '') + money(c); };
  const inStore = (id) => `ב${chain(id).name}`;
  function status(r) {
    if (!r) return ['מחפש…'];
    if (r.busy) return ['מחפש…'];
    if (r.skip) return [r.skip === 'policy' ? 'אזל. מדלגים, כמו שביקשתם' : 'לא נכנס לסל הפעם', 1];
    if (r.error) return ['לא הצלחתי לבדוק. לוחצים לפרטים', 1];
    if (!r.pick) return [r.only ? `${r.substitute}. ביקשתם רק אותו` : `לא נמצאה התאמה בחיפוש ${inStore(cur)}. לוחצים לתיקון`, 1];
    if (!r.pick.inStock) return [`לא זמין בסניף שנבדק ${inStore(cur)}${r.only ? '. ביקשתם רק אותו' : ''}`, 1];
    if (r.twin) return ['כבר ברשימה, בשורה אחרת', 1];
    if (r.packIssue) return ['ממתין לבחירה · לא נכלל במחיר',1];
    if (!r.on && asks(r)) return ['ממתין לבחירה · לא נכלל במחיר', 1];
    if (!r.on) return [r.substitute ? `${r.substitute}. לא בטוח שזה התחליף` : 'לא בטוח שזה המוצר', 1];
    const p = r.pick; return [[p.brand, r.substitute && `${r.substitute}, נבחר תחליף${r.granted ? ' כמו שביקשתם' : ''}`, p.cheaper && `הכי זול ליחידה, ${p.cheaper.pct}% פחות מ${p.cheaper.than}`, kg(r) ? '' : p.unit, kg(r) && r.qty === 1 ? '' : costText(r), kg(r) && p.price != null ? `${money(p.price)} לק"ג` : ''].filter(Boolean).join(', '), r.substitute ? 1 : 0];
  }
  // השאלה הבאה על הפריט, אם יש: סוג, מוצר לא ודאי, או כמות במעדנייה
  function question(e, r) {
    if (e.swap && e.rows[e.swap] === r && r.pick) { const here = `${r.pick.name} במקום ${e.item.query}`; return { title: `${here}: לעדכן את כל השורה?`, must: true, chips: [[`כן, לחפש ${R.title(r.pick)} בכל הרשתות`, false, () => { const id = e.swap; e.swap = null; become(e, id, r.pick); }], [`לא, זה עדיין ${e.item.query}`, false, () => { const id = e.swap; Object.assign(e, { swap: null, open: null }); r.kept = true; learn(id, e.item.query, r); around(e, r); }]] }; }
    const rule = ask(e.item.query), kinds = rule && { title: (e.item.repeat && !r.learned ? 'אין בחירה קודמת. ' : '') + rule.question, chips: rule.options.map((o) => [o.label, r.search === o.query, () => refine(e, o.query)]) };
    if (kinds && !r.answered && !r.learned && !r.chosen) return { ...kinds, must: true };
    if (r.packIssue || e.packPlan?.choices.length > 1) {
      const pack = packQuestion(e,r);
      if (pack) return pack;
    }
    if (r.packIssue && !e.packPlan?.choices.length) return {
      title:'לא נמצאה התאמה מדויקת. אפשר לערוך את הבקשה או לבחור תחליף במפורש.',
      must:true, chips:r.options.filter(p=>p.inStock).slice(0,3).map(p=>[
        [p.name,p.brand,p.unit].filter(Boolean).join(' · '),false,()=>choose(e,r,p)])
    };
    const top = r.options.filter((o) => o.inStock).slice(0, 3);
    if (r.pick && (!certain(r) || (e.item.repeat && !r.learned && !r.chosen)) && top.length) return { title: 'למה התכוונתם?', must: true, chips: top.map((o) => [o.name, false, () => choose(e, r, o)]) };
    if (isLoose(r)) return { title: 'איזו כמות?', must: true, chips: portionsOf(e, r) };
    const sizes = kinds ? [] : sizesOf(e);
    if (sizes.length > 1) return { title: 'גודל להשוואה בכל הרשתות', chips: sizes.slice(0, 5).map((s) => [s.label, s.label === L.label(r?.pick), () => pickSize(e, s.size)]) };
    return kinds;
  }
  function portionsOf(e, r) {
    const seen = new Set(), packs = [], now = kg(r), loose = r.options.find((o) => o.fit && o.inStock && o.method === 'BY_WEIGHT');
    for (const o of r.options) { const s = o.fit && o.inStock && o.method !== 'BY_WEIGHT' ? packSize(o.unit) : null, k = s && s.value + s.unit; if (s && !seen.has(k)) { seen.add(k); packs.push([s.value, o]); } }
    return [...packs.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, o]) => [`אריזה ${o.unit.replace(/^כ-?\s*/, 'כ-')} · ${money(packPrice(o) ?? o.price)}`, o === r.pick, () => choose(e, r, o)]),
      ...(now ? portions(loose) : [Math.max(.2, portions(loose)[0] ?? .2)]).map((q) => [`${now ? '' : 'במשקל '}${weight(q)} · ${money(loose.price * q)}`, now && r.qty === q, () => choose(e, r, now ? r.pick : loose, { method: 'BY_WEIGHT', qty: q, note: null, touched: true })])];
  }
  const isOpen = (e) => { const r = e.rows[cur]; return e.open ?? !!(r && !r.busy && (r.pick ? !r.skip && (r.packIssue || !r.chosen && !r.learned && question(e, r)?.must) : !r.error && ids.every((id) => e.rows[id] && !e.rows[id].pick))); };

  function choose(e, r, p, extra = {}) {
    if (!p.inStock) return;
    const pack = e.packPlan?.choices.find(c => ids.some(id => e.rows[id] === r && c.products[id] === p));
    if (pack) { resolvePack(e,pack.token); e.open=null; settle(); even(e); return; }
    // מוצר מסוג אחר מזיז את כל השורה. כשהבקשה עוד לא הובנה, הבחירה היא התשובה למה התכוונו, והבקשה נשארת
    const id = ids.find((x) => e.rows[x] === r), sure = certain(r) || !!r.doubt || !!e.swap, what = sure && !r.usual && p.code !== r.pick?.code ? kindOf(e, r, p) : 'same';
    if (what === 'other') return become(e, id, p);
    const old = { qty: r.qty, method: r.method };
    delete p.cheaper;
    Object.assign(r, { note: null, pick: p, learned: false, chosen: true, matched: false, error: null, substitute: null, granted: false, only: false, skip: null, doubt: null, packIssue: null, packed: false, fitted: false, own: false, kept: !!r.doubt && what === 'ask' }, quantity(r.item, p));
    if (r.touched && old.method === r.method && step(p, r.method) === 1) r.qty = Math.ceil(old.qty);
    Object.assign(r, extra); e.open = null; r.times = 1; e.swap = what === 'ask' && !r.kept ? id : e.swap === id ? null : e.swap;
    if (e.swap === id) { e.open = true; settle(); return; }   // לא ברור אם זה עדיין מה שביקשו: שואלים, ולא שומרים עד שעונים
    learn(id, e.item.query, r); around(e, r);
  }
  const kindOf = (e, r, p) => R.kind(e.item.query, p, { also: [e.refinement, r.search, r.pick && !e.swap ? R.title(r.pick) : null], peers: ids.flatMap((id) => e.rows[id]?.options ?? []).filter((o) => R.kind(e.item.query, o) === 'same') });
  // אותו סוג, חברה או גודל אחר: הבקשה נשארת, ושאר הרשתות מחפשות את מה שנבחר. מה שנבחר בהן יחד עם האריזה הקודמת כבר לא מחייב
  async function around(e, r) {
    const olds = new Map(); if (e.packPlan) {
      const drop = new Set([e.refinement, e.item.query, ...Object.values(e.rows).map((x) => x.search)].filter(Boolean).map((q) => packKey(e, q))); if (prefs.packs && prefs.remember !== false) setPrefs({ packs: Object.fromEntries(Object.entries(prefs.packs).filter(([k]) => !drop.has(k))) }, false);   // האריזה הרגילה כבר לא הרגילה
      Object.assign(e, { packPlan: null, packToken: null, loose: true, tried: null }); for (const x of Object.values(e.rows)) if (x !== r) { x.packIssue = null; if (x.packed) { olds.set(x, x.touched ? x.qty : null); Object.assign(x, { chosen: false, learned: false, touched: false, packed: false, answered: true, matched: false }); } } }
    settle(); await even(e, true);
    for (const [x, qty] of olds) if (qty && x.method === 'BY_UNIT') { x.qty = qty * (x.times > 1 ? x.times : 1); x.touched = true; }
    if (olds.size) { settle(); for (const id of ids) if (olds.has(e.rows[id]) && e.rows[id].on) learn(id, e.item.query, e.rows[id]); }   // גם הרגיל של הרשתות האחרות התחלף
  }
  // השורה הופכת למוצר שנבחר: הוא הבקשה מעכשיו, ובשאר הרשתות מחפשים אותו מההתחלה. מה שכבר בסל באתר נשאר ברישום (core/ledger.js), ולכן האזהרה עליו נשארת
  async function become(e, id, p) {
    const FIELDS = ['item', 'rows', 'saved', 'packPlan', 'packToken', 'refinement', 'loose', 'tried', 'sized', 'shelved', 'apart', 'swap'], was = Object.fromEntries(FIELDS.map((k) => [k, e[k]])), old = e.rows[id], from = e.item.query, query = R.title(p);
    const count = p.method === 'BY_UNIT' && old.method === 'BY_UNIT' && (old.touched || e.item.count) ? old.qty : null, item = { query, count: count > 1 ? Math.ceil(count) : null, size: null, group: e.item.group ?? null };
    delete p.cheaper; const r = { item, search: query, options: [p], tried: [query], pick: p, learned: false, chosen: true, own: true, error: null, substitute: null, skip: null, checkedAt: Date.now(), ...quantity(item, p) };
    Object.assign(e, { item, rows: { [id]: r }, saved: null, packPlan: null, packToken: null, refinement: null, loose: false, tried: null, sized: false, shelved: null, apart: null, swap: null, open: null, editing: false, others: false, draft: null });
    learn(id, query, r); settle();
    say(`השורה עברה מ${from} ל${query}`, () => { Object.assign(e, was); settle(); });
    const more = lane(id, () => find(id, item, query)).then((l) => { if (e.rows[id] === r) r.options = [p, ...l.filter((o) => o.code !== p.code)]; }).catch((x) => { Sal.log.fault('search', { store: id, item: query, error: x, quiet: true }); });
    await Promise.all([more, ...ids.filter((x) => x !== id).map((x) => searchIn(e, x))]); if (e.item !== item) return;
    settle(); await even(e, true);
  }
  // תשובה על סוג המוצר חלה על כל הרשתות
  async function refine(e, query, only = ids) {
    const olds = {};
    if (query !== e.refinement) {
      e.packToken = null; e.packPlan = null; e.loose = false;
      for (const r of Object.values(e.rows)) r.packIssue = null;
    }
    e.refinement = query;
    await Promise.all(only.map(async (id) => {
      const r = e.rows[id]; if (!r) return;
      r.busy = true; settle();
      try {
        const got = [], options = await lane(id, () => find(id, e.item, query, null, got).catch((x) => x));
        if (e.refinement !== query || e.rows[id] !== r) return;
        if (options instanceof Error) throw options;
        if (!options.length) throw Sal.site.fail('לא נמצאו מוצרים כאלה. נסו אפשרות אחרת.', { kind: 'notfound' });
        const p = options[0]; if (r.touched) olds[id] = r.qty;
        Object.assign(r, { checkedAt: Date.now(), search: query, got, fitted: false, options, pick: p, learned: false, chosen: false, matched: false, touched: false, answered: true, error: null, substitute: null, usual: null, granted: false, only: false, skip: null }, quantity(e.item, p));
      } catch (x) { r.pick = null; r.options = []; r.error = x.message; r.fault = Sal.log.fault('search', { store: id, item: query, error: x }); }
      r.busy = false;
    }));
    if (e.refinement !== query) return;   // בינתיים בחרו סוג אחר
    e.open = null; settle(); await even(e);
    // רק עכשיו הבחירה נשמרת: קודם מחפשים מוצר שיש בכל הרשתות
    for (const id of only) {
      const r = e.rows[id]; if (!r?.answered || r.busy || r.search !== query || !r.pick) continue;
      if (olds[id] && !kg(r)) { r.qty = Math.ceil(olds[id]); r.touched = true; }
      if (!r.chosen && certain(r) && r.pick.inStock && !isLoose(r)) r.chosen = true;
    }
    settle();
    for (const id of only) { const r = e.rows[id]; if (r?.chosen && r.on && !r.packIssue) learn(id, e.item.query, r); }
  }
  // עריכת הטקסט: מחפשים מחדש בכל הרשתות, וזוכרים את התיקון לפעם הבאה
  async function edit(e, text) {
    const [item, ...more] = parse(text); if (!item) return;
    const was = e.item, lost = ids.filter((id) => e.rows[id] && !e.rows[id].pick);
    item.group ??= was.group; Object.assign(e, { item, packToken:null, packPlan:null, refinement:null, loose:false, swap:null, rows: {}, saved: null, open: null, draft: null, editing: false, others: false }); settle();
    if (more.length) put(more);
    await search(e);
    for (const id of lost) if (e.item === item && e.rows[id]?.on) learn(id, was.query, e.rows[id]);
  }
  // הכמות משתנה בכל הרשתות: ביחידות צעד אחד בכל רשת, ובמשקל לאותו משקל
  function change(e, dir) {
    const a = e.rows[cur]; if (!a?.pick) return drop(e); a.skip = null;
    const steps = (r) => step(r.pick, r.method) * (r.times > 1 && !kg(r) ? r.times : 1);   // 2 של 500 גרם מול קילו: מוסיפים עוד 2
    const next = +(a.qty + dir * steps(a)).toFixed(3); if (next <= 1e-6) return drop(e);
    for (const id of ids) {
      const r = e.rows[id]; if (!r?.pick) continue; const s = steps(r);
      if (r === a) r.qty = next; else if (kg(r) && kg(a)) r.qty = +(Math.max(1, Math.ceil(next / s - 1e-6)) * s).toFixed(3); else r.qty = +Math.max(s, r.qty + dir * s).toFixed(3);
      r.touched = true;
    }
    settle();
  }

  function priceIssue(r) {
    if (!r || r.busy) return 'בודקים מחיר…';
    if (r.error) return 'החיפוש נכשל';
    if (r.skip) return 'דילגתם על המוצר';
    if (r.packIssue) return r.packIssue;
    if (!r.pick) return R.fresh(r.item.query) ? 'לא נמצאה התאמה לתוצרת טרייה' : 'לא נמצאה התאמה בחיפוש';
    if (!r.pick.inStock) return 'לא זמין בסניף שנבדק';
    if (r.twin) return 'כבר נכלל בשורה אחרת';
    if (!r.on) return 'דרושה בחירה';
    if (r.pick.price == null) return 'הרשת לא החזירה מחיר';
    return '';
  }
  // "1 · כ-19.90 ₪": הסכום המשוער של חבילה שנשקלת. בלי משקל להשוות לפיו נשאר המחיר לק"ג
  function paid(e, id) { const r = e.rows[id], c = costsOf(e)[ids.indexOf(id)]; return amount(r) + ' · ' + (c ? near(c.sum, c.about) : costText(r) || 'מחיר לא ידוע') + (about(r) && c ? ` · ${money(r.pick.price)} לק"ג` : ''); }
  function storeLine(e,id) {
    const r = e.rows[id], issue = priceIssue(r), active = id === cur;
    return h('button',{className:'storeLine','aria-pressed':String(active),onclick:()=>{
      cur=id; store.set('cur',id); e.open=true; e.editing=e.others=false;
      if (r?.error && !r.busy) { delete e.rows[id]; search(e,[id]); }
      paint();
    }},h('b',{},chain(id).name),h('span',{},issue || paid(e, id)),
      r?.error && h('b',{},'לנסות שוב'));
  }
  function likeLine(e) {
    const t = likeText(e); if (!t) return null;
    return h('p', { className: 'like' + (t.ok ? '' : ' odd') }, h('span', {}, t.text), t.per && h('span', {}, t.per));
  }
  // מה חיפשנו בפועל, כשזה לא מה שנכתב: "Javel" מחפשים כ"אקונומיקה סנו ג'אבל"
  const searched = (r, all) => { const list = (all && r.tried?.length ? r.tried : [r.search]).filter((q) => q && key(q) !== key(r.item.query)); return list.length ? `חיפשנו: ${list.map((q) => `"${q}"`).join(', ')}. ` : ''; };
  function rowView(e) {
    const r = e.rows[cur], p = r?.pick, shown = p && r.on ? p : null, label = shown?.name ?? e.item.query, [sub, bad] = status(r), open = isOpen(e), act = (fn) => () => { fn(); paint(); };
    const q = open && r && !r.busy ? question(e, r) : null, both = p?.produce && p.sellBy?.includes('BY_WEIGHT') && p.sellBy.includes('BY_UNIT');
    const text = open && (e.editing || (r && !p)) && h('input', { className: 'field', type: 'text', 'data-k': 'edit', value: e.draft ?? asText(e.item), 'aria-label': `תיקון: ${e.item.query}`, enterkeyhint: 'search', oninput: () => { e.draft = text.value; }, onkeydown: (x) => { if (x.key === 'Enter') { x.preventDefault(); edit(e, text.value); } } });
    return [h('div', { className: 'line' },
      h('button', { className: 'main', 'data-k': 'row', 'aria-expanded': String(open), onclick: act(() => { e.open = !open; e.editing = e.others = false; }) }, thumb(label, shown?.image),
        h('span', {}, h('span', { className: 'name' }, label), h('strong',{className:'source'},chain(cur).name), h('span', { className: bad ? 'sub bad' : 'sub' }, sub), p?.inCart != null && !G.mine(books[cur], r) && h('span', { className: 'sub' }, `כבר בסל באתר (${p.inCart}). הכמות תוחלף`))),
      h('div', { className: 'step' }, p && h('button', { 'data-k': '+', 'aria-label': `עוד ${label}`, onclick: () => change(e, 1) }, '+'), p && h('b', { className: kg(r) ? 'w' : '', 'aria-live': 'polite' }, amount(r)), h('button', { 'data-k': '-', 'aria-label': p ? `פחות ${label}` : `הסרת ${label}`, onclick: () => change(e, -1) }, p ? '−' : '×'))),
    h('div',{className:'storeLines'},ids.map(id=>storeLine(e,id))), likeLine(e),
    open && r && h('div', { className: 'more' },
      r.error && h('p', { className: 'bad', role: 'alert' }, r.error),
      !p && !r.error && h('p', {}, `לא נמצאה התאמה בחיפוש ${inStore(cur)}. ${searched(r, true)}אפשר לכתוב את זה אחרת:`),
      q && [h('p', {}, q.title), ...q.chips.map(([t, on, go]) => h('button', { className: 'chip', 'data-k': 'c' + t, 'aria-pressed': String(on), onclick: go }, t))],
      text && h('div', { className: 'edit' }, text, h('button', { onclick: () => edit(e, text.value) }, 'חיפוש')),
      r.note && h('p', { className: 'light' }, r.note),
      shown && key(shown.name) !== key(e.item.query) && h('p', { className: 'light' }, `ביקשת: ${asText(e.item)}`),
      p && searched(r) && h('p', { className: 'light' }, searched(r)),
      r.error && h('button', { className: 'chip', onclick: act(() => { delete e.rows[cur]; e.open = null; search(e, [cur]); }) }, 'לנסות שוב'),
      h('button', { className: 'chip quiet', 'data-k': 'rep', onclick: () => report(r?.fault ?? null, null, { title: 'פירוט השורה', lines: Sal.trace.item(traced(e, items.indexOf(e), quotes())) }) }, r?.error ? 'דיווח על תקלה' : 'משהו לא נכון?'),
      !r.skip && !r.on && !r.busy && h('button',{className:'chip quiet',onclick:()=>{
        for (const id of ids) if (e.rows[id]) e.rows[id].skip='user';
        e.open=false; settle();
      }},'דילוג הפעם'),
      r.skip && h('button', { className: 'chip', 'data-k': 'back', onclick: () => { for(const id of ids) if(e.rows[id]?.skip) e.rows[id].skip=null; e.open = null; settle(); } }, 'להחזיר לקנייה'),
      r.options.length > 1 && h('button', { className: 'chip quiet', 'data-k': 'alt', 'aria-expanded': String(!!e.others), onclick: act(() => { e.others = !e.others; e.open = true; }) }, 'מוצר אחר'),
      p && h('button', { className: 'chip quiet', 'data-k': 'pen', 'aria-expanded': String(!!e.editing), onclick: act(() => { e.editing = !e.editing; e.open = true; e.focus = e.editing && 'edit'; }) }, 'עריכה'),
      both && h('button', { className: 'chip quiet', 'data-k': 'm', onclick: () => { r.method = kg(r) ? 'BY_UNIT' : 'BY_WEIGHT'; r.qty = kg(r) ? Math.max(1, step(p, r.method)) : 3; r.note = null; r.touched = true; e.open = true; settle(); } }, kg(r) ? 'לפי יחידות' : 'לפי משקל'),
      h('button',{className:'chip quiet',onclick:()=>drop(e)},'הסרה'),
      h('button', { className: 'chip quiet', 'data-k': 'rule', 'aria-expanded': String(!!e.rule), onclick: act(() => { e.rule = !e.rule; e.open = true; }) }, 'אם אזל'),
      e.rule && policyChips(e),
      e.others && otherList(e, r, (o) => { e.others = false; choose(e, r, o); })
    )];
  }
  const otherList = (e, r, pick) => h('div', { className: 'others' }, r.options.map((o) => h('button', { disabled:!o.inStock, 'aria-pressed': String(o === r.pick), onclick: () => pick(o) }, thumb(o.name, o.image), h('div', {}, o.name, h('span', { className: 'sub' }, [o.brand, o.unit, !o.inStock && 'אזל'].filter(Boolean).join(', '))), h('b', {}, o.price == null ? '' : money(packPrice(o) ?? o.price)))));
  // "אם אזל": מה לעשות בפעם הבאה שהמוצר הרגיל חסר. נשמר לפריט ולכל הרשתות.
  function policyChips(e, title = 'אם המוצר הקבוע אזל:') {
    const now = policyOf(e.item.query);
    return h('div', { className: 'more rule', role: 'group', 'aria-label': `אם ${e.item.query} אזל` }, h('p', {}, title),
      Sal.review.POLICIES.map(([id, label]) => h('button', { className: 'chip', 'data-k': 'p' + id, 'aria-pressed': String(Sal.review.has(now === 'ask' ? null : now, id)), onclick: () => setPolicy(e.item.query, Sal.review.toggle(now === 'ask' ? null : now, id)) }, label)));
  }

  // ---- סיכום לכל רשת ----
  const lostIn = (id) => items.filter((e) => { const r = e.rows[id]; return r && !r.skip && (!r.pick || !r.pick.inStock); });
  const openIn = (id) => items.filter((e) => { const r = e.rows[id]; return r?.pick?.inStock && !r.skip && !certain(r); });
  const loading = (id) => items.some((e) => !e.rows[id] || e.rows[id].busy || e.aligning);
  // דילוג רק באחת הרשתות מקטין את הסל שלה, ולכן אי אפשר להשוות
  const skippedIn = (id) => items.filter((e) => e.rows[id]?.skip), lopsided = () => items.some((e) => { const n = ids.filter((id) => e.rows[id]?.skip).length; return n && n < ids.length; });
  // מה שעוד צריך החלטה ברשת הזו. מה שכבר נכנס לסל ולא השתנה לא נשאל שוב.
  const info = (e, id) => ({ shop: chain(id).name, others: ids.filter((x) => x !== id).map((x) => ({ name: chain(x).name, row: e.rows[x] })), sent: untouched(id, e.rows[id]) });
  const waits = (e, id = cur) => { const r = e.rows[id]; return !r || (G.inside(books[id], r) && (r.pick.inStock || r.pick.inCart != null)) ? [] : pending(r, info(e, id)); };
  const toCheck = (id = cur) => items.filter((e) => waits(e, id).length);
  function summary() {
    const q = quotes(), fair = q.gap != null && q.full.length === ids.length && !lopsided() && !ids.some((id) => loading(id) || openIn(id).length), win = fair && q.gap > 0 ? q.full[0] : null;
    return { q, fair, win, gap: q.gap, short: q.partial.filter((x) => x.short) };
  }

  // ---- מסך הבית ----
  const DEFAULTS = ['אבוקדו', 'קפה', 'בננות', 'חמאה', 'לחם', 'ביצים'];
  let ui = null, timer = null, saveTimer = null, compareDraw = null, toast = null, warned = '';
  const keep = (e) => Object.fromEntries(Object.keys(Sal.chains).map((id) => { const r = e.rows[id]; return [id, r?.pick ? { code: r.pick.code, barcode: r.pick.barcode ?? undefined, name: r.pick.name, search: r.search, chosen: r.chosen, kept: r.kept || undefined, method: r.method, qty: r.qty, touched: !!r.touched, sent: r.sent, sentAt: r.sentAt } : e.saved?.[id]]; }).filter(([, v]) => v));
  const snapshot = () => items.map((e) => ({ item: e.item, packToken:e.packToken, refinement:e.refinement, loose:e.loose || undefined, q: keep(e) }));
  function load(list) { toast?.el.remove(); items = list.map((x, i) => ({ n: seq + list.length - i, item: x.item, packToken:x.packToken, refinement:x.refinement, loose:x.loose, saved: x.q, rows: {} })); seq += list.length; settle(); items.forEach((e) => search(e)); }
  function paint() { timer ??= setTimeout(() => { timer = null; render(); }, 16); saveTimer ??= setTimeout(() => { saveTimer = null; store.set('items', snapshot()); }, 300); }
  function say(text, undo, label = 'ביטול') {
    clearTimeout(toast?.t); toast?.el.remove();
    const el = h('div', { className: 'toast', role: 'status' }, h('span', {}, text), undo && h('button', { onclick: () => { el.remove(); undo(); } }, label));
    toast = { el, t: setTimeout(() => el.remove(), undo ? 6000 : 4500) }; (stage.querySelector('.dock') ?? ui?.dock)?.append(el);
  }

  // Live is opt-in and only enabled by a trusted host with an ephemeral session.
  let afterSearch = null;
  const liveActions = Sal.live({
    add({item,quantity=1}) {
      const parsed = parse(item);
      if (parsed.length !== 1) return false;
      const undo = put([{...parsed[0],count:quantity}]);
      say('נוסף לרשימה',undo);
    },
    remove({item}) {
      const e = items.find(x=>key(x.item.query)===key(item));
      if (!e) return false;
      drop(e);
    },
    quantity({item,quantity}) {
      const e = items.find(x=>key(x.item.query)===key(item));
      if (!e || !ids.every(id=>e.rows[id]?.pick?.method==='BY_UNIT' && !e.rows[id].busy)) return false;
      const before = snapshot();
      for (const id of ids) Object.assign(e.rows[id],{qty:quantity,touched:true});
      settle(); say('הכמות עודכנה',()=>load(before));
    },
    compare() { afterSearch=showCompare; paint(); },
    prepareShare() { afterSearch=()=>shareList(); paint(); }
  });
  async function listenLive() {
    const button=ui.live;
    if (button.stop) { button.stop(); return; }
    button.disabled=true;
    try {
      const stop=await liveActions.start({...Sal.liveHost,state:active=>{
        button.textContent=active?'המיקרופון פעיל · עצירה':'פקודות קוליות';
        button.stop=null;
        if (!active) say('ההאזנה הסתיימה. אפשר להמשיך בהקלדה.');
      }});
      if (button.isConnected && button.textContent.includes('עצירה')) button.stop=stop;
      else stop();
    } catch (error) { say('ההאזנה לא זמינה. אפשר להקליד כרגיל.'); }
    finally { button.disabled=false; }
  }

  function home() {
    Sal.back = null;
    const input = h('textarea', { rows: 1, 'aria-label': 'מוצר, רשימה או קישור למתכון', placeholder: 'מוצר, רשימה או קישור', enterkeyhint: 'done', autocomplete: 'off', oninput: () => { fit(); slot(); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }, onbeforeinput: (e) => { if (e.inputType === 'insertLineBreak') { e.preventDefault(); submit(); } } });
    function fit() { input.style.height = 'auto'; input.style.height = Math.max(48, input.scrollHeight) + 'px'; }
    // כפתור אחד ליד השדה: מיקרופון כשהוא ריק, והוספה כשכתבו משהו
    const button = h('button', { className: 'act1', onclick: () => (Sal.voice && !input.value.trim() ? Sal.screens.voice(desk) : submit()) });
    const shot = Sal.camera && h('button', { className: 'cam', 'aria-label': 'מוצרים מתמונה', onclick: () => Sal.screens.photo(desk) }, icon(Sal.ui.CAMERA, 2.2));   // רק באפליקציה, כשהשדה ריק
    let kind = null;
    function slot() { const next = Sal.voice && !input.value.trim() ? 'mic' : 'plus'; if (next === kind) return; kind = next; if (shot) shot.hidden = next !== 'mic'; button.classList.toggle('mic', next === 'mic'); button.setAttribute('aria-label', next === 'mic' ? 'הקלטת רשימה' : 'הוספה לרשימה'); button.replaceChildren(icon(next === 'mic' ? MIC : PLUS, next === 'mic' ? 2.2 : 3)); }
    slot();
    function submit() {
      const text = input.value.trim(); if (!text) { input.focus(); return; }
      if (Sal.fetchPage && Sal.recipe.link(text)) { input.value = ''; fit(); slot(); recipe(text); return; }
      if (!add(text)) return;
      input.value = ''; input.blur(); input.style.height = '48px'; slot(); ui.list.scrollTop = 0;
    }
    ui = { rows: new Map(), quick: h('div', { className: 'quick' }), ul: h('ul'), none: h('div', { className: 'none' }), foot: h('footer'), tail: h('div', { className: 'tail' }, h('button', { className: 'link small', onclick: () => { const old = items; items = []; settle(); say('הרשימה נוקתה', () => { items = old; settle(); }); } }, 'ניקוי הרשימה')) };
    ui.stay = h('div', { className: 'stay', role: 'status', hidden: true }); ui.dock = h('div', { className: 'dock' }, ui.stay, ui.foot); ui.list = h('main', { className: 'list roll' }, ui.none, ui.ul, ui.tail);
    ui.network = h('button',{className:'network',onclick:storesSheet});
    ui.share = h('button',{className:'shareList',onclick:()=>shareList()},icon('M8 11l9-6M8 13l9 6M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',1.8),'שיתוף');
    ui.live = Sal.liveHost && h('button',{className:'alt',onclick:listenLive},'פקודות קוליות');
    ui.title = heading('h1','מה צריך לקנות?');
    ui.prompt = h('p',{className:'soft'},'אפשר להדביק רשימה שלמה או להוסיף מוצר אחד.');
    ui.help = h('button',{className:'link small',onclick:help},'מידע ועזרה');

    view('home', h('div', { className: 'screen shopping' },
      h('header',{className:'head'},
        h('div',{className:'bar'},h('strong',{className:'logo',dir:'ltr'},draw(Sal.brand.mark,'ic'), Sal.brand.name),ui.share,sizeBtn,
          h('button',{className:'round gear','aria-label':'הגדרות',onclick:settings},icon(GEAR,2.2)),
          !app && h('button',{className:'round','aria-label':'סגירה',onclick:()=>toggle(false)},'×')),
        ui.title,ui.prompt,h('div',{className:'add'},input,shot,button),ui.live,ui.network),
      ui.list,ui.dock));
    const footer = h('nav', {className:'infoLinks','aria-label':'מידע ועזרה'},
      Object.entries(Sal.documents).map(([key,[title]])=>h('a',{href:'#info/'+key,onclick:event=>{
        event.preventDefault();
        if (app) history.replaceState(null,'','#info/'+key);
        documentSheet(key);
      }}, title)));
    ui.list.append(ui.help,footer);
    ui.input = input; render(); showSharedText();
  }

  function render() {
    compareDraw?.(); if (screen === 'review') reviewDraw?.();
    if (screen !== 'home') return;
    // רק שורה שהשתנתה מצוירת מחדש, כדי לא לקטוע הקלדה או גלילה
    const alive = new Set(items);
    for (const [e, x] of ui.rows) if (!alive.has(e)) { x.li.remove(); ui.rows.delete(e); }
    items.forEach((e, i) => {
      const x = ui.rows.get(e) ?? { li: h('li') }, r = e.rows[cur]; ui.rows.set(e, x);
      const sig = JSON.stringify([cur, ids.map(id=>{const a=e.rows[id];return [id,priceIssue(a),likeText(e),a?.qty,a?.method,a?.pick?.price,a?.on && costText(a)];}), e.item, r?.packIssue,e.swap,e.packPlan?.choices.map(c=>c.token), isOpen(e), e.editing, e.others, e.rule, e.rule && policyOf(e.item.query), r?.skip, status(r), r?.pick?.code, r?.qty, r?.method, r?.error, r?.search, r?.options?.length, r && certain(r), r?.note, r?.pick?.inCart]);
      if (ui.ul.children[i] !== x.li) ui.ul.insertBefore(x.li, ui.ul.children[i] ?? null);
      if (sig === x.sig) return;
      const at = x.li.contains(root.activeElement) ? root.activeElement.dataset.k : null, want = e.focus || at;
      x.sig = sig; e.focus = null; x.li.className = r?.on || !r ? 'row' : 'row off'; x.li.replaceChildren(...rowView(e).filter(Boolean));
      if (want) ([...x.li.querySelectorAll('[data-k]')].find((b) => b.dataset.k === want) ?? x.li.querySelector('.main')).focus({ preventScroll: true });
    });
    stayLine(); const has = !!items.length, listed = new Set(items.map((e) => key(e.item.query)));
    ui.ul.hidden = ui.tail.hidden = ui.foot.hidden = !has; ui.none.hidden = has;
    const mine = Object.entries(often).sort((a, b) => b[1] - a[1]).map(([q]) => q), quick = [...new Set([...mine.slice(0, 12), ...DEFAULTS])].filter((q) => !listed.has(key(q))).slice(0, 6);
    const chips = JSON.stringify([quick, cheapest]);
    if (chips !== ui.chips) {
      ui.chips = chips;
      ui.quick.replaceChildren(...[Sal.fetchPage && h('button', { className: 'ink', onclick: () => recipe() }, 'ממתכון'),
        ...quick.map((q) => h('button', { 'aria-label': `הוספת ${q}`, onclick: () => add(q) }, icon(PLUS, 4), q)),
        h('button', { 'aria-pressed': String(cheapest), title: 'לפי מחיר ליחידת מידה', onclick: () => { setCheap(!cheapest); say(cheapest ? 'מעכשיו אבחר את הזול ביותר ליחידת מידה' : 'מעכשיו אבחר את המתאים ביותר'); } }, 'הכי זול')].filter(Boolean));
    }
    if (afterSearch && !ids.some(loading)) {
      const next = afterSearch; afterSearch=null; ui.live?.stop?.();
      if (has) next();
    }
    ui.title.textContent = has ? 'הרשימה שלי' : 'מה צריך לקנות?';
    ui.share.hidden = !has;
    ui.prompt.hidden = has;
    if (has && ui.input.value === '') ui.input.style.height='48px';
    ui.input.placeholder = has ? 'הוספת מוצר או רשימה' : 'למשל, שני חלב 3%, ביצים L ושמנת';
    ui.network.textContent = ids.map(id=>chain(id).name).join('  ·  ') + '  ⌄';
    if (!has) {
      ui.none.replaceChildren(...[h('h3',{},'הוספה מהירה'),ui.quick,
        h('p',{className:'small'},Sal.demo?'זוהי הדגמה עם מחירים מומצאים.':'שמות המוצרים יישלחו לחיפוש ברשתות שבחרתם.'),
        last?.length && h('button',{onclick:()=>load(last)},'להתחיל מהקנייה הקודמת')].filter(Boolean));
      return;
    }
    const pendingCount = items.filter(e=>ids.some(id=>priceIssue(e.rows[id]))).length;
    const busy = ids.some(loading);
    if (!ui.compare) {
      ui.note = h('p',{className:'small',role:'status'});
      ui.compare = h('button',{className:'go',onclick:showCompare});
      ui.foot.replaceChildren(ui.note,ui.compare);
    }
    ui.note.textContent = busy ? 'בודקים מחירים…' : pendingCount ?
      items.length===1 ? 'לחצו על שם הרשת לבדיקת המחיר והאפשרויות' : 'נדרשת בדיקה של '+(pendingCount===1?'פריט אחד':pendingCount+' פריטים')+' בהשוואה' :
      (items.length===1?'פריט אחד':items.length+' פריטים')+' · הרשימה נשמרת במכשיר';
    ui.compare.disabled = busy;
    ui.compare.textContent = 'השוואת מחירים';
  }

  // לפני המילוי עוברים בכרטיסיות על מה שצריך החלטה, ורק עליו. אין מה לבדוק: ממלאים מיד.
  function start(id = cur) {
    if (id !== cur) { cur = id; store.set('cur', cur); }
    const list = prefs.all ? items.filter((e) => e.rows[id] && !e.rows[id].skip) : toCheck(id);
    if (list.length) check(id, list, !!prefs.all); else fill(id);
  }
  function check(id, list, all) { Sal.log.step('review', { kind: 'start', store: id, count: list.length }); reviewDraw = Sal.screens.review(desk, { id, list, all }); }
  function accept(e, id = cur) {
    const r = e.rows[id], list = reasons(r, info(e, id));
    if (r.packIssue || e.swap === id) return;
    if (!r.twin && r.pick?.inStock) { r.chosen = true; r.answered = true; }
    approve(r, list); if (r.chosen) learn(id, e.item.query, r); settle();
  }
  // בחירה מחדש לפי ההגדרות. מה שהמשתמש בחר ביד נשאר, וכמויות נשמרות כשהמוצר לא מתחלף.
  function again() {
    for (const e of items) { if (ids.some((id) => e.rows[id]?.chosen)) continue; e.saved = keep(e); e.rows = {}; search(e); }
    settle();
  }
  function setCheap(on) { cheapest = on; store.set('cheap', on); again(); }
  function help() {
    sheet('מידע ועזרה','journey',close=>[h('div',{className:'flow'},heading('h2','מידע ועזרה'),
      Object.entries(Sal.documents).map(([key,[title]])=>h('a',{className:'alt',href:'#info/'+key,onclick:event=>{
        event.preventDefault(); close();
        if (app) history.replaceState(null,'','#info/'+key);
        documentSheet(key);
      }},title)),h('button',{className:'link',onclick:close},'חזרה'))]);
  }
  function documentSheet(key) {
    const [title,...body]=Sal.documents[key], config=Sal.operator;
    const reset=()=>{ if(app && location.hash.startsWith('#info/')) history.replaceState(null,'',location.pathname+location.search); };
    sheet(title,'journey',close=>[h('div',{className:'flow'},heading('h2',title),
      h('p',{className:'small'},'טיוטת פיתוח · '+config.updated+' · גרסה '+config.revision),
      body.map(text=>h('p',{},text)),
      h('p',{},config.name || 'פרטי המפעיל טרם אומתו.'),
      config.email ? h('a',{href:'mailto:'+config.email},config.email) : h('p',{},'אין עדיין כתובת תמיכה מאומתת.'),
      h('button',{className:'link',onclick:()=>{close();reset();help();}},'מידע ועזרה')),
      h('button',{className:'alt',onclick:()=>{close();reset();if(screen!=='home')home();}},'חזרה לרשימה')],reset);
  }
  function routeInfo() {
    const key=location.hash.split('/')[1];
    if (location.hash.startsWith('#info/') && Object.hasOwn(Sal.documents,key)) documentSheet(key);
  }

  const ship = (id) => ({ delivery: shopInfo(id).delivery ?? null, minimum: shopInfo(id).minimum ?? null });
  const unlike = () => uneven(ids.map(rowsOf), levelAt);
  const quotes = () => Sal.basket.rankQuotes(ids.map(id => ({
    id, name: chain(id).name, rows: items.map(e => e.rows[id]),
    ...ship(id)
  })), levelAt);
  function listText(id, approval) {
    const q = quotes().quotes[ids.indexOf(id)], b = Sal.basket.bill({ sum: q.sum, delivery: q.delivery, partial: !q.full }), m = (v) => near(v, q.about);
    const lines = items.map(e => {
      const r = e.rows[id];
      return r?.on ? [r.pick.name, r.pick.brand, kg(r) ? '' : r.pick.unit, '× ' + amount(r)].filter(Boolean).join(' · ')
        : asText(e.item) + ' (לא נכלל בחישוב)';
    });
    return [Sal.demo && 'הדגמה בלבד', (approval ? 'רשימה לאישור' : 'רשימת קניות') + ' · ' + items.length + ' פריטים',
      ...lines.map(x => '• ' + x), q.count > q.unpriced && 'אומדן ב' + chain(id).name + ' עבור ' + (q.count - q.unpriced) + ' פריטים: ' + (b.total == null ? m(b.products) + ' לפני משלוח' : 'מוצרים ' + m(b.products) + ', משלוח ' + money(b.delivery) + (q.full ? ', סך הכול ' : ', סכום חלקי ') + m(b.total)) + (q.about ? '. מה שנשקל בחנות לפי המשקל בפועל' : ''),
      approval && 'הרשימה בסדר? אפשר לענות כאן באישור או לכתוב מה לשנות. האישור מתייחס לרשימה בלבד.'].filter(Boolean).join('\n');
  }
  function shareList(id = cur, approval = true) {
    const text = listText(id, approval);
    sheet(approval ? 'שליחה לאישור' : 'העתקת רשימה', 'journey', close => {
      const note = h('p', { role: 'status' }), preview = h('textarea', { readOnly: true, value: text, 'aria-label': 'תוכן ההודעה' });
      async function copy() {
        try { await (Sal.copy ? Sal.copy(text) : navigator.clipboard.writeText(text)); note.textContent = 'הרשימה הועתקה'; }
        catch { preview.focus(); preview.select(); note.textContent = 'אפשר להעתיק את הטקסט המסומן'; }
      }
      async function send() {
        try { if (Sal.share) Sal.share(text); else await navigator.share({text}); }
        catch (e) { if (e.name !== 'AbortError') note.textContent = 'השיתוף לא זמין. אפשר להעתיק את הרשימה.'; }
      }
      return [h('div', {className:'flow'}, heading('h2', approval ? 'שליחה לאישור' : 'העתקת רשימה'),
        h('p', {}, 'שיתוף טקסט בלבד. אין מעקב אישורים מקוון. אפשר לבחור WhatsApp ונמען לפני השליחה.'),
        preview, note, (Sal.share || navigator.share) && h('button', {className:'go',onclick:send}, 'בחירת נמען ושיתוף'),
        h('button',{className:'alt',onclick:copy},'העתקת רשימה'), h('button',{className:'link',onclick:close},'חזרה לרשימה'))];
    });
  }
  function storesSheet() {
    sheet('בחירת רשתות','journey',close => {
      const choices = ready().map(id => h('input',{type:'checkbox', value:id, checked:ids.includes(id)}));
      const error = h('p',{role:'status'});
      return [h('div',{className:'flow'},heading('h2','איפה להשוות?'),
        h('p',{},'החיפוש מתבצע באתרי האונליין המסומנים, לפי הסניף שהאתר בוחר.'),
        choices.map(c => h('label',{},c,chain(c.value).name,shopInfo(c.value).trial && h('span',{className:'small'},'בניסיון'))),error,
        h('button',{className:'go',onclick:()=>{
          const next = choices.filter(c=>c.checked).map(c=>c.value);
          if (!next.length) { error.textContent='יש לבחור לפחות רשת אחת'; return; }
          close(); setStores(next,false);
        }},'שמירת הבחירה'),h('button',{className:'link',onclick:close},'ביטול'))];
    });
  }
  const by = (gap, about) => `ב${about ? 'כ-' : '-'}${money(gap)}`, ofAll = (part) => `ב-${part.count} מתוך ${part.total} מוצרים`;
  const partTitle = (part) => (part.win >= 0 ? `${chain(ids[part.win]).name} זול ${by(part.gap, part.about)} ${ofAll(part)}` : `אותו מחיר ${ofAll(part)}`);
  const commonText = (part) => `ב-${part.count} ${part.count === 1 ? 'מוצר' : 'מוצרים'} מתוך ${part.total} משווים אותה כמות: ${ids.map((id, i) => `${chain(id).name} ${near(part.sums[i], part.abouts[i])}`).join(', ')}, לפני משלוח.`;
  // למה מוצר יצא מהסכום. הוא יוצא בכל הרשתות, והסיבה נאמרת פעם אחת
  function whyOut(e, costs) {
    const short = (r) => (!r || r.busy ? 'עוד מחפשים' : r.error ? 'החיפוש נכשל' : r.skip ? 'דילגתם' : r.packIssue ? 'דרושה בחירה' : !r.pick ? 'לא נמצא' : !r.pick.inStock ? 'אזל' : r.twin ? 'כבר בשורה אחרת' : !r.on ? 'דרושה בחירה' : r.pick.price == null ? 'אין מחיר' : 'המשקל לא ידוע');
    const lost = new Map(); ids.forEach((id, i) => { if (!costs[i]) { const t = short(e.rows[id]); lost.set(t, [...(lost.get(t) ?? []), chain(id).name]); } });
    if (lost.size) return [...lost].map(([t, at]) => (at.length === ids.length && ids.length > 1 ? `${t} בכל הרשתות` : `${t} ב${at.join(' וב')}`)).join(', ');
    const { level: l, why, weighed, unknown } = levelOf(e);
    return l === 'packs' && !unknown ? (why === 'qty' ? 'כמות שונה' : weighed ? 'משקל שונה' : 'אריזות שונות') : l === 'other' ? 'מוצרים שונים' : l === 'brandless' ? 'לא החברה שבחרתם' : 'הגודל לא ידוע';
  }
  const leftOut = (q) => (ids.length < 2 ? [] : items.map((e, i) => (q.part.at[i] ? null : { name: e.item.query, why: whyOut(e, q.quotes.map((x) => x.costs[i])) })).filter(Boolean));
  // כמה זהים המוצרים שבתוך הסכום
  function coverage(q) {
    const n = { same: 0, brand: 0, size: 0, weighed: 0 }, some = (k, one, many) => (k === 1 ? one : `${k} ${many}`);
    items.forEach((e, i) => { if (q.part.at[i]) { const { level: l, weighed } = levelOf(e); n[weighed ? 'weighed' : l]++; } });
    if (n.same === items.length) return 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.';
    const all = [n.same && `${some(n.same, 'מוצר אחד זהה', 'מוצרים זהים')} לפי ברקוד`, n.brand && `${some(n.brand, 'מוצר אחד', 'מוצרים')} מאותה חברה ובאותו גודל`, n.size && `${some(n.size, 'מוצר אחד', 'מוצרים')} באותו גודל של חברה אחרת`, n.weighed && `${some(n.weighed, 'מוצר אחד', 'מוצרים')} במשקל, לפי אותו משקל`].filter(Boolean);
    return all.length ? all.join('. ') + '.' : '';
  }
  // המסך עונה לפי הסדר: מי זול ובכמה, על אילו מוצרים, מה נשאר בחוץ ולמה, ורק אז הרשתות אחת אחת.
  // כלל: שני סכומים זה ליד זה הם תמיד על אותם מוצרים. מה שיש רק ברשת אחת נאמר בשורה משלו, עם מספר המוצרים.
  // למה יצא ככה, לדיווח (core/trace.js)
  const traced = (e, i, q) => ({ ask: asText(e.item), why: ids.length < 2 ? null : q.part.at[i] ? '' : whyOut(e, q.quotes.map((x) => x.costs[i])), rows: ids.map((id, j) => ({ name: chain(id).name, row: e.rows[id], cost: q.quotes[j].costs[i] })) });
  const traceCompare = (title, q) => Sal.trace.compare({ title, count: q.part.count, total: items.length, shops: q.quotes.map((x, i) => ({ name: x.name, sum: x.sum, about: x.about, part: q.part.sums[i], partAbout: q.part.abouts[i], count: x.count - x.unpriced, delivery: x.delivery, minimum: x.minimum })), lines: items.map((e, i) => traced(e, i, q)) });
  function showCompare() {
    if (!items.length) return;
    const q = quotes(), { quotes: all, full, partial, delivered, unknown, gap, whole, part } = q, several = ids.length > 1, first = full[0], outs = leftOut(q), short = partial.filter((x) => x.short), loose = items.filter((e, i) => part.at[i] && all.some((x) => x.costs[i].about));
    const ship = delivered ? 'כולל משלוח' : 'לפני משלוח', shops = (l) => l.map((x) => x.name).join(' וב');
    const title = !several ? (first ? 'סל מלא ב' + first.name : 'אין כרגע סל מלא') : !part.count ? 'אין מוצר שאפשר להשוות' : !whole ? partTitle(part) :
      gap == null ? (first ? `רק ב${first.name} הסל מגיע למינימום` : 'הסל קטן ממינימום ההזמנה') : gap === 0 ? `אותו מחיר, ${ship}` : `${first.name} זול ${by(gap, part.about)}, ${ship}`;
    const explain = [
      !several && !first && 'פתחו את הפירוט כדי לראות מה חסר. אפשר לחזור לרשימה ולבחור חלופה.',
      several && !whole && part.count > 0 && 'הסכומים כאן הם רק על המוצרים שאפשר להשוות בכל הרשתות, לפני משלוח.',
      whole && gap != null && !delivered && `לא ידוע כמה עולה המשלוח ב${unknown.join(' וב')}, וזה יכול לשנות מי זול יותר.`,
      whole && short.length > 0 && `ב${shops(short)} הסל מתחת למינימום ההזמנה.`,
      loose.length > 0 && `${loose.map((e) => e.item.query).join(', ')}: ${loose.length === 1 ? 'נשקל' : 'נשקלים'} בחנות, ולכן הסכום משוער.${part.steady ? '' : ' ההכרעה תלויה במשקל הזה.'}`
    ].filter(Boolean);
    const trace = traceCompare(title, q); Sal.log.mark('compare', trace);
    sheet('השוואת מחירים','journey',close=>{
      const paid = (i) => whole && delivered && all[i].delivery != null, same = (i) => (whole ? +(all[i].sum + (paid(i) ? all[i].delivery : 0)).toFixed(2) : part.sums[i]), basis = (i) => (paid(i) ? 'כולל משלוח' : 'לפני משלוח');
      function offer(q) {
        const {id,rows} = q, at = all.indexOf(q), picks = rows.map(r=>r?.pick).filter(Boolean);
        const branches = [...new Set(picks.map(p=>p.branch).filter(Boolean))];
        const time = Math.min(...rows.map(r=>r?.checkedAt).filter(Boolean));
        const site = shopInfo(id).home;
        const chooseShop = () => { close(); cur=id; store.set('cur',id); paint(); };
        const details = h('details',{},h('summary',{},'פירוט מוצרים ומקור'),
          h('p',{className:'small'},(Sal.demo?'נתוני הדגמה':'אתר '+q.name)+' · אונליין · '+(branches.length?'סניף '+branches.join(', '):'סניף לא ידוע'),
            Number.isFinite(time) && ' · נבדק ב־'+new Date(time).toLocaleTimeString('he-IL')+' · מועד עדכון המקור לא ידוע'),
          items.map((e,i)=>{
            const r=rows[i], p=r?.pick, per=p && Sal.basket.perUnit(p), c=q.costs[i];
            return h('div',{className:'detail'},h('b',{},e.item.query,' · ',r?.on ? c ? near(c.sum,c.about) : costText(r)||'מחיר לא ידוע' : 'לא נכלל'),
              h('p',{className:'small'},r?.on ? [p.name,p.brand,p.unit,'× '+amount(r),per && money(per.value)+' ל־'+per.base,
                p.promo && Sal.basket.line(r)<p.price*r.qty && 'כולל מבצע '+p.promo.qty+' ב־'+money(p.promo.price)].filter(Boolean).join(' · ') :
                priceIssue(r)));
          }));
        const count=q.count-q.unpriced, b=Sal.basket.bill({sum:q.sum,delivery:q.delivery}), known=shopInfo(id), m=v=>near(v,q.about);
        const big = !count ? 'לא ניתן לחשב סך הכול' : !several ? m(b.big) : !part.count ? 'אין מה להשוות' : near(same(at), whole ? q.about : part.abouts[at]);
        const money2 = b.total==null ? 'מוצרים בלבד, לפני משלוח' : 'כולל משלוח · מוצרים '+m(b.products)+' + משלוח '+money(b.delivery);
        const parts = !count ? '' : !several ? (q.full ? '' : 'סכום חלקי, בלי '+(items.length-count===1 ? 'מוצר אחד' : (items.length-count)+' מוצרים')+' · ')+money2 :
          !whole ? part.count ? `על ${part.count} המוצרים שמשווים, לפני משלוח` : '' : paid(at) ? money2 : 'מוצרים בלבד, לפני משלוח'+(q.delivery==null?'':' · משלוח '+money(q.delivery));
        // הסל של הרשת הזו לבדה: כמה מוצרים בו וכמה הוא עולה. לא להשוואה, ולכן בשורה קטנה עם מספר המוצרים
        const alone = several && !whole && count>0 && `${q.full ? 'כל הסל כאן' : 'מה שיש לו מחיר כאן'}, ${count} מתוך ${items.length}: ${m(b.big)} ${b.total==null ? 'לפני משלוח' : 'כולל משלוח'}`;
        const issues=several ? [] : rows.map((r,i)=>priceIssue(r) && items[i].item.query+' · '+priceIssue(r)).filter(Boolean);
        const failed=items.filter(e=>e.rows[id]?.error);
        const retry=()=>{ close(); for(const e of failed){ delete e.rows[id]; search(e,[id]); } paint(); };
        return h('article',{className:'offer'},h('div',{className:'between'},h('strong',{},q.name),h('b',{},big)),
          parts && h('p',{className:'parts'},parts), alone && h('p',{className:'small alone'},alone),
          issues.length>0 && h('div',{className:'issues'},issues.map(t=>h('p',{},t))),
          failed.length>0 && h('button',{className:'link',onclick:retry},'לנסות שוב ב'+q.name),
          (!several && count>0 || q.short || q.clubUnknown) && h('p',{className:'small'},[!several && count>0 && 'תומחרו '+count+' מתוך '+items.length,q.short && 'מתחת למינימום',q.clubUnknown && 'הטבת מועדון לא אומתה'].filter(Boolean).join(' · ')),
          h('p',{className:'small'},[q.delivery==null?'משלוח לא ידוע':'דמי המשלוח כמו שהופיעו '+(Sal.demo?'בהדגמה':known.seen),known.pickup!=null && 'איסוף עצמי '+money(known.pickup),'מינימום '+(q.minimum==null?'לא ידוע':money(q.minimum))].filter(Boolean).join(' · ')),
          details,
          h('div',{className:'links'},h('button',{className:'link',onclick:()=>shareList(id,false)},'העתקת רשימה'),
            !Sal.demo && (Sal.openStore ? h('button',{className:'link',onclick:()=>Sal.openStore(id,site)},'פתיחת אתר הרשת') :
            h('a',{className:'link',href:site,target:'_blank',rel:'noopener noreferrer'},'פתיחת אתר הרשת'))),
          h('button',{className:q===first?'go':'alt',onclick:()=>{
            chooseShop();
            if(!q.count) { items.forEach(e=>{if(!e.rows[id]?.on)e.open=true;}); paint(); return; }
            if(toCheck(id).length) check(id,toCheck(id),false);
            else if(!q.full) check(id,[...items],true);
            else start(id);
          }},!q.count?'חזרה להשלמה':!q.full || toCheck(id).length?'בדיקת הסל ב'+q.name:Sal.demo?'הדמיית מילוי סל ב'+q.name:'ניסיון מילוי סל ב'+q.name));
      }
      const cover = several ? coverage(q) : '';
      return [h('div',{className:'flow'},heading('h2',title),
        several && part.count>0 && all.map((x,i)=>h('div',{className:'overview'},h('b',{},x.name),
          h('span',{},near(same(i), whole ? x.about : part.abouts[i])+' '+basis(i)+(x.short?' · מתחת למינימום':'')))),
        explain.map(t=>h('p',{},t)),
        outs.length>0 && h('div',{className:'issues outs'},h('p',{},h('b',{},`לא נכלל בסכומים, באף רשת (${outs.length}):`)),outs.map(x=>h('p',{},`${x.name}: ${x.why}`))),
        cover && h('p',{className:'small'},cover),
        [...full,...partial].map(offer),
        several && h('button',{className:'link',onclick:()=>{close(); showMatrix();}},'השוואה לפי מוצר'),
        h('button',{className:'link',onclick:()=>{close(); report(null,null,{title:'פירוט ההשוואה',lines:trace});}},'משהו לא נכון? דיווח'),
        h('p',{className:'small'},(Sal.demo?'הדגמה בלבד · המחירים והמבצעים מומצאים. ':'מלאי, מבצעים ומועדון לא אומתו. כתובת או מועד אחר יכולים לשנות את המשלוח. ')+'הזמנה, תשלום, ביטול והחזר מתבצעים מול הרשת.')),
        h('button',{className:'alt',onclick:close},'חזרה לרשימה')];
    });
  }

  function showMatrix() {
    const top = h('div', { className: 'top' }), grid = h('div', { className: 'roll' }), end = h('div', { className: 'end' }), cols = `grid-template-columns:minmax(0,1fr) repeat(${ids.length},${ids.length > 2 ? 68 : 84}px)`;
    const title = heading('h2', ''), sub = h('p', {}), tally = h('p', { className: 'small', hidden: true }); top.append(title, sub, tally);
    const close = sheet('השוואה בין הרשתות', '', (shut) => {
      compareDraw = () => {
        const { q, fair, win, gap, short } = summary(), { part, delivered } = q, odd = ids.length > 1 ? unlike() : [], outs = leftOut(q);
        title.textContent = win ? `${win.name} זול ${by(gap, part.about)}${delivered ? '' : ', לפני משלוח'}` : fair ? 'אותו מחיר' : part.count && part.count < part.total ? partTitle(part) : 'אי אפשר להכריע';
        const kinds = items.map((e) => verdict(ids.map((id) => e.rows[id]))), exact = kinds.filter((k) => k === 'same').length;
        tally.hidden = !exact; tally.textContent = exact === items.length ? 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.' : `ב-${exact} מתוך ${items.length} זה בדיוק אותו מוצר, לפי ברקוד.`;
        sub.textContent = fair ? `אותה כמות בכל המוצרים. ${delivered ? 'כולל משלוח, לפני מבצעים.' : 'לפני מבצעים ומשלוח.'}` : ids.some(loading) ? 'עוד מחפש מוצרים…' : outs.length ? `לא נכלל בסכומים, באף רשת: ${outs.map((x) => `${x.name} (${x.why})`).join(', ')}.${odd.length ? ' במה שנמכר אחרת בכל רשת מוצג מחיר ליחידה, כשהוא ידוע.' : ''}` : short.length ? `המוצרים ברי השוואה, אבל ב${short.map((x) => x.name).join(' וב')} הסל קטן ממינימום ההזמנה, ${money(short[0].minimum)}.` : 'לא ניתן לאמת זהות וכמות של כל המוצרים.';
        grid.replaceChildren(...items.map((e, at) => {
          const rows = ids.map((id) => e.rows[id]), paid = costsOf(e), costs = paid.map((c) => c?.sum ?? null), isOdd = odd.includes(e.item.query), r = e.rows[cur], vs = variants(rows), note = likeText(e), units = L.unitPrices(rows);
          // אריזות שונות: הזול נקבע לפי מחיר מנורמל (ל-100 גרם/לליטר), לא לפי מחיר האריזה
          const pers = isOdd ? units : null, perWin = note && note.per && pers?.every(Boolean) && new Set(pers.map((p) => p.value)).size > 1 ? Math.min(...pers.map((p) => p.value)) : null;
          const min = !isOdd && L.fair(levelOf(e)) && costs.every((c) => c != null) && new Set(costs).size > 1 ? Math.min(...costs) : null;
          return h('div', { className: 'grid r', style: cols }, h('span', {}, h('span', { className: 'name' }, vs || !r?.on ? e.item.query : r.pick.name), !vs && r?.on && h('span', { className: 'sub' }, kg(r) ? weight(r.qty) : r.qty > 1 ? `${r.qty} יחידות` : r.pick.unit),
            // נבחר מוצר אחר באחת הרשתות: אומרים מה נבחר בכל אחת, ולא רק ברשת הנוכחית
            kinds[at] === 'same' && h('span', { className: 'sub same' }, icon(TICK, 4), 'אותו מוצר בדיוק'),
            vs && vs.map((v, i) => v && h('span', { className: 'sub' }, `${chain(ids[i]).name}: ${v.name}${v.unit ? ` · ${v.unit}` : ''}`)),
            note && h('span', { className: 'sub' }, vs ? note.text.replace(/: .*/, '') : note.text),
            kinds[at] === 'other' && !cheapest && (e.apart?.sig === sigOf(e) ? h('span', { className: 'sub' }, e.apart.text) : h('button', { className: 'link small', disabled: !!e.aligning, onclick: () => level(e) }, e.aligning ? 'מחפש…' : 'להשוות את אותו מוצר'))),
            rows.map((x, i) => h('span', { className: (costs[i] != null && costs[i] === min) || (perWin != null && pers[i].value === perWin) ? 'cost win' : 'cost' }, !x ? '…' : x.skip ? 'בלי' : !x.pick || !x.pick.inStock ? 'אין' : x.twin ? '–' : !x.on ? '?' : costs[i] == null ? (x.pick.price == null ? '?' : h('span', {}, x.pick.price.toFixed(2), h('i', { className: 'per' }, 'לק"ג'))) : isOdd && note?.per && pers?.[i] ? h('span', {}, pers[i].value.toFixed(2), h('i', { className: 'per' }, perName(pers[i].base))) : (paid[i].about ? 'כ-' : '') + costs[i].toFixed(2))));
        }));
        // פיצול שווה רק כשהחיסכון גדול מדמי משלוח נוספים אפשריים
        const sp = fair ? split(ids.map((id) => items.map((e) => e.rows[id])), { costs: q.quotes.map((x) => x.costs), deliveries: ids.map((id) => ship(id).delivery), minimums: ids.map((id) => ship(id).minimum) }) : null;
        // אי אפשר להכריע על כל הסל, אבל כן על המוצרים הזהים
        const shared = !fair && part.count > 0 && !ids.some(loading);
        end.replaceChildren(...[shared && h('p', { className: 'small', role: 'status' }, commonText(part)),
          sp && sp.saving >= 10 && h('p', { className: 'small', role: 'status' },
          `אם מפצלים (${sp.parts.map((p, i) => p.count ? `${p.count} ב${q.quotes[i].name}` : null).filter(Boolean).join(', ')}): ${near(sp.sum, part.about)}, חיסכון של ${near(sp.saving, part.about)} מול הסל הזול. ${sp.delivered ? 'כולל משלוח מכל רשת.' : 'לפני דמי משלוח נוספים, שיכולים למחוק את החיסכון.'}`),
          h('button',{className:'alt', onclick:()=>{shut();showCompare();}},'חזרה להשוואה')].filter(Boolean));
      };
      compareDraw(); return [top, h('div', { className: 'grid hd', style: cols }, h('span'), ids.map((id) => h('span', {}, chain(id).name))), grid, end];
    });
    const old = compareDraw; compareDraw = () => (title.isConnected ? old() : (compareDraw = null)); return close;
  }

  // ---- כניסה לרשתות ----
  const LOCK = '<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="48" fill="#ffe94a"/><path d="M34 44V34c0-19 28-19 28 0v10" fill="none" stroke="#2b0f3a" stroke-width="7"/><rect x="25" y="42" width="46" height="34" rx="9" fill="#d91c63"/><path d="M48 54v10" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>';
  function loginSheet(id, { title, text, strong, yes, no, done }) {
    let close, fault = null, settled = false; const finish = (...a) => { if (settled) return; settled = true; done(...a); };   // ביטול חלון הכניסה מבטל גם מילוי שיגיע מה-callback אחר כך
    const trouble = h('button', { className: 'link small', hidden: true, onclick: () => report(fault) }, 'דיווח על תקלה');
    const status = h('p', { role: 'status' }, text), go = h('button', { className: 'go', onclick: () => {
      go.disabled = true; trouble.hidden = true; status.textContent = `פותח את הכניסה של ${chain(id).name}…`; Sal.log.step('login', { kind: 'start', store: id });
      chain(id).login(async (how) => {
        status.textContent = 'בודק שהכניסה הצליחה…';
        let failed = null; const inNow = await chain(id).loggedIn().catch((e) => { failed = e; return false; });
        if (settled) return;
        if (inNow) { Sal.log.step('login', { kind: 'ok', store: id, ms: how?.ms }); close(); finish(true); return; }
        fault = Sal.log.fault('login', { ...how, ...failed?.info, kind: 'unfinished', store: id, checkFailed: !!failed || !!how?.checkFailed }); trouble.hidden = false;
        status.textContent = 'הכניסה לא הושלמה. אפשר לנסות שוב.'; go.disabled = false;
      });
    } }, yes);
    close = sheet(title, 'talk', (shut) => [h('div', { className: 'top' }, draw(LOCK, 'lock'), heading('h2', title), status, trouble, h('p', { className: 'small' }, `הסיסמה מוקלדת בדף של ${chain(id).name}, ולא עוברת דרכנו.`), strong && h('p', {}, h('b', {}, strong))),
      h('div', { className: 'end' }, go, h('button', { className: 'alt', onclick: () => { shut(); finish(false, true); } }, no))], () => finish(false));
  }

  // ---- מתכון: קישור או טקסט -> מרכיבים -> רשימה ----
  function recipe(text = '', auto = true) {
    sheet('מוצרים ממתכון', '', (close) => {
      const src = h('textarea', { id: 'r', className: 'field', value: text, placeholder: 'https://…' }), msg = h('p', { className: 'bad', role: 'alert' }), go = h('button', { className: 'go', onclick: run }, 'למצוא את המרכיבים'); let fault = null;
      const trouble = h('button', { className: 'link small', hidden: true, onclick: () => { const typed = src.value; report(fault, () => recipe(typed, false)); } }, 'דיווח על תקלה');
      async function run() {
        const value = src.value.trim(), url = Sal.recipe.link(value); msg.textContent = ''; trouble.hidden = true;
        if (!value) { msg.textContent = 'הדביקו קישור למתכון, או את רשימת המרכיבים.'; src.focus(); return; }
        go.disabled = true; go.textContent = 'קורא את המתכון…'; const site = url ? new URL(url).hostname : null; Sal.log.step('recipe', { kind: 'start', fromLink: !!url });
        try {
          const found = url ? Sal.recipe.fromHtml(await Sal.fetchPage(url)) : { name: 'המרכיבים שלך', lines: value.split(/\n+/) }, list = found ? Sal.recipe.ingredients(found.lines) : [];
          if (!list.length) throw Sal.site.fail('לא מצאתי כאן רשימת מרכיבים. אפשר להעתיק אותה מהאתר ולהדביק כאן.', { kind: 'unread', lines: found?.lines.length ?? 0 });
          if (src.isConnected) { close(); ingredients(found.name, list); } return;
        } catch (e) { msg.textContent = e.message; fault = Sal.log.fault('recipe', { site, error: e }); trouble.hidden = false; }
        go.disabled = false; go.textContent = 'למצוא את המרכיבים';
      }
      if (text && auto) setTimeout(run);
      return [h('div', { className: 'top' }, heading('h2', 'יש מתכון?'), h('label', { htmlFor: 'r' }, 'מדביקים קישור למתכון, או את המרכיבים עצמם. אפשר גם לשתף לכאן מהדפדפן.')), h('div', { className: 'end' }, src, msg, trouble, go)];
    });
  }
  function ingredients(title, list) {
    const parsed = list.map((g) => ({ ...(parse(g.line)[0] ?? { query: g.query, count: null, size: null, group: null }), units: true })), rows = list.map((g, i) => ({ g, item: parsed[i], on: false, res: null, el: h('button', { className: 'ing', role: 'checkbox' }) }));
    const info = h('p', { role: 'status' }, 'בודק מה יש בסופר…'), go = h('button', { className: 'go', disabled: true }, 'בודק…'); let left = rows.length;
    const found = (x) => x.res && ids.some((id) => certain(x.res[id]) && x.res[id].pick.inStock);
    // נמצאו רק מוצרים שלא בטוח שהם המתאימים: אפשר להוסיף, והבחירה עצמה נעשית ברשימה
    const maybe = (x) => !found(x) && ids.some((id) => x.res?.[id]?.options.some((o) => o.inStock));
    const show = (x) => {
      const r = x.res?.[cur], sure = found(x), hit = sure || maybe(x), ok = r && certain(r) && r.pick.inStock, listed = items.some((e) => key(e.item.query) === key(x.item.query)), away = sure ? ids.filter((id) => !certain(x.res[id]) || !x.res[id].pick.inStock).map((id) => chain(id).name) : [];
      const need = x.g.raw && x.g.raw !== x.g.query ? `במתכון: ${x.g.raw}` : '';
      x.el.disabled = !hit; x.el.setAttribute('aria-checked', String(x.on)); x.el.onclick = () => { x.on = !x.on; show(x); count(); };
      x.el.replaceChildren(h('span', { className: 'tick' }, icon(TICK, 4)), thumb(ok ? r.pick.name : x.g.query, ok ? r.pick.image : null),
        h('div', {}, h('span', { className: 'name' }, ok ? r.pick.name : x.g.query), h('span', { className: x.res && !hit ? 'sub bad' : 'sub' }, !x.res ? 'בודק…' : !hit ? 'לא נמצא בסופר' : !x.on ? [x.g.home ? 'בדרך כלל יש בבית' : 'יש בבית', listed && 'כבר ברשימה שלכם מקודם, ויישאר בה'].filter(Boolean).join(', ') : [need, !sure && 'לא בטוח איזה מוצר. בוחרים ברשימה', listed && 'כבר ברשימה', away.length && `אין ב${away.join(', ')}`].filter(Boolean).join(', '))), h('b', {}, x.on && ok ? costText(r) : ''));
    };
    const count = () => { const n = rows.filter((x) => x.on).length; go.disabled = !n || left > 0; go.textContent = left ? 'בודק…' : !n ? 'הכול כבר בבית' : n === 1 ? 'הוספת מוצר אחד לרשימה' : `הוספת ${n} מוצרים לרשימה`; };
    const close = sheet(title, '', () => [h('div', { className: 'top' }, heading('h2', title), info), h('div', { className: 'roll' }, rows.map((x) => x.el)), h('div', { className: 'end' }, go)]);
    go.onclick = () => { const pick = rows.filter((x) => x.on); close(); const undo = put(pick.map((x) => x.item), pick.map((x) => x.res)); ui.list.scrollTop = 0; say(pick.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${pick.length} מוצרים נוספו לרשימה`, undo); };
    rows.forEach(async (x) => {
      show(x); const res = await Promise.all(ids.map((id) => lane(id, () => lookup(id, x.item))));
      x.res = Object.fromEntries(ids.map((id, i) => [id, res[i]])); x.on = !x.g.home && (found(x) || maybe(x)); left--; info.textContent = left ? `בודק מה יש בסופר… נשארו ${left}` : 'מורידים את הסימון ממה שכבר יש בבית.'; show(x); count();
    });
  }

  // ---- הסל מתמלא ----
  const HOURS = 36e5, stamp = (r) => `${r.pick.code}|${r.method}|${r.qty}`, sentNow = (r) => !!r?.sent && Date.now() - r.sentAt < 3 * HOURS;
  const filling = new Set();

  // ---- מה נשאר בסל באתר ----
  // המשתמש לא נגע באתר בכמות שהכנסנו, או שלא נגע ברשימה: אין מה לשאול לפני שמחליפים כמות
  const untouched = (id, r) => { const x = G.mine(books[id], r); return !!x && (r.pick.inCart == null || G.same(r.pick.inCart, x.qty) || (r.method === x.method && G.same(r.qty, x.qty))); };
  // קורא את הסל מהאתר ומיישר לפיו את הרישום. מחזיר קוד -> כמות, או null כשאי אפשר לדעת: זה לא אותו דבר כמו סל ריק.
  // idle: קריאה ברקע. אם בינתיים התחיל מילוי, התשובה כבר ישנה ולא נוגעים ברישום.
  async function readCart(id, idle = false) {
    const shop = chain(id), b = await book(id); if (!shop.cart) return null;
    const sample = Object.entries(b).filter(([, x]) => x.sure && !x.gone).map(([code, x]) => ({ code, q: x.q }))[0];
    let site = null; try { site = await shop.cart(sample); } catch (e) { Sal.log.fault('fill', { ...e.info, kind: 'cart', store: id, quiet: true }); }
    if (idle && filling.has(id)) return null;
    if (!site) { G.unread(b); noted(id); return null; }
    const now = new Map(site.items.map((x) => [x.code, x.qty])); G.see(b, now); noted(id); return now;
  }
  // "להשאיר כמו שזה באתר" בכרטיס הבדיקה: המוצר ברשימה, רק לא נוגעים בו
  const wanted = (id) => new Set(items.map((e) => e.rows[id]).filter((r) => r?.pick && (!r.skip || !untouched(id, r))).map((r) => r.pick.code));
  const stale = (id) => (loading(id) ? [] : G.left(books[id], wanted(id)));
  const named = (list) => { const t = list.map((x) => `${x.name}${x.qty === 1 && x.method !== 'BY_WEIGHT' ? '' : ` (${x.method === 'BY_WEIGHT' ? weight(x.qty) : x.qty})`}`); return t.length > 3 ? `${t.slice(0, 3).join(', ')} ועוד ${t.length - 3}` : t.join(', '); };
  const checked = {};   // בכל רשת: על אילו מוצרים שנשארו כבר בדקנו מול האתר
  function stayLine() {
    const parts = ids.map((id) => [id, stale(id).filter((x) => !x.told)]).filter(([, l]) => l.length);
    for (const id of ids) { const k = loading(id) ? '' : G.left(books[id], wanted(id), true).map((x) => x.code).join('|'); if (!k || checked[id] === k || filling.has(id) || !chain(id).cart) continue; checked[id] = k; (async () => { if (chain(id).needsLogin && app && !(await chain(id).loggedIn().catch(() => false))) { G.unread(books[id]); paint(); return; } await readCart(id, true); paint(); })(); }
    const sig = JSON.stringify(parts); if (sig === ui.staySig) return; ui.staySig = sig; ui.stay.hidden = !parts.length;
    ui.stay.replaceChildren(...[...parts.map(([id, l]) => h('p', {}, l.every((x) => x.known) ? `עדיין בסל באתר ${chain(id).name}, ולא ברשימה: ${named(l)}.` : `הכנסתי לסל באתר ${chain(id).name}, וכבר לא ברשימה: ${named(l)}. כדאי לבדוק שם.`)),
      parts.length > 0 && h('button', { className: 'link small', onclick: () => { for (const [id, l] of parts) { for (const x of l) books[id][x.code].told = true; noted(id); } paint(); } }, 'הבנתי')].filter(Boolean));
  }
  async function fill(id) {
    if (filling.has(id)) return; filling.add(id);   // מילוי מקביל לאותה רשת היה מוסיף פעמיים
    try { await fillNow(id); } finally { filling.delete(id); }
  }
  async function fillNow(id) {
    Sal.back = () => true;
    const shop = chain(id), todo = items.filter((e) => e.rows[id]?.on && !waits(e, id).length).reverse().map((e) => ({ e, r: e.rows[id] }));
    if (!todo.length) { home(); say('אין מה למלא כרגע.'); return; }
    const now = h('p', { role: 'status' }, 'בודק חיבור לחשבון…');   // מה שמחכה להחלטה לא נכנס, גם אם דילגו על הכרטיסיות
    let stopped = false; const stop = h('button', { className: 'alt', onclick: () => { stopped = true; stop.disabled = true; stop.textContent = 'עוצר…'; } }, 'עצירה');
    const belt = todo.map(({ r }) => picture(r.pick.name, r.pick.image)), rail = h('div', { className: 'rail' }), box = h('div', { className: 'belt', 'aria-hidden': 'true' }, belt, rail);
    const lines = todo.map(({ r }) => h('li', {}, h('span', { className: 'dot' }, icon(TICK, 4)), h('span', { className: 'n' }, r.pick.name), h('span', { className: 'q' }, kg(r) ? weight(r.qty) : `x${r.qty}`)));
    const move = (i) => { [...box.children].slice(0, -1).forEach((el, j) => { el.style.transform = `translateX(${(j - i) * 190}px) scale(${j === i ? 1 : .72})`; el.style.visibility = Math.abs(j - i) > 3 ? 'hidden' : ''; }); rail.style.backgroundPosition = `${i * -190}px 0`; };
    view('fill', h('div', { className: 'screen' }, h('div', { className: 'title' }, heading('h1', 'הסל מתמלא'), now), box, h('ul', { className: 'steps roll' }, lines), h('div', { className: 'low' }, h('span', { className: 'small' }, app && !Sal.native ? 'אפשר לעבור ללשונית אחרת, אבל לא לסגור את זו.' : 'משאירים את האפליקציה פתוחה עד הסוף.'), stop))); move(0);
    if (app && shop.needsLogin) {   // גם מרענן את האסימון של האתר לפני ההוספה
      let ok; try { ok = await shop.loggedIn(); } catch (e) { const f = Sal.log.fault('login', { store: id, error: e }); home(); say(e.message, () => report(f), 'דיווח'); return; }
      if (stopped) { home(); return; }
      if (!ok) {
        const other = ids.find((x) => x !== id && !chain(x).needsLogin && rowsOf(x).some((r) => r.on)); home();
        loginSheet(id, { title: `נכנסים פעם אחת ל${shop.name}`, text: 'הרשימה מוכנה. הסל נשמר בחשבון שלכם באתר, ולכן נכנסים לפני המילוי.', strong: 'מיד אחרי הכניסה הסל יתמלא לבד. אם משהו ישתנה בחשבון שלכם, נשאל קודם.', yes: `כניסה באתר ${shop.name}`, no: other ? `להמשיך ב${chain(other).name}, בלי כניסה עכשיו` : 'לא עכשיו',
          done: (inNow, pressed) => { if (inNow) entered(id); else if (pressed && other) start(other); } }); return;
      }
    }
    const b = await book(id); let site = await readCart(id);
    if (stopped) { home(); return; }
    if (site) {   // מה שהמשתמש שינה באתר מאז החיפוש: שואלים לפני שדורסים
      for (const { r } of todo) r.pick.inCart = site.get(r.pick.code) ?? null;
      const list = todo.filter(({ e }) => waits(e, id).length).map(({ e }) => e); if (list.length) { check(id, list, false); return; }
    }
    const gone = [], held = [], failed = [], began = Date.now(); Sal.log.step('fill', { kind: 'start', store: id, count: todo.length });
    for (const [i, { e, r }] of todo.entries()) {
      if (stopped) { Sal.log.step('fill', { kind: 'stopped', store: id, done: i, failed: failed.length }); home(); say('המילוי נעצר. מה שכבר נכנס נשאר בסל.'); return; }
      move(i); now.textContent = `${i + 1} מתוך ${todo.length}: ${r.pick.name}`; lines[i].className = 'now'; lines[i].scrollIntoView({ block: 'nearest' });
      const code = r.pick.code, there = site?.get(code) ?? null;
      if (G.removed(b, r)) { gone.push({ e, r }); lines[i].className = 'fail'; continue; }
      if (G.inside(b, r, !!site)) { lines[i].className = 'in'; continue; }   // כבר נכנס, וכך לא דורסים שינוי שנעשה באתר
      if (there != null && !G.mine(b, r)) {   // המשתמש שם אותו בסל בעצמו
        if (G.same(there, r.qty)) { lines[i].className = 'in'; continue; }
        r.pick.inCart = there; if (waits(e, id).length) { held.push(r); lines[i].className = 'fail'; continue; }
      }
      const t0 = Date.now(), undo = G.begin(b, r, there ?? r.pick.inCart ?? null); await noted(id);
      try { const now = await shop.add(code, r.method, r.qty); G.done(b, code); if (now?.items) site = new Map(now.items.map((x) => [x.code, x.qty])); Object.assign(r, { sent: stamp(r), sentAt: Date.now() }); lines[i].className = 'in'; await noted(id); await learn(id, e.item.query, r); }
      catch (x) {
        // האתר סירב: לא נכנס. שינה את הכמות: נכנס, אבל אחרת. לא ענה: אי אפשר לדעת, והרישום נשאר לא סגור עד שקוראים את הסל
        if (x.info?.kind === 'qty') G.done(b, code, x.info.got); else if (!['timeout', 'net', 'replaced', 'load'].includes(x.info?.kind)) undo(); noted(id);
        failed.push({ e, r, why: x.message, fault: Sal.log.fault('fill', { store: id, item: { q: e.item.query, name: r.pick.name, code: r.pick.code }, error: x, asked: r.qty, byWeight: kg(r) || null, place: i + 1, ms: Date.now() - t0 }) }); lines[i].className = 'fail'; }
    }
    if (site) {   // האתר לא ענה, אבל המוצר בסל שהוא החזיר אחר כך: הוא נכנס
      G.see(b, site); noted(id); for (const f of [...failed]) if (G.inside(b, f.r, true)) failed.splice(failed.indexOf(f), 1);
    }
    Sal.log.step('fill', { kind: 'end', store: id, count: todo.length, failed: failed.length, ms: Date.now() - began });
    if (stopped && failed.length === todo.length) { home(); return; }
    const good = todo.filter((x) => ![...failed, ...gone].some((f) => f.r === x.r) && !held.includes(x.r));
    if (good.length) { for (const { e } of good) often[e.item.query] = (often[e.item.query] ?? 0) + 1; last = snapshot(); store.set('often', often); store.set('last', last); }
    finish(id, good, failed, gone);
  }

  // החיפוש נעשה כאורח. אחרי הכניסה בודקים שוב מחיר, מלאי ומה כבר בסל של החשבון, כדי לא לדרוס בשקט כמות שכבר יש שם.
  async function entered(id) {
    const todo = items.filter((e) => e.rows[id]?.on).reverse().map((e) => ({ e, r: e.rows[id] }));
    const was0 = new Map(todo.map(({ r }) => [r, r.pick.price])); todo.forEach(({ r }) => { r.busy = true; }); paint();
    await Promise.all(todo.map(({ e, r }) => lane(id, async () => {
      const found = await chain(id).search(r.search).catch((x) => { Sal.log.fault('search', { store: id, item: e.item.query, error: x, signedIn: true }); return []; }), was = r.pick;
      let p = found.find((o) => o.code === was.code && (r.chosen || r.own || R.suits(e.item.query, o) !== false)); if (!p && found.length && was.barcode) { codes.delete(`${id}|${was.barcode}`); const o = await byCode(id, was.barcode); if (o?.code === was.code) p = o; }   // נבחר לפי ברקוד, ולא מופיע בחיפוש לפי שם
      if (p && (p.price !== was.price || p.inCart != null || !p.inStock)) Sal.log.step('fill', { kind: 'changed', store: id, inCart: p.inCart, inStock: p.inStock, priceMoved: p.price !== was.price });
      if (p?.inStock) { r.was = was0.get(r); Object.assign(r.pick, { price: p.price, inCart: p.inCart }); }
      else if (found.length) {   // אזל או נעלם בחשבון: אותה מדיניות תחליף כמו בחיפוש רגיל
        const options = rank({ ...e.item, query: R.fresh(e.item.query) ? e.item.query : r.search }, found, { cheap: cheapest, remembered: was.code, own: r.chosen || r.own ? was.code : null, prefs, intent:e.item.query });
        const d = decide(options, { known: { ...was }, policy: policyOf(e.item.query) });
        Object.assign(r, { options, chosen: false, okay: null, was: null }, d, d.pick && d.pick.code !== was.code ? quantity(e.item, d.pick) : {});
      }
      else {
        r.error = 'לא ניתן לאמת את המוצר אחרי ההתחברות. נסו שוב.';
        r.pick = null; r.options = [];
      }
      r.checkedAt = Date.now(); r.busy = false;
    })));
    settle(); if (screen !== 'home' || closeSheet) return;
    const list = toCheck(id); if (list.length) check(id, list, false); else fill(id);
  }

  function finish(id, good, failed, gone) {
    const shop = chain(id), n = good.length, { sum: total, unpriced } = Sal.basket.total(good.map((x) => x.r)), terms = shopInfo(id);
    const weighed = unpriced === 1 ? 'בלי מוצר אחד שנשקל בחנות' : unpriced ? `בלי ${unpriced} מוצרים שנשקלים בחנות` : null, sack = h('div', { className: 'sack', role: 'status' }), told = h('div', { className: 'told-site', role: 'status' }), old = stale(id), known = old.filter((x) => x.known), maybe = old.filter((x) => !x.known);
    const estimate = (note) => sack.replaceChildren(...bill(Sal.basket.bill({ sum: total, delivery: terms.delivery, partial: unpriced > 0 }), weighed, note).filter(Boolean));
    // מה שנשאר בסל מקודם, ומה שהשתנה שם. נאמר בכל רשת, גם כשהסכום או הסל לא נקראו
    const changed = good.map(({ r }) => ({ r, x: G.mine(books[id], r) })).filter(({ r, x }) => x?.there != null && !G.same(x.there, r.qty)).map(({ r, x }) => `${r.pick.name} ${x.there}, וכאן ${r.qty}`);
    const notes = [known.length > 0 && `נשאר בסל באתר, ולא ברשימה שלכם: ${named(known)}. הכנסתי קודם ולא הסרתי. אפשר להסיר שם.`,
      maybe.length > 0 && `הכנסתי קודם לסל, וכבר לא ברשימה: ${named(maybe)}. לא הצלחתי לקרוא את הסל, ולכן כדאי לבדוק באתר.`,
      ...known.filter((x) => x.had > 0).map((x) => `${x.name} היה בסל לפניי, בכמות ${x.had}.`),
      gone.length > 0 && `הסרתם באתר, ולכן לא הוספתי שוב: ${gone.map(({ r }) => r.pick.name).join(', ')}.`,
      changed.length > 0 && `כמות שונה באתר: ${changed.join(', ')}. השארתי כמו שם.`].filter(Boolean);
    const trace = (site = null, error = null) => { const l = Sal.trace.fill({ shop: shop.name, good: good.map((x) => x.r), failed: failed.map((f) => `${f.r.pick.name}: ${f.why}`), left: left.map((e) => e.item.query), gone: gone.map(({ r }) => r.pick.name), old: old.map((x) => x.name), sum: total, unpriced, delivery: terms.delivery, site, error }); Sal.log.mark('fill', l); return l; };
    let story = null;
    const tell = (lines = []) => { told.replaceChildren(...[...notes.map((t) => h('p', { className: 'stays' }, t)), gone.length > 0 && h('button', { className: 'link small', onclick: () => { for (const { r } of gone) delete books[id][r.pick.code]; noted(id); fill(id); } }, 'להוסיף שוב'), ...lines.map((t) => h('p', {}, t))].filter(Boolean)); told.hidden = !told.childNodes.length; };
    tell();
    // אחרי המילוי הסל של האתר הוא הקובע. מציגים את הסכומים שלו, ואומרים מה שונה ממה שחישבנו
    async function real() {
      estimate('קורא את הסכום מהסל באתר…');
      let site; try { site = await shop.bill(); if (!(site?.products >= 0)) throw Sal.site.fail('אין סכום', { kind: 'shape' }); } catch (e) { Sal.log.fault('checkout', { store: id, error: e, quiet: true }); story = trace(null, e.message); if (sack.isConnected) estimate('הסכום הסופי באתר'); return; }
      story = trace(site); if (!sack.isConnected) return;
      sack.replaceChildren(...bill(Sal.basket.bill({ site }), site.items?.some((x) => x.weighed) && 'מה שנשקל יתעדכן לפי המשקל בפועל').filter(Boolean));
      const d = Sal.basket.differences(good.map((x) => x.r), site, new Set([...old.map((x) => x.code), ...gone.map(({ r }) => r.pick.code)])), names = (l) => (l.length > 3 ? `${l.slice(0, 3).join(', ')} ועוד ${l.length - 3}` : l.join(', '));
      const lines = [d.extra.length > 0 && `בסל באתר יש גם מה שלא מילאתי עכשיו: ${names(d.extra)}.`, d.prices.length > 0 && `מחיר שונה באתר: ${names(d.prices.map((x) => `${x.name} ${money(x.there)}, וכאן ${money(x.here)}`))}.`, !changed.length && d.qty.length > 0 && `כמות שונה באתר: ${names(d.qty.map((x) => `${x.name} ${x.there}, וכאן ${x.here}`))}.`,
        d.saved > 0 && `המוצרים זולים באתר ב-${money(d.saved)} מסכום המחירים, כנראה בגלל מבצעים.`, !site.items && !unpriced && Math.abs(site.products - total) >= .05 && `המוצרים באתר עולים ${money(site.products)}, וחישבתי ${money(total)}.`].filter(Boolean);
      tell(lines);
      Sal.log.step('fill', { kind: 'bill', store: id, delivery: site.delivery != null, extra: d.extra.length, prices: d.prices.length });
    }
    const left = items.filter((e) => { const r = e.rows[id]; return !r?.skip && !r?.twin && !gone.some((g) => g.r === r) && (!r?.on || waits(e, id).length); }), out = [...failed.map((f) => f.r.pick.name), ...left.map((e) => e.item.query)];
    if (left.length) { const row = left.map((e) => e.rows[id]), n = (f) => row.filter(f).length; Sal.log.fault('fill', { kind: 'left', store: id, items: left.map((e) => ({ q: e.item.query })), missing: n((r) => !r?.pick), soldOut: n((r) => r?.pick && !r.pick.inStock), notSure: n((r) => r?.pick?.inStock && !r.on) }); }
    const off = skippedIn(id).map((e) => e.item.query), swapped = good.filter(({ r }) => r.granted).map(({ r }) => `${r.pick.name} (${r.substitute})`);
    const AT = [[2, -12, 14], [25, -4, 44], [49, 6, 24], [72, 14, 4]];
    const pay = Sal.demo ? 'הדמיית מעבר לאתר הרשת' : 'לבדיקת הסל באתר ' + shop.name, back = () => { delete checked[id]; home(); return true; }; Sal.back = back;
    // הכפתור רק מוביל לדף התשלום. האפליקציה לא לוחצת שם על כלום: הזמנה ותשלום הם של המשתמש בלבד.
    view('done', h('div', { className: 'screen' }, h('div', { className: 'title' }, heading('h1', n ? out.length || off.length || gone.length ? 'הסל התמלא חלקית' : 'הסל מוכן' : 'הסל לא התמלא'), h('p', { role: 'status' }, !n ? failed[0]?.why ?? (gone.length ? 'המוצרים הוסרו מהסל באתר' : '') : (n === 1 ? 'מוצר אחד מחכה' : `${n} מוצרים מחכים`) + ` ב${shop.name}`)),
      h('div', { className: 'show' }, h('div', { className: 'peek', 'aria-hidden': 'true' }, good.slice(0, 4).map(({ r }, i) => { const p = h('span', { className: 'pic', style: `left:${AT[i][0]}%;bottom:calc(min(270px,72%) - 34px + ${AT[i][2]}px);transform:rotate(${AT[i][1]}deg)` }, picture(r.pick.name, r.pick.image)); return p; })),
        sack),
      h('div', { className: 'end white' }, told, out.length > 0 && h('p', { className: 'bad' }, `לא נכנסו לסל: ${out.join(', ')}${n && failed[0] ? ` (${failed[0].why})` : ''}`),
        off.length > 0 && h('p', {}, `דילגתם: ${off.join(', ')}`), swapped.length > 0 && h('p', {}, `תחליפים: ${swapped.join(', ')}`),
        !n ? h('button', { className: 'go ink', onclick: () => fill(id) }, 'לנסות שוב') : shop.openCheckout ? h('button', { className: 'go ink', onclick: async () => { try { await shop.openCheckout(); } catch (e) { Sal.log.fault('checkout', { store: id, error: e }); } } }, pay) : app ? h('a', { className: 'go ink', href: shop.checkoutUrl, target: '_blank' }, pay) : [h('a', { className: 'go ink', href: shop.checkoutUrl }, pay), h('button', { className: 'alt', onclick: () => location.reload() }, 'הצגת הסל')],
        h('button', { className: 'alt', onclick: back }, 'שכחתי משהו, חזרה לרשימה'), h('button', { className: 'link small', onclick: () => report(failed[0]?.fault ?? null, null, { title: 'פירוט המילוי', lines: story ?? trace() }) }, 'משהו לא נכון? דיווח'), h('p', { className: 'small mid' }, n && Sal.native && !shop.needsLogin ? `אם עוד לא נכנסתם לחשבון, ${shop.name} תבקש את זה עכשיו. ההזמנה והתשלום רק בידיים שלכם.` : 'ההזמנה והתשלום רק בידיים שלכם.'))));
    story = trace(); if (n && shop.bill) real(); else if (n) estimate('הסכום הסופי באתר'); else sack.replaceChildren(h('span', {}, 'שום דבר לא נכנס לסל'));
  }

  // ---- הגדרות ----
  async function setStores(list, ordered) {
    const fresh = list.filter((id) => !ids.includes(id)); ids = list; if (!ids.includes(cur)) { cur = ids[0]; store.set('cur', cur); }
    store.set('chains', ids); if (ordered) { store.set('ordered', true); cur = ids[0]; store.set('cur', cur); }
    await warm(fresh); if (fresh.length) items.forEach((e) => search(e, fresh)); settle();
  }
  function setPrefs(patch, redo = true) { prefs = { ...prefs, ...patch }; store.set('prefs', prefs); if (redo) again(); }
  const allMemory = () => Promise.all(ready().map(memory));
  async function countMemory() { await allMemory(); return new Set([...ready().flatMap((id) => Object.keys(mem[id])), ...Object.keys(policies)]).size; }
  // שוכח מוצרים ומדיניות תחליף. הרשימה עצמה נשארת, ומחזירים פעולת ביטול.
  async function forget() {
    const rememberedPacks = prefs.packs; setPrefs({packs:{}},false);
    await allMemory(); const old = Object.fromEntries(ready().map((id) => [id, mem[id]])), rules = policies;
    const put = (list, rule) => { for (const id of ready()) { mem[id] = list[id] ?? {}; store.set('picks:' + id, mem[id]); } policies = rule; store.set('policy', policies); for (const e of items) for (const id of ids) if (e.rows[id]) e.rows[id].chosen = false; again(); };
    put({}, {}); return () => { setPrefs({packs:rememberedPacks},false); put(old, rules); };
  }
  function clearList() { const old = items; items = []; settle(); return () => { items = old; settle(); }; }
  async function wipe() {
    items = []; clearTimeout(saveTimer); saveTimer = null; await Sal.log.clear().gone;
    await Promise.all(['items', 'list', 'last', 'often', 'policy', 'prefs', 'name', 'chains', 'ordered', 'cur', 'cheap', 'size', 'welcomed', 'heard', 'mine', 'log:site', ...Sal.registry.flatMap((c) => ['picks:' + c.id, 'cart:' + c.id])].map((k) => store.del(k)));
    for (const id of Object.keys(mem)) delete mem[id]; for (const id of Object.keys(books)) delete books[id];
    [prefs, policies, often, last, name, cheapest, ids] = [{}, {}, {}, null, '', false, regular()]; cur = ids[0]; resize(0);
    await warm(ids); home(); say('הכול נמחק');
  }
  const settings = () => Sal.screens.settings(desk), report = (about = null, then = null, focus = null) => Sal.screens.report(desk, about, then, focus);

  // מה שהמסכים בתיקיית ui צריכים מכאן
  const desk = {
    help, settings, report, size: () => SIZES[+panel.dataset.size],
    addItems(list) { const undo = put(list); if (ui) ui.list.scrollTop = 0; say(list.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${list.length} מוצרים נוספו לרשימה`, undo); },
    write() { ui?.input.focus(); }, usual: () => [...Object.keys(often), ...items.map((e) => e.item.query), ...(last ?? []).map((x) => x.item.query)],
    view, sheet, home, fill, say, settle, chain, ready, shopInfo, choose, change, edit, search, accept, otherList, policyChips, question, waits, toCheck, costText, amount, status, asText, perUnit: Sal.basket.perUnit, kg,
    rule: (e) => policyOf(e.item.query),
    setStores, setCheap, setPrefs, countMemory, forget, clearList, wipe, root, store, info,
    setName(v) { name = v.trim(); store.set('name', name); }, skip(e, id) { e.rows[id].skip = 'user'; settle(); }, unskip(e, id) { e.rows[id].skip = null; settle(); },
    get items() { return items; }, get ids() { return ids; }, get cur() { return cur; }, get cheapest() { return cheapest; }, get prefs() { return prefs; }, get name() { return name; }, get screen() { return screen; }
  };

  // ---- התחלה ----
  let pendingLink = null;
  async function open() {
    await warm(ids); if (!ids.includes(cur)) cur = ids[0];
    home(); if (pendingLink) { const link = pendingLink; pendingLink = null; recipe(link); }
    else if (Sal.camera) Sal.camera.waiting().then((r) => { if (r?.preview && screen === 'home') Sal.screens.photo(desk, { held: r.preview }); }, () => {});   // אנדרואיד סגר את האפליקציה בזמן הצילום
  }
  const takeLink = () => {
    const text = Sal.shared?.()?.trim();
    if (!text) return null;
    const link = Sal.recipe?.link(text);
    if (!link) { pendingText = text; return null; }
    return link;
  };
  let pendingText;
  function showSharedText() {
    if (!pendingText || screen !== 'home') return;
    ui.input.value = pendingText; pendingText = null;
    ui.input.dispatchEvent(new Event('input')); ui.input.focus();
  }
  globalThis.__saverShared = () => { if (!ids.length) return; pendingLink = takeLink(); showSharedText(); if (!pendingLink || screen === 'fill') return; open(); };   // שיתוף קישור מהדפדפן כשהאפליקציה כבר פתוחה
  if (app) Sal.log.watch();   // בתוסף, בתוך דף של רשת, השגיאות של הדף הן לא שלנו
  // היומן נפתח ראשון. קריסה מהפעם הקודמת נרשמת עם הצעדים שהיו לפניה.
  (async () => {
    await Sal.log.open(store, app ? 'log' : 'log:site');
    for (const c of Sal.crashes?.() ?? []) Sal.log.fault('app', { ...c, at: Math.min(c.at || Date.now(), Date.now()) });
    Sal.log.step('app', { kind: 'open' });
    [prefs, policies] = [(await store.get('prefs')) ?? {}, (await store.get('policy')) ?? {}];
    [cheapest, often, last, name, cur] = [!!(await store.get('cheap')), (await store.get('often')) ?? {}, await store.get('last'), (await store.get('name')) ?? '', await store.get('cur')];
    // אורח קודם: בפתיחה הראשונה נכנסים ישר לרשימה עם כל הרשתות הפעילות, בלי שאלות ובלי כניסה
    ids = ((await store.get('chains')) ?? []).filter((id) => ready().includes(id)); if (!ids.length) ids = regular();
    pendingLink = takeLink();
    const saved = (await store.get('items')) ?? parse((await store.get('list')) ?? '').map((item) => ({ item }));   // גרסאות קודמות שמרו טקסט
    if (await store.get('ordered') && !saved.length) cur = ids[0];   // רשת ברירת המחדל, אלא אם באמצע קנייה
    await open(); if (saved.length) load(saved);
    if (app) {
      window.addEventListener('hashchange', routeInfo);
      routeInfo();
    }
    window.addEventListener('pagehide',()=>{ if(saveTimer) store.set('items',snapshot()); ui?.live?.stop?.(); });
    document.dispatchEvent(new Event('saver:ready'));
  })();
  if (location.hash === '#sal') toggle(true);
})();
