// באפליקציית הטלפון: אותו ממשק של מתאם, והפעולות רצות בחלון דפדפן פנימי של אתר הרשת, אחד לכל רשת.
// SaverNative (MainActivity.java) נותן: eval, load, show, hide, fetchPage, shared. SHOP_JS הוא קוד המתאמים, נכנס בזמן הבנייה.
(() => {
  const Sal = globalThis.Sal, N = globalThis.SaverNative, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pending = new Map(); let seq = 0, shown = null;
  globalThis.__saver = (id, value) => { pending.get(id)?.(value); pending.delete(id); };
  globalThis.__saverClosed = () => { shown = null; };
  globalThis.__saverBack = () => !!Sal.back?.();
  const ask = (send, ms = 10000) => new Promise((done, fail) => {
    const id = ++seq; pending.set(id, done); send(id);
    setTimeout(() => { if (pending.delete(id)) fail(new Error('אין תשובה מהאתר')); }, ms);
  });
  const show = (id, title) => { shown = id; N.show(id, title); };
  function native({ id, name, origin, home, loginUrl, checkoutUrl, needsLogin }) {
    const run = (js) => ask((n) => N.eval(id, n, js));
    const where = async () => { const [o, p, s] = String(await run("location.origin+'\\n'+location.pathname+'\\n'+document.readyState")).split('\n'); return { on: o === origin && p.startsWith(home), login: p.includes('/login'), ready: s !== 'loading' }; };
    let opening = null;
    async function open() {
      let w = await where().catch(() => ({}));
      if (!w.on) N.load(id, origin + home);
      for (let i = 0; i < 150; i++) { if (w.on && w.ready) return; await wait(200); w = await where().catch(() => ({})); }
      throw new Error(`אתר ${name} לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.`);
    }
    const ready = () => (opening ??= open().finally(() => { opening = null; }));
    async function once(method, args) {
      await ready();
      const K = JSON.stringify(`${Date.now()}_${++seq}`);
      await run(`(()=>{const s=window.__sal??=({chain:(()=>{const globalThis={Sal:{}};${SHOP_JS[id]}
return globalThis.Sal.chains[${JSON.stringify(id)}]})(),out:{}});s.chain[${JSON.stringify(method)}](...${JSON.stringify(args)}).then(value=>{s.out[${K}]={ok:true,value}},e=>{s.out[${K}]={ok:false,error:e.message}})})()`);
      for (let i = 0; i < 250; i++) {
        await wait(120);
        const r = JSON.parse(await run(`JSON.stringify(window.__sal?(window.__sal.out[${K}]??0):null)`));
        if (r === null) throw new Error('הדף התחלף באמצע');
        if (r) { run(`void delete window.__sal?.out[${K}]`).catch(() => {}); return r; }
      }
      throw new Error('האתר לא ענה בזמן');
    }
    async function call(method, ...args) {
      let r;   // בטוח לחזור על הבקשה: הכמות בסל נקבעת, לא מתווספת
      try { r = await once(method, args); } catch { await wait(500); r = await once(method, args); }
      if (!r.ok) throw new Error(r.error);
      return r.value;
    }
    const loggedIn = () => call('loggedIn');
    async function login(done) {
      if (shown) return;
      N.load(id, loginUrl ?? origin + home); show(id, `כניסה לחשבון ${name}`);
      await wait(1500);
      if (!loginUrl) await call('askLogin').catch(() => {});
      while (shown === id) {
        try { const w = await where(); if (shown && w.on && w.ready && !w.login && await loggedIn()) { if (shown) { shown = null; N.hide(); } break; } } catch { /* הדף באמצע טעינה */ }
        await wait(1200);
      }
      done();
    }
    // פותח את דף התשלום מול המשתמש. מכאן והלאה רק המשתמש פועל, ואפשר לחזור לאפליקציה בכל רגע.
    async function openCheckout() {
      const guest = !needsLogin && !(await loggedIn().catch(() => false));
      N.load(id, guest ? origin + home : checkoutUrl); show(id, `הסל שלך ב${name}`);
      if (guest) { await wait(1200); await call('askLogin', true).catch(() => {}); }
    }
    // יציאה: מוחקת את העוגיות והאחסון של אתר הרשת במכשיר, ובודקת מול האתר שזה הצליח.
    async function logout() { N.signOut(id); await wait(800); return !(await loggedIn()); }
    return { id, name, needsLogin, checkoutUrl, openCheckout, login, loggedIn, logout, search: (...a) => call('search', ...a), add: (...a) => call('add', ...a) };
  }
  const S = 'https://www.shufersal.co.il', R = 'https://www.rami-levy.co.il';
  Sal.chains.shufersal = native({ id: 'shufersal', name: 'שופרסל', origin: S, home: '/online/', needsLogin: true, loginUrl: `${S}/online/he/login`, checkoutUrl: `${S}/online/he/cart/cartsummary` });
  // סל אורח ברמי לוי נשמר ומתמזג לחשבון בכניסה, ולכן נכנסים רק בתשלום
  Sal.chains.ramilevy = native({ id: 'ramilevy', name: 'רמי לוי', origin: R, home: '/he', needsLogin: false, checkoutUrl: `${R}/he/dashboard/checkout` });
  Sal.fetchPage = async (url) => { const r = await ask((n) => N.fetchPage(n, url), 30000); if (r?.error || !r?.html) throw new Error('לא הצלחתי לפתוח את הקישור. בדקו אותו, או הדביקו כאן את רשימת המרכיבים.'); return r.html; };
  Sal.shared = () => N.shared() || null;
  // הקלטה: סיבוב אחד של שירות הדיבור בכל פעם. הקול לא עובר כאן, רק מילים (Voice.java).
  const turns = new Map(); let turn = 0;
  globalThis.__saverVoice = (e) => { const go = turns.get(e.turn); if (['final', 'error', 'left'].includes(e.type)) turns.delete(e.turn); go?.(e); };
  Sal.voice = {
    info: (lang) => ask((n) => N.voiceInfo(n, lang)), allow: () => ask((n) => N.voiceAllow(n), 6e5), settings: () => N.appSettings(),
    start(lang, onDevice, cb) { const id = ++turn; turns.set(id, cb); N.voiceStart(id, lang, onDevice); return { stop: () => N.voiceStop(id), cancel: () => { turns.delete(id); N.voiceCancel(id); } }; }
  };
  // תמונה: נלקחת באפליקציית המצלמה או הגלריה של הטלפון, נבדקת כאן במכשיר (Sight.java), ונמחקת ב-drop
  if (N.photo) Sal.camera = { take: (camera) => ask((n) => N.photo(n, camera), 36e5), waiting: () => ask((n) => N.photoWaiting(n)), look: () => ask((n) => N.photoLook(n), 12e4), drop: () => N.photoDrop() };
  Sal.app = Sal.native = true;
})();
