(() => {
  const Sal = globalThis.Sal;
  if (document.getElementById('sal-auto')) return;
  const app = !!Sal.app;   // דף אפליקציה מלא, לעומת פאנל בתוך אתר הרשת
  const { parse, asText } = Sal.parser, { quantity, step, portions, packPrice, packSize, key } = Sal.matcher;
  const { certain, isLoose, asks, reasons, approve, pending } = Sal.review;
  const { ask } = Sal.clarify, G = Sal.ledger;

  const store = globalThis.chrome?.storage?.local
    ? { get: async (k) => (await chrome.storage.local.get(k))[k], set: (k, v) => chrome.storage.local.set({ [k]: v }), del: (k) => chrome.storage.local.remove(k) }
    : { get: async (k) => { try { return JSON.parse(localStorage.getItem('sal:' + k) ?? 'null') ?? undefined; } catch { return undefined; } }, set: async (k, v) => { try { localStorage.setItem('sal:' + k, JSON.stringify(v)); } catch (e) { if (k !== 'log') Sal.log.fault('storage', { kind: 'full', name: e?.name }); /* ממשיכים בלי לזכור */ } }, del: async (k) => { try { localStorage.removeItem('sal:' + k); } catch { /* אין אחסון */ } } };

  const { h, money, draw, icon, thumb, heading, PLUS, MIC, GEAR } = Sal.ui;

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
  const chain = (id) => Sal.chains[id], ready = () => Sal.registry.filter((c) => c.ready).map((c) => c.id), shopInfo = (id) => Sal.registry.find((c) => c.id === id) ?? {};
  const regular = () => ready().filter((id) => !shopInfo(id).trial);   // רשת בניסיון פועלת רק אחרי שהדליקו אותה בהגדרות
  // מה הכנסנו לסל של כל רשת (core/ledger.js). נשמר מיד, כי האפליקציה יכולה להיסגר באמצע מילוי.
  const books = {}, book = async (id) => (books[id] ??= G.prune((await store.get('cart:' + id)) ?? {})), noted = (id) => store.set('cart:' + id, books[id]), warm = (list) => Promise.all(list.flatMap((id) => [memory(id), book(id)]));
  const policyOf = (query) => policies[key(query)] ?? prefs.policy ?? null;
  function setPolicy(query, policy) { if (policy || prefs.policy) policies[key(query)] = policy ?? 'ask'; else delete policies[key(query)]; store.set('policy', policies); paint(); }
  const rowsOf = (id) => items.map((e) => e.rows[id]).filter(Boolean), R = Sal.request;

  // ---- המנועים: מחליטים, ולא מכירים את המסך. החוזה של כל אחד בראש הקובץ שלו ב-engines/ ----
  // המצב נשאר כאן. מנוע רואה אותו תמיד כמו שהוא עכשיו, וכותב רק את items
  const state = {
    get items() { return items; }, set items(list) { items = list; },
    get ids() { return ids; }, get cur() { return cur; }, get cheapest() { return cheapest; }, get prefs() { return prefs; }
  };
  // מה קורה לשורה במסך כשמנוע מודיע עליה: נסגרת, נפתחת לשאלה, או מתחילה מההתחלה
  const ROW = { closed: { open: null }, asking: { open: true }, replaced: { open: null, editing: false, others: false, draft: null } };
  const match = Sal.engines.match({
    chain, state, load: store.get, save: store.set, policyOf, say,
    savePacks: (packs) => setPrefs({ packs }, false), changed: () => paint(), onRow: (e, what) => Object.assign(e, ROW[what])
  });
  const { search, even, lookup, lane, settle, grow, choose, refine, pickSize, pickPack, answerSwap, level, sizesOf, sigOf, memory, learn } = match;

  function packQuestion(e,r) {
    const plan = e.packPlan;
    if (!plan || !plan.choices.length) return null;
    const labels = plan.choices.map(c => Sal.matcher.packLabel(c.size));
    const choices = plan.choices.map((c,i) => {
      const stores = Object.keys(c.products);
      const scope = stores.length === ids.length ? '' : ' · רק ב' + chain(stores[0]).name;
      const product = c.brand || labels.indexOf(labels[i]) !== labels.lastIndexOf(labels[i]) ?
        ' · ' + [c.name,c.brand].filter(Boolean).join(' ') : '';
      return [labels[i]+product+scope,plan.target===c,()=>pickPack(e,c.token)];
    });
    const question = match.mustPickPack(r) && e.refinement ?
      e.refinement + ' · איזו אריזה להשוות?' : r.packIssue;
    return {title:question || 'שינוי האריזה בכל הרשתות',must:!!r.packIssue,chips:choices};
  }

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
    if (e.swap && e.rows[e.swap] === r && r.pick) { const here = `${r.pick.name} במקום ${e.item.query}`; return { title: `${here}: לעדכן את כל השורה?`, must: true, chips: [[`כן, לחפש ${R.title(r.pick)} בכל הרשתות`, false, () => answerSwap(e, false)], [`לא, זה עדיין ${e.item.query}`, false, () => answerSwap(e, true)]] }; }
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
    if (sizes.length > 1) return { title: 'גודל להשוואה בכל הרשתות', chips: sizes.slice(0, 5).map((s) => [s.label, s.label === Sal.like.label(r?.pick), () => pickSize(e, s.size)]) };
    return kinds;
  }
  function portionsOf(e, r) {
    const seen = new Set(), packs = [], now = kg(r), loose = r.options.find((o) => o.fit && o.inStock && o.method === 'BY_WEIGHT');
    for (const o of r.options) { const s = o.fit && o.inStock && o.method !== 'BY_WEIGHT' ? packSize(o.unit) : null, k = s && s.value + s.unit; if (s && !seen.has(k)) { seen.add(k); packs.push([s.value, o]); } }
    return [...packs.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, o]) => [`אריזה ${o.unit.replace(/^כ-?\s*/, 'כ-')} · ${money(packPrice(o) ?? o.price)}`, o === r.pick, () => choose(e, r, o)]),
      ...(now ? portions(loose) : [Math.max(.2, portions(loose)[0] ?? .2)]).map((q) => [`${now ? '' : 'במשקל '}${weight(q)} · ${money(loose.price * q)}`, now && r.qty === q, () => choose(e, r, now ? r.pick : loose, { method: 'BY_WEIGHT', qty: q, note: null, touched: true })])];
  }
  const isOpen = (e) => { const r = e.rows[cur]; return e.open ?? !!(r && !r.busy && (r.pick ? !r.skip && (r.packIssue || !r.chosen && !r.learned && question(e, r)?.must) : !r.error && ids.every((id) => e.rows[id] && !e.rows[id].pick))); };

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
  const openIn = (id) => items.filter((e) => { const r = e.rows[id]; return r?.pick?.inStock && !r.skip && !certain(r); });
  const loading = (id) => items.some((e) => !e.rows[id] || e.rows[id].busy || e.aligning);
  // מה שעוד צריך החלטה ברשת הזו. מה שכבר נכנס לסל ולא השתנה לא נשאל שוב.
  const info = (e, id) => ({ shop: chain(id).name, others: ids.filter((x) => x !== id).map((x) => ({ name: chain(x).name, row: e.rows[x] })), sent: untouched(id, e.rows[id]) });
  const waits = (e, id = cur) => { const r = e.rows[id]; return !r || (G.inside(books[id], r) && (r.pick.inStock || r.pick.inCart != null)) ? [] : pending(r, info(e, id)); };
  const toCheck = (id = cur) => items.filter((e) => waits(e, id).length);

  // ---- מסך הבית ----
  const DEFAULTS = ['אבוקדו', 'קפה', 'בננות', 'חמאה', 'לחם', 'ביצים'];
  let ui = null, timer = null, saveTimer = null, toast = null;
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
    redraw(); if (screen === 'review') reviewDraw?.();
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

  // ---- הגדרות ----
  async function setStores(list, ordered) {
    const fresh = list.filter((id) => !ids.includes(id)); ids = list; if (!ids.includes(cur)) { cur = ids[0]; store.set('cur', cur); }
    store.set('chains', ids); if (ordered) { store.set('ordered', true); cur = ids[0]; store.set('cur', cur); }
    await warm(fresh); if (fresh.length) items.forEach((e) => search(e, fresh)); settle();
  }
  function setPrefs(patch, redo = true) { prefs = { ...prefs, ...patch }; store.set('prefs', prefs); if (redo) again(); }
  const allMemory = () => Promise.all(ready().map(memory));
  async function countMemory() { await allMemory(); const mem = match.memories(); return new Set([...ready().flatMap((id) => Object.keys(mem[id])), ...Object.keys(policies)]).size; }
  // שוכח מוצרים ומדיניות תחליף. הרשימה עצמה נשארת, ומחזירים פעולת ביטול.
  async function forget() {
    const rememberedPacks = prefs.packs; setPrefs({packs:{}},false);
    await allMemory(); const old = match.memories(), rules = policies;
    const put = (list, rule) => { match.setMemories(ready(), list); policies = rule; store.set('policy', policies); for (const e of items) for (const id of ids) if (e.rows[id]) e.rows[id].chosen = false; again(); };
    put({}, {}); return () => { setPrefs({packs:rememberedPacks},false); put(old, rules); };
  }
  function clearList() { const old = items; items = []; settle(); return () => { items = old; settle(); }; }
  async function wipe() {
    items = []; clearTimeout(saveTimer); saveTimer = null; await Sal.log.clear().gone;
    await Promise.all(['items', 'list', 'last', 'often', 'policy', 'prefs', 'name', 'chains', 'ordered', 'cur', 'cheap', 'size', 'welcomed', 'heard', 'mine', 'log:site', ...Sal.registry.flatMap((c) => ['picks:' + c.id, 'cart:' + c.id])].map((k) => store.del(k)));
    match.dropMemories(); for (const id of Object.keys(books)) delete books[id];
    [prefs, policies, often, last, name, cheapest, ids] = [{}, {}, {}, null, '', false, regular()]; cur = ids[0]; resize(0);
    await warm(ids); home(); say('הכול נמחק');
  }
  const settings = () => Sal.screens.settings(desk), report = (about = null, then = null, focus = null) => Sal.screens.report(desk, about, then, focus);

  // מה שהמסכים בתיקיית ui צריכים מכאן
  const desk = {
    help, settings, report, size: () => SIZES[+panel.dataset.size],
    addItems(list) { const undo = put(list); if (ui) ui.list.scrollTop = 0; say(list.length === 1 ? 'מוצר אחד נוסף לרשימה' : `${list.length} מוצרים נוספו לרשימה`, undo); },
    write() { ui?.input.focus(); }, usual: () => [...Object.keys(often), ...items.map((e) => e.item.query), ...(last ?? []).map((x) => x.item.query)],
    view, sheet, home, fill: (id) => fill(id), say, app, paint, start, check, shareList, level, sigOf, priceIssue, openIn, loading, rowsOf, weight, about,
    books, book, noted, lane, lookup, put, policyOf, learn, settle, chain, ready, shopInfo, choose, change, edit, search, accept, otherList, policyChips, question, waits, toCheck, costText, amount, status, asText, perUnit: Sal.basket.perUnit, kg,
    rule: (e) => policyOf(e.item.query),
    setStores, setCheap, setPrefs, countMemory, forget, clearList, wipe, root, store, info,
    setCurrent(id) { cur = id; store.set('cur', id); }, toTop() { ui.list.scrollTop = 0; }, loginSheet: (id, how) => loginSheet(id, how), quotes: () => quotes(),
    beforeFill: (id, options) => beforeFill(id, options), showNews: (id, news) => showNews(id, news), forgetChecks: (id) => forgetChecks(id),
    // הסל התמלא: הרשימה הזו היא "הקנייה הקודמת", והמוצרים שלה עולים בהוספה המהירה
    bought(queries) { for (const q of queries) often[q] = (often[q] ?? 0) + 1; last = snapshot(); store.set('often', often); store.set('last', last); },
    get ui() { return ui; }, get sheetOpen() { return !!closeSheet; },
    setName(v) { name = v.trim(); store.set('name', name); }, skip(e, id) { e.rows[id].skip = 'user'; settle(); }, unskip(e, id) { e.rows[id].skip = null; settle(); },
    get items() { return items; }, get ids() { return ids; }, get cur() { return cur; }, get cheapest() { return cheapest; }, get prefs() { return prefs; }, get name() { return name; }, get screen() { return screen; }
  };

  // המסכים הגדולים, כל אחד בקובץ משלו ב-ui
  const { costsOf, near, likeText, quotes, traced, showCompare, redraw } = Sal.parts.compare(desk);
  const { loginSheet } = Sal.parts.login(desk), { recipe } = Sal.parts.recipe(desk);
  const { beforeFill, showNews, forgetChecks } = Sal.parts.recheck(desk), { fill, untouched, stayLine } = Sal.parts.fill(desk);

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
