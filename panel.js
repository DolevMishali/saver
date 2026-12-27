(() => {
  const Sal = globalThis.Sal;
  if (document.getElementById('sal-auto')) return;
  const app = !!Sal.app;   // דף אפליקציה מלא, לעומת פאנל בתוך אתר הרשת
  const chain = Sal.chains.shufersal, { parse } = Sal.parser, { rank, quantity, step } = Sal.matcher;
  const { ask, recall, remember } = Sal.clarify, { compare } = Sal.basket;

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
  // כל הגדלים נגזרים מ---fs, ולכן בורר גודל הכתב משנה משתנה אחד בלבד.
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;margin:0;font-family:"Segoe UI","Arial Hebrew",Arial,sans-serif}
  [hidden]{display:none!important}
  .tab,.panel{--fs:1;--ink:#17231d;--soft:#4c5a52;--line:#d5ddd7;--edge:#7b8a81;--green:#12523b;--mint:#e4f0e9;--page:#f3f5f1;--sun:#ffc857;
    --t1:calc(14px*var(--fs));--t2:calc(16px*var(--fs));--t3:calc(18px*var(--fs));--t4:calc(22px*var(--fs));--tap:max(44px,calc(40px*var(--fs)));
    direction:rtl;color:var(--ink);font-size:var(--t2);line-height:1.45}
  .panel[data-size="1"]{--fs:1.2;--w:500px} .panel[data-size="2"]{--fs:1.45;--w:580px}
  .tab{position:fixed;right:0;top:42%;z-index:2147483000;background:var(--green);color:#fff;border:0;border-radius:14px 0 0 14px;padding:18px 12px;writing-mode:vertical-rl;font-weight:600;cursor:pointer;box-shadow:0 4px 18px #0003;transition:padding .18s}
  .tab:hover{padding-left:17px}
  .panel{position:fixed;inset:0 0 0 auto;width:min(var(--w,440px),100vw);z-index:2147483001;background:var(--page);box-shadow:0 0 40px #0004;display:flex;flex-direction:column;animation:slide .24s ease-out;transition:width .2s}
  button,a{font:inherit;cursor:pointer;color:inherit} button:disabled{cursor:default}
  :focus-visible{outline:3px solid #b45f00;outline-offset:2px} header :focus-visible{outline-color:var(--sun)}
  header{background:var(--green);color:#fff;padding:12px 18px 14px} .top{display:flex;align-items:center;gap:10px}
  h2{font-size:var(--t4);font-weight:700;flex:1;line-height:1.2} h2:focus{outline:0}
  .x{background:none;border:0;border-radius:50%;font-size:28px;line-height:1;width:44px;height:44px} .x:hover{background:#ffffff26}
  .sizes{display:flex;border:1px solid #ffffff80;border-radius:12px;overflow:hidden;margin-top:8px}
  .sizes button{flex:1 1 auto;min-height:44px;padding:4px 6px;border:0;background:none;font-weight:600;font-size:16px}
  .sizes button:nth-child(2){font-size:18px} .sizes button:nth-child(3){font-size:20px}
  .sizes button+button{border-right:1px solid #ffffff80} .sizes button[aria-pressed=true]{background:#fff;color:var(--green)}
  .sizes :focus-visible{outline-offset:-4px} .sizes [aria-pressed=true]:focus-visible{outline-color:#b45f00}
  main{flex:1;overflow:auto;padding:18px;overscroll-behavior:contain} footer{padding:14px 18px;border-top:1px solid var(--line);background:#fff;max-height:45vh;overflow:auto}
  fieldset{border:0;padding:0;margin:0 0 20px;min-width:0} legend,.big{display:block;font-weight:700;font-size:var(--t3);margin-bottom:8px;padding:0}
  .chains{display:flex;flex-wrap:wrap;gap:8px} .chains label{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 12px;border:1px solid var(--line);border-radius:12px;color:var(--soft)}
  .chains label.ready{background:#fff;border-color:var(--green);color:var(--ink);font-weight:600;cursor:pointer} .chains small{font-size:var(--t1)}
  textarea{width:100%;height:calc(190px*var(--fs));max-height:50vh;padding:14px;border:1px solid var(--edge);border-radius:14px;font-size:var(--t3);line-height:1.6;resize:vertical;direction:rtl;color:inherit;background:#fff}
  textarea::placeholder{color:#66736b}
  .mic{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:var(--tap);margin-top:10px;padding:8px 14px;border:2px solid var(--green);border-radius:14px;background:#fff;color:var(--green);font-weight:700}
  .mic:hover{background:var(--mint)} .mic svg{width:1.4em;height:1.4em;flex:none} .mic[aria-pressed=true]{background:#a3201a;border-color:#a3201a;color:#fff} .mic[aria-pressed=true] svg{animation:pulse 1.2s infinite}
  .hint{color:var(--soft);font-size:var(--t1);margin:8px 0 16px} .heard{min-height:1.5em;font-size:var(--t2);margin-top:8px}
  .opt{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}
  input[type=checkbox]{width:24px;height:24px;accent-color:var(--green);flex:none;cursor:pointer} input:disabled{cursor:default}
  .go{display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;width:100%;min-height:max(52px,var(--tap));padding:10px;border:2px solid var(--green);border-radius:14px;background:var(--green);color:#fff;font-weight:700;font-size:var(--t3);transition:background .15s}
  .go:hover{background:#0c3d2b} .go:disabled{background:#5f6e66;border-color:#5f6e66} .go.alt{background:#fff;color:var(--green);margin-top:10px} .go.alt:hover{background:var(--mint)}
  .link{background:none;border:0;min-height:44px;padding:6px 4px;color:var(--green);text-decoration:underline;text-underline-offset:3px;font-weight:600}
  ul{list-style:none;padding:0} .row{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px;margin-bottom:12px;animation:rise .22s ease-out both;transition:border-color .15s}
  .row.on{border-color:var(--green);box-shadow:0 2px 10px #12523b1a} .asked{font-size:var(--t1);color:var(--soft);margin-bottom:8px}
  .line{display:flex;gap:12px;align-items:flex-start} .line input{margin-top:2px}
  img{width:calc(68px*min(var(--fs),1.2));height:calc(68px*min(var(--fs),1.2));object-fit:contain;flex:none} .row:not(.on) .line img{opacity:.6}
  .body{flex:1;min-width:0;overflow-wrap:anywhere} .name{font-weight:700;line-height:1.3} .meta{font-size:var(--t1);color:var(--soft)}
  .price{font-size:var(--t3);font-weight:700;margin-top:4px} .price span,.price small{display:inline-block} .price small{font-size:var(--t1);font-weight:400;color:var(--soft);margin-right:8px;white-space:nowrap}
  .warn{font-size:var(--t1);color:#7d4300;font-weight:600} .bad{color:#a3201a;font-size:var(--t2)} .ok{color:var(--green);font-weight:700}
  .ask{margin-top:12px;padding:12px;border-radius:14px;background:var(--mint)} .ask p{font-weight:700;margin-bottom:8px} .chips{display:flex;flex-wrap:wrap;gap:8px}
  .chips button{min-height:44px;padding:6px 16px;border:1.5px solid var(--green);border-radius:22px;background:#fff;color:var(--green);font-weight:600;text-align:right;transition:background .15s}
  .chips button:hover:not(:disabled,[aria-pressed=true]){background:#d2e6da} .chips button[aria-pressed=true]{background:var(--green);color:#fff}
  .ctl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:12px} .step{display:flex;align-items:center;border:1px solid var(--edge);border-radius:14px}
  .step button{border:0;background:none;width:var(--tap);height:var(--tap);font-size:calc(24px*var(--fs));line-height:1;color:var(--green);border-radius:13px} .step button:hover{background:var(--mint)} .step b{min-width:4.4em;text-align:center}
  .alts{margin-top:10px;border:1px solid var(--line);border-radius:14px;max-height:calc(300px*var(--fs));overflow:auto}
  .alts button{display:flex;gap:10px;align-items:center;width:100%;min-height:52px;text-align:right;background:none;border:0;border-bottom:1px solid var(--line);padding:8px 10px}
  .alts button:hover,.alts button[aria-pressed=true]{background:var(--mint)} .alts img{width:44px;height:44px} .alts .p{font-weight:700;white-space:nowrap} .alts :focus-visible{outline-offset:-3px}
  .sum{display:flex;justify-content:space-between;flex-wrap:wrap;gap:0 12px;font-weight:700;font-size:var(--t3)} .sum.best{color:var(--green)} .small{font-size:var(--t1);color:var(--soft);margin:2px 0 10px}
  .done{font-size:var(--t4);font-weight:700}
  .panel.app{inset:0;width:auto;box-shadow:none;animation:none} .app .top,.app .sizes,.app main>*,.app footer>*{width:100%;max-width:calc(680px*var(--fs));margin-left:auto;margin-right:auto} .app main>textarea,.app main>.link{display:block} .app main>.link{text-align:right} .app .x{display:none}
  .login{background:#fff;border:2px solid var(--green);border-radius:18px;padding:18px;margin-bottom:20px} .login .big{font-size:var(--t4)} .login p{margin-bottom:12px} .state{color:var(--green);font-weight:700;margin-bottom:16px}
  .load{text-align:center;padding:28px 12px 24px} .load .big{font-size:var(--t4);margin:18px 0 4px} .load .now{color:var(--soft);min-height:1.5em;overflow-wrap:anywhere}
  .ring{width:72px;height:72px;margin:0 auto;border:7px solid #cfe0d6;border-top-color:var(--green);border-radius:50%;animation:spin .9s linear infinite}
  .bar{height:12px;margin-top:16px;border-radius:6px;background:#cfe0d6;overflow:hidden} .bar i{display:block;height:100%;width:0;border-radius:6px;background:var(--green);transition:width .3s}
  @keyframes spin{to{transform:rotate(1turn)}} @keyframes slide{from{transform:translateX(40px);opacity:0}} @keyframes rise{from{transform:translateY(8px);opacity:0}} @keyframes pulse{50%{opacity:.35}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

  const main = h('main'), footer = h('footer');
  const title = h('h2', { tabIndex: -1 }, 'סל אוטומטי');
  const sizes = ['רגיל', 'גדול', 'גדול מאוד'].map((name, i) => h('button', { onclick: () => { resize(i); store.set('size', i); } }, name));
  const panel = h('section', { className: app ? 'panel app' : 'panel', hidden: !app, role: app ? 'main' : 'dialog', 'aria-label': 'סל אוטומטי', 'data-size': '0' },
    h('header', {}, h('div', { className: 'top' }, title, h('button', { className: 'x', 'aria-label': 'סגירה', onclick: () => toggle(false) }, '×')),
      h('div', { className: 'sizes', role: 'group', 'aria-label': 'גודל הכתב' }, sizes)), main, footer);
  const tab = h('button', { className: 'tab', hidden: app, onclick: () => toggle(true) }, 'סל אוטומטי');
  root.append(h('style', {}, CSS), tab, panel);
  document.documentElement.append(host);
  function resize(i) { panel.dataset.size = i; sizes.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); }
  resize(0); store.get('size').then((i) => { if (sizes[i]) resize(i); });

  // קיצורי המקלדת של האתר לא צריכים לתפוס הקלדה בפאנל
  for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => { if (e.key !== 'Escape') e.stopPropagation(); else if (t === 'keydown' && !panel.hidden) toggle(false); });
  function toggle(on = panel.hidden) {
    if (app) return;
    panel.hidden = !on; tab.hidden = on;
    if (on) title.focus({ preventScroll: true }); else { stopVoice(); tab.focus({ preventScroll: true }); }
  }
  const view = (m, f) => {
    stopVoice(); main.replaceChildren(...m); footer.replaceChildren(...f); main.scrollTop = 0;
    if (!panel.hidden && document.activeElement === document.body) title.focus({ preventScroll: true });   // הכפתור שנלחץ נעלם עם המסך הקודם
  };

  // לואדר: גלגל, כותרת, מה קורה עכשיו ופס התקדמות
  function loader(heading) {
    const now = h('p', { className: 'now' }), fillBar = h('i'), bar = h('div', { className: 'bar', role: 'progressbar', 'aria-label': heading, 'aria-valuemin': '0', 'aria-valuemax': '100' }, fillBar);
    const el = h('div', { className: 'load' }, h('div', { className: 'ring' }), h('p', { className: 'big' }, heading), now, bar);
    const set = (done, all, label) => { const p = Math.round(done / all * 100); fillBar.style.width = p + '%'; bar.setAttribute('aria-valuenow', String(p)); now.textContent = label; };
    set(0, 1, ''); return { el, set };
  }

  // ---- קלט קולי ----
  let voice = null;
  function stopVoice() { voice?.stop(); }
  const VOICE_ERR = {
    'not-allowed': 'הגישה למיקרופון חסומה. אפשר להתיר אותה בסמל שליד כתובת האתר, או להקליד.',
    'service-not-allowed': 'הדפדפן או האתר חוסמים הקלטה כאן. אפשר להקליד את הרשימה.',
    'audio-capture': 'לא נמצא מיקרופון.',
    'network': 'אין חיבור לשירות זיהוי הדיבור. נסו שוב.',
    'no-speech': 'לא שמעתי כלום. לחצו ונסו שוב.',
    'language-not-supported': 'הדפדפן לא תומך בזיהוי דיבור בעברית.'
  };
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  function voiceInput(ta) {
    if (Sal.native) return [h('p', { className: 'hint' }, 'אפשר גם להקריא: לוחצים על המיקרופון שבמקלדת.')];
    const Rec = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
    const text = h('span'), heard = h('p', { className: 'heard', role: 'status' });
    const btn = h('button', { className: 'mic', onclick: () => (voice ? stopVoice() : start()) });
    btn.innerHTML = MIC; btn.append(text);
    const paint = (on) => { btn.setAttribute('aria-pressed', String(on)); text.textContent = on ? 'מקשיב… לחצו לסיום' : 'הקראת הרשימה בקול'; };
    const say = (s, bad) => { heard.className = bad ? 'heard bad' : 'heard'; heard.textContent = s; };
    paint(false);
    function start() {
      if (!Rec) { say('הדפדפן הזה לא תומך בזיהוי דיבור. אפשר להקליד את הרשימה.', true); return; }
      const rec = new Rec(); let failed = false;
      Object.assign(rec, { lang: 'he-IL', continuous: true, interimResults: true });
      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const said = e.results[i][0].transcript.trim();
          if (!e.results[i].isFinal) { interim += said + ' '; continue; }
          // כל משפט עד הפסקה בדיבור הוא שורה חדשה. "פסיק" בקול מפריד מוצרים.
          const line = said.replace(/\s*(?:^|\s)פסיק(?=\s|$)\s*/g, ', ').replace(/^[,\s]+|[,\s]+$/g, '');
          if (line) { ta.value = [ta.value.trimEnd(), line].filter(Boolean).join('\n'); ta.scrollTop = ta.scrollHeight; store.set('list', ta.value); }
        }
        say(interim.trim());
      };
      rec.onerror = (e) => { if (e.error === 'aborted') return; failed = true; say(VOICE_ERR[e.error] ?? 'ההקלטה נכשלה. נסו שוב.', true); };
      rec.onend = () => { if (voice === rec) voice = null; paint(false); if (!failed) say(''); };
      try { rec.start(); voice = rec; paint(true); say('עצרו לרגע בין מוצר למוצר.'); } catch { say('ההקלטה נכשלה. נסו שוב.', true); }
    }
    return [btn, heard, h('p', { className: 'hint' }, 'הדיבור מומר לטקסט בשירות של הדפדפן. ההקלטה מתחילה רק בלחיצה.')];
  }

  // ---- מסך 1: הרשימה ----
  let rows = [], mem = {}, cheapest = false;

  async function find(item, query, code) {
    return rank({ ...item, query }, await chain.search(query), { cheap: cheapest, remembered: code });
  }
  const save = (r) => { if (r.joined) return; remember(mem, r.item.query, r.pick?.code, r.search); return store.set(MEM, mem); };

  async function lookup(item) {
    const known = recall(mem, item.query);
    try {
      let search = known?.query ?? item.query, options = await find(item, search, known?.code);
      if (!options.length && search !== item.query) { search = item.query; options = await find(item, search); }
      const pick = options[0] ?? null, learned = !!pick && pick.code === known?.code;
      return { item, search, options, pick, learned, on: !!pick?.inStock && (pick.sure || learned), ...(pick ? quantity(item, pick) : {}) };
    } catch (e) { return { item, search: item.query, options: [], pick: null, on: false, error: e.message }; }
  }

  // באפליקציה: קודם נכנסים לחשבון, בדף של הרשת עצמה. כאן לא מבקשים ולא רואים סיסמה.
  let gate = null, checking = false;
  async function checkLogin() {
    if (!gate || checking) return;
    const g = gate, box = g.box; checking = true;
    let inside = false, error = null;
    try { inside = await chain.loggedIn(); } catch (e) { error = e.message; }
    checking = false;
    if (g !== gate) { checkLogin(); return; }
    if (g.busy) return;
    g.go.disabled = !inside;
    box.replaceChildren(inside ? h('p', { className: 'state' }, `✓ מחוברים לחשבון ב${chain.name}`)
      : h('div', { className: 'login' }, h('p', { className: 'big' }, error ? 'לא הצלחתי לבדוק את החיבור' : `קודם נכנסים לחשבון ב${chain.name}`),
        h('p', {}, error ?? `הכניסה היא בדף של ${chain.name}. הסיסמה לא עוברת דרך האפליקציה ולא נשמרת בה.`),
        error ? h('button', { className: 'go', onclick: checkLogin }, 'נסו שוב') : h('button', { className: 'go', onclick: () => chain.login(checkLogin) }, `כניסה לחשבון ${chain.name}`)));
  }
  if (app) document.addEventListener('visibilitychange', () => { if (!document.hidden) checkLogin(); });

  async function compose(notice) {
    Sal.back = null;
    const chosen = (await store.get('chains')) ?? [chain.id];
    const boxes = Sal.registry.map((c) => [c, h('input', { type: 'checkbox', checked: c.ready && chosen.includes(c.id), disabled: !c.ready })]);
    const ta = h('textarea', { id: 'l', value: (await store.get('list')) ?? '', placeholder: 'פתיתים\n2 חלב 3%\nירקות (מלפפון, עגבנייה, פלפל)' });
    const cheap = h('input', { type: 'checkbox', checked: !!(await store.get('cheap')) });
    const msg = h('p', { className: 'bad', role: 'alert' });
    const go = h('button', { className: 'go', onclick: run }, 'מצא מוצרים');
    async function run() {
      stopVoice(); msg.textContent = '';
      const items = parse(ta.value), ids = boxes.filter(([, b]) => b.checked).map(([c]) => c.id);
      if (!ids.length) { msg.textContent = 'בחרו לפחות רשת אחת.'; return; }
      if (!items.length) { msg.textContent = 'כתבו לפחות מוצר אחד.'; ta.focus(); return; }
      go.disabled = true; if (gate) gate.busy = true; cheapest = cheap.checked;
      await store.set('list', ta.value); await store.set('cheap', cheapest); await store.set('chains', ids);
      const load = loader(`מחפש ב${chain.name}…`);
      let done = 0; const tick = () => load.set(done, items.length, `${done} מתוך ${items.length} מוצרים`); tick();
      view([load.el], []);
      mem = (await store.get(MEM)) ?? {};
      const out = Array(items.length), queue = items.entries();
      await Promise.all([1, 2, 3].map(async () => { for (const [i, item] of queue) { out[i] = await lookup(item); done++; tick(); } }));
      gate = null; rows = merge(out); review();
    }
    const box = h('div', { role: 'status' }, h('p', { className: 'hint' }, `בודק חיבור ל${chain.name}…`));
    if (typeof notice === 'string') msg.textContent = notice;
    view([app && box,
      h('fieldset', {}, h('legend', {}, 'איפה קונים?'), h('div', { className: 'chains' },
        boxes.map(([c, b]) => h('label', { className: c.ready ? 'ready' : '' }, b, c.name, !c.ready && h('small', {}, '(בקרוב)'))))),
      h('label', { className: 'big', htmlFor: 'l' }, 'מה קונים?'), ta, ...voiceInput(ta),
      h('p', { className: 'hint' }, 'שורה לכל מוצר, או מופרד בפסיקים. אפשר לכתוב כמות: "2 חלב", "חצי קילו עגבניות".'),
      h('label', { className: 'opt' }, cheap, 'להעדיף את הזול ביותר לפי מחיר ליחידת מידה')].filter(Boolean), [msg, go]);
    if (app) { go.disabled = true; gate = { box, go }; checkLogin(); }
  }

  // אותו מוצר פעמיים ברשימה: מאחדים, כי האתר דורס כמות קודמת.
  // במשקל וגם ביחידות אי אפשר לאחד, ולכן רק הראשון נשאר מסומן.
  function merge(list) {
    const out = [];
    for (const r of list) {
      const twin = r.pick && r.on && out.find((o) => o.on && o.pick?.code === r.pick.code);
      if (twin && twin.method === r.method) { twin.qty = +(twin.qty + r.qty).toFixed(3); twin.item = { ...twin.item, query: `${twin.item.query} + ${r.item.query}` }; twin.joined = true; continue; }
      if (twin) r.on = false;
      out.push(r);
    }
    return out;
  }

  // ---- מסך 2: בדיקת ההצעה ----
  const kg = (r) => r.method === 'BY_WEIGHT';
  const amount = (r) => `${r.qty} ${kg(r) ? 'ק"ג' : "יח'"}`;
  const priceText = (p) => p.price == null ? '' : money(p.price) + (p.method === 'BY_UNIT' ? '' : ' לק"ג');
  const perUnit = (p) => p.ppu > 0 && p.ppuBase && p.method === 'BY_UNIT' ? `${money(p.ppu)} ל-${p.ppuBase}` : '';
  const twinOf = (r) => r.pick && rows.find((o) => o !== r && o.on && o.pick?.code === r.pick.code);

  function review() {
    Sal.back = () => { compose(); return true; };
    const list = h('ul'), foot = h('div'), draws = [];
    const total = () => {
      const on = rows.filter((r) => r.on), busy = rows.some((r) => r.busy), baskets = compare([{ id: chain.id, name: chain.name, rows }]);
      const unpriced = baskets.find((b) => b.id === chain.id).unpriced;
      foot.replaceChildren(
        h('div', { role: 'status' }, baskets.map((b) => h('div', { className: 'sum' + (b.diff === 0 ? ' best' : '') }, h('span', {}, `סכום משוער ב${b.name}`),
          h('span', {}, money(b.sum) + (b.diff == null ? '' : b.diff ? ` (+${money(b.diff)})` : ' (הזול ביותר)'))))),
        h('p', { className: 'small' }, (unpriced === 1 ? 'לא כולל מוצר אחד שמחירו נקבע בשקילה. ' : unpriced ? `לא כולל ${unpriced} מוצרים שמחירם נקבע בשקילה. ` : '') + 'לפני מבצעים ומשלוח.'),
        h('button', { className: 'go', disabled: !on.length || busy, onclick: fill }, busy ? 'מעדכן…' : on.length === 1 ? 'הוסף מוצר אחד לסל' : `הוסף ${on.length} מוצרים לסל`));
    };
    const refresh = () => { draws.forEach((d) => d()); total(); };

    rows.forEach((r) => {
      const li = h('li'); let open = false;
      const mark = (on) => { r.on = on; if (on) { const t = twinOf(r); if (t) t.on = false; } };
      const choose = (p, on) => {
        const old = { qty: r.qty, method: r.method };
        Object.assign(r, { note: null, pick: p, learned: false }, r.joined ? { qty: 1, method: p.method } : quantity(r.item, p));
        if (r.touched && old.method === r.method && step(p, r.method) === 1) r.qty = Math.ceil(old.qty);
        mark(on); open = false; save(r);
      };
      const refine = async (query) => {
        r.busy = true; r.error = null; refresh();
        try {
          const options = await find(r.item, query);
          if (!options.length) throw new Error('לא נמצאו מוצרים כאלה. נסו אפשרות אחרת.');
          r.search = query; r.options = options; r.chosen = false; choose(options[0], options[0].sure);
        } catch (e) { r.error = e.message; }
        r.busy = false; refresh();
      };
      const question = () => {
        if (r.joined) return null;
        const rule = ask(r.item.query);
        if (rule) return h('div', { className: 'ask', role: 'group', 'aria-label': rule.question }, h('p', {}, rule.question),
          h('div', { className: 'chips' }, rule.options.map((o) => h('button', { 'data-k': 'c' + o.label, disabled: r.busy, 'aria-pressed': String(r.search === o.query), onclick: () => refine(o.query) }, o.label))));
        const top = r.options.filter((o) => o.inStock).slice(0, 3);
        if (!r.pick || r.pick.sure || r.chosen || r.learned || top.length < 2) return null;
        return h('div', { className: 'ask', role: 'group', 'aria-label': 'למה התכוונתם?' }, h('p', {}, 'למה התכוונתם?'),
          h('div', { className: 'chips' }, top.map((o) => h('button', { onclick: () => { r.chosen = true; choose(o, true); refresh(); } }, o.name))));
      };
      const draw = () => {
        const p = r.pick, focus = li.contains(root.activeElement) ? root.activeElement.dataset.k : null;
        li.className = 'row' + (r.on ? ' on' : '');
        const err = r.error && h('div', { className: 'bad', role: 'alert' }, r.error);
        if (!p) li.replaceChildren(...[h('div', { className: 'name' }, r.item.query), err || h('div', { className: 'bad' }, 'לא נמצא באתר. נסו ניסוח אחר.'), question()].filter(Boolean));
        else {
          const inc = step(p, r.method), set = (q) => { if (q > 1e-6) { r.qty = +q.toFixed(3); r.touched = true; draw(); total(); } };
          const both = p.sellBy?.includes('BY_WEIGHT') && p.sellBy.includes('BY_UNIT');
          li.replaceChildren(...[
            h('div', { className: 'asked' }, `ביקשת: ${r.item.query}`),
            h('div', { className: 'line' },
              h('input', { type: 'checkbox', 'data-k': 'on', checked: r.on, 'aria-label': `להוסיף ${p.name}`, onchange: (e) => { mark(e.target.checked); refresh(); } }),
              p.image && h('img', { src: p.image, alt: '' }),
              h('div', { className: 'body' }, h('div', { className: 'name' }, p.name),
                h('div', { className: 'meta' }, [p.brand, p.method === 'BY_WEIGHT' ? '' : p.unit].filter(Boolean).join(' · ')),
                h('div', { className: 'price' }, h('span', {}, priceText(p)), perUnit(p) && h('small', {}, perUnit(p))),
                r.learned && h('div', { className: 'meta' }, 'לפי הבחירה הקודמת שלכם'),
                !p.inStock && h('div', { className: 'warn' }, 'חסר במלאי'),
                !p.sure && p.inStock && !r.chosen && !r.learned && h('div', { className: 'warn' }, 'לא בטוח שזה המוצר. סמנו אם כן, או החליפו.'),
                !r.on && twinOf(r) && h('div', { className: 'warn' }, 'אותו מוצר כבר מסומן בשורה אחרת. אפשר להגדיל שם את הכמות.'),
                r.note && h('div', { className: 'meta' }, r.note),
                p.inCart != null && h('div', { className: 'warn' }, `כבר בסל (${p.inCart}). הכמות תוחלף בזו שכאן.`))),
            err, question(),
            h('div', { className: 'ctl' },
              h('div', { className: 'step' }, h('button', { 'data-k': '-', 'aria-label': `פחות ${p.name}`, onclick: () => set(r.qty - inc) }, '−'), h('b', {}, amount(r)), h('button', { 'data-k': '+', 'aria-label': `יותר ${p.name}`, onclick: () => set(r.qty + inc) }, '+')),
              both && h('button', { className: 'link', 'data-k': 'm', onclick: () => { r.method = kg(r) ? 'BY_UNIT' : 'BY_WEIGHT'; r.qty = kg(r) ? Math.max(1, step(p, r.method)) : 3; r.note = null; draw(); total(); } }, kg(r) ? 'לפי יחידות' : 'לפי משקל'),
              r.options.length > 1 && h('button', { className: 'link', 'data-k': 'alt', 'aria-expanded': String(open), onclick: () => { open = !open; draw(); } }, open ? 'סגור' : 'החלף')),
            open && h('div', { className: 'alts' }, r.options.map((o) => h('button', { 'aria-pressed': String(o === p), onclick: () => { r.chosen = true; choose(o, true); refresh(); li.querySelector('[data-k=alt]')?.focus(); } },
              o.image && h('img', { src: o.image, alt: '', loading: 'lazy' }), h('div', { className: 'body' }, h('div', {}, o.name), h('div', { className: 'meta' }, [o.brand, o.unit, !o.inStock && 'חסר במלאי'].filter(Boolean).join(' · '))), h('span', { className: 'p' }, priceText(o)))))
          ].filter(Boolean));
        }
        if (focus) [...li.querySelectorAll('[data-k]')].find((e) => e.dataset.k === focus)?.focus({ preventScroll: true });
      };
      draws.push(draw); list.append(li);
    });
    refresh();
    view([h('button', { className: 'link', onclick: compose }, 'חזרה לעריכת הרשימה'), list], [foot]);
  }

  // ---- מסך 3: הוספה לסל וסיום ----
  async function fill() {
    Sal.back = null;
    const todo = rows.filter((r) => r.on && r.pick), list = h('ul'), foot = h('div', { role: 'status' });
    const load = loader(`ממלא את הסל ב${chain.name}…`);
    view([load.el, list], [foot]); let ok = 0;
    if (app) {   // גם מרענן את האסימון של האתר לפני ההוספה
      load.set(0, 1, 'בודק חיבור לחשבון…');
      try { if (!(await chain.loggedIn())) return compose('החיבור לחשבון נותק. היכנסו שוב ונסו שנית.'); }
      catch (e) { load.el.remove(); foot.replaceChildren(h('p', { className: 'bad' }, e.message), h('button', { className: 'go', onclick: review }, 'חזרה לרשימה')); return; }
    }
    for (const [i, r] of todo.entries()) {
      load.set(i, todo.length, `${i + 1} מתוך ${todo.length}: ${r.pick.name}`);
      foot.textContent = `מוסיף ${i + 1} מתוך ${todo.length}. ${Sal.native ? 'השאירו את האפליקציה פתוחה.' : 'אפשר לעבור ללשונית אחרת, אבל לא לסגור את זו.'}`;
      const st = h('span', { className: 'meta' }, 'מוסיף…');
      list.append(h('li', { className: 'row' }, h('div', { className: 'name' }, r.pick.name), h('div', { className: 'meta' }, amount(r)), st));
      st.scrollIntoView({ block: 'nearest' });
      try {
        await chain.add(r.pick.code, r.method, r.qty);
        ok++; st.className = 'ok'; st.textContent = '✓ בסל';
        await save(r);
      } catch (e) { st.className = 'bad'; st.textContent = e.message; }
    }
    load.el.remove();
    // הקישור רק מוביל לדף הסיכום. התוסף לא לוחץ שם על כלום: הזמנה ותשלום הם של המשתמש בלבד.
    foot.replaceChildren(...[h('p', { className: 'done' }, `${ok} מתוך ${todo.length} מוצרים נכנסו לסל`),
      h('p', { className: 'small' }, 'את ההזמנה והתשלום משלימים באתר. בפעם הבאה אציע קודם את המוצרים שבחרתם.'),
      ok > 0 && chain.openCheckout && h('button', { className: 'go', onclick: chain.openCheckout }, 'מעבר לתשלום באתר'),
      ok > 0 && !chain.openCheckout && chain.checkoutUrl && h('a', { className: 'go', href: chain.checkoutUrl, target: app ? '_blank' : null }, 'מעבר לתשלום באתר'),
      !app && h('button', { className: 'go alt', onclick: () => location.reload() }, 'הצג את הסל'),
      h('button', { className: 'link', onclick: compose }, 'רשימה חדשה')].filter(Boolean));
  }

  compose();
  if (location.hash === '#sal') toggle(true);
})();
