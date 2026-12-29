// באפליקציית הטלפון: אותו ממשק של מתאם, והפעולות רצות בחלון דפדפן פנימי של אתר הרשת, אחד לכל רשת.
// SaverNative (MainActivity.java) נותן: eval, load, show, hide, fetchPage, shared, device, crashes, share, copy. SHOP_JS הוא קוד המתאמים ו-PAGE_JS הוא chains/page.js, נכנסים בזמן הבנייה.
(() => {
  const Sal = globalThis.Sal, N = globalThis.SaverNative, { fail } = Sal.site, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pending = new Map(); let seq = 0, shown = null;
  globalThis.__saver = (id, value) => { pending.get(id)?.(value); pending.delete(id); };
  globalThis.__saverClosed = () => { if (shown) Sal.log.step('page', { kind: 'closed', store: shown }); shown = null; };
  globalThis.__saverFault = (step, data) => Sal.log.fault(step, data);   // תקלה שרק אנדרואיד רואה, למשל 403 על הדף עצמו
  globalThis.__saverBack = () => !!Sal.back?.();
  const ask = (send, ms = 10000) => new Promise((done, no) => {
    const id = ++seq; pending.set(id, done); send(id);
    setTimeout(() => { if (pending.delete(id)) no(fail('אין תשובה מהאתר', { kind: 'timeout', ms })); }, ms);
  });
  const show = (id, title) => { shown = id; Sal.log.step('page', { kind: 'open', store: id }); N.show(id, title); };
  /** @param {{ id: string, name: string, origin: string, home: string, loginUrl?: string, checkoutUrl?: string, needsLogin?: boolean, ownCart?: boolean }} shop */
  function native({ id, name, origin, home, loginUrl, checkoutUrl, needsLogin, ownCart }) {
    const run = (js) => ask((n) => N.eval(id, n, js));
    const where = async () => { const [o, p, s] = String(await run("location.origin+'\\n'+location.pathname+'\\n'+document.readyState")).split('\n'); return { on: o === origin && p.startsWith(home), login: p.includes('/login'), ready: s !== 'loading' }; };
    let opening = null;
    // איזה דף נטען במקום האתר, במילה אחת. הטקסט של הדף לא יוצא ממנו.
    const look = () => run(`(()=>{const globalThis={Sal:{}};${PAGE_JS}\nreturn globalThis.Sal.site.look(document.documentElement.outerHTML,location.pathname)})()`).catch(() => null);
    async function open() {
      const t0 = Date.now(); let w = await where().catch(() => ({ on: false, login: false, ready: false }));
      if (!w.on) N.load(id, origin + home);
      for (let i = 0; i < 150; i++) { if (w.on && w.ready) return; await wait(200); w = await where().catch(() => ({ on: false, login: false, ready: false })); }
      throw fail(`אתר ${name} לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.`, { kind: 'load', ms: Date.now() - t0, onSite: !!w.on, ready: !!w.ready, page: await look() });
    }
    const ready = () => (opening ??= open().finally(() => { opening = null; }));
    async function once(method, args) {
      await ready();
      const K = JSON.stringify(`${Date.now()}_${++seq}`);
      await run(`(()=>{const s=window.__sal??=(()=>{const notes=[],globalThis={Sal:{note:(x)=>notes.push(x)}};${PAGE_JS}\n${SHOP_JS[id]}
return {chain:globalThis.Sal.chains[${JSON.stringify(id)}],out:{},notes}})();s.chain[${JSON.stringify(method)}](...${JSON.stringify(args)}).then(value=>{s.out[${K}]={ok:true,value,notes:s.notes.splice(0)}},e=>{s.out[${K}]={ok:false,error:e.message,info:e.info??{name:e.name},notes:s.notes.splice(0)}})})()`);
      for (let i = 0; i < 250; i++) {
        await wait(120);
        const r = JSON.parse(await run(`JSON.stringify(window.__sal?(window.__sal.out[${K}]??0):null)`));
        if (r === null) throw fail('הדף התחלף באמצע', { kind: 'replaced' });
        if (r) { run(`void delete window.__sal?.out[${K}]`).catch(() => {}); return r; }
      }
      throw fail('האתר לא ענה בזמן', { kind: 'timeout', ms: 30000 });
    }
    async function call(method, ...args) {
      let r;   // בטוח לחזור על הבקשה: הכמות בסל נקבעת, לא מתווספת
      try { r = await once(method, args); } catch (e) {
        await wait(500);
        try { r = await once(method, args); } catch (x) { x.info = { ...x.info, tries: 2 }; throw x; }
        Sal.log.fault(STEP[method] ?? 'page', { store: id, error: e, quiet: true });
      }
      for (const x of r.notes ?? []) Sal.log.fault(STEP[method] ?? 'page', { ...x, store: id, quiet: true });
      if (!r.ok) throw fail(r.error, r.info ?? {});
      return r.value;
    }
    const loggedIn = () => call('loggedIn');
    async function login(done) {
      if (shown) return;
      const t0 = Date.now(); let last = null, in_ = false;
      N.load(id, loginUrl ?? origin + home); show(id, `כניסה לחשבון ${name}`);
      await wait(1500);
      if (!loginUrl) await call('askLogin').catch((e) => Sal.log.fault('login', { store: id, error: e }));
      while (shown === id) {
        try { const w = await where(); if (shown && w.on && w.ready && !w.login && await loggedIn()) { in_ = true; if (shown) { shown = null; N.hide(); } break; } last = null; } catch (e) { last = e; /* הדף באמצע טעינה */ }
        await wait(1200);
      }
      done({ ...last?.info, ms: Date.now() - t0, seen: in_, checkFailed: !!last });   // seen: האתר אישר שנכנסו. אחרת המשתמש סגר את הדף
    }
    // פותח את דף התשלום מול המשתמש. מכאן והלאה רק המשתמש פועל, ואפשר לחזור לאפליקציה בכל רגע.
    async function openCheckout() {
      if (ownCart) {   // הסל נפתח בדף הבית של האתר, והאתר עצמו מבקש כניסה כשלוחצים שם על תשלום
        Sal.log.step('checkout', { kind: 'start', store: id });
        await call('showCart').catch((e) => Sal.log.fault('checkout', { store: id, error: e }));
        N.load(id, origin + home); show(id, `הסל שלך ב${name}`); await wait(1500);
        if (await call('showCart').catch((e) => { Sal.log.fault('checkout', { store: id, error: e }); return false; }) && shown === id) N.load(id, origin + home);   // הדף מחק את מספר הסל כשנסגר
        return;
      }
      const guest = !needsLogin && !(await loggedIn().catch((e) => { Sal.log.fault('checkout', { store: id, error: e }); return false; }));
      Sal.log.step('checkout', { kind: 'start', store: id, guest });
      N.load(id, guest ? origin + home : checkoutUrl); show(id, `הסל שלך ב${name}`);
      if (guest) { await wait(1200); await call('askLogin', true).catch((e) => Sal.log.fault('checkout', { store: id, error: e })); }
    }
    // יציאה: מוחקת את העוגיות והאחסון של אתר הרשת במכשיר, ובודקת מול האתר שזה הצליח.
    async function logout() { N.signOut(id); await wait(800); return !(await loggedIn()); }
    const shop = { id, name, needsLogin, checkoutUrl, openCheckout, search: (...a) => call('search', ...a), byBarcode: (...a) => call('byBarcode', ...a), add: (...a) => call('add', ...a), cart: (...a) => call('cart', ...a), ...(!ownCart && { bill: () => call('bill') }) };
    return ownCart ? shop : { ...shop, login, loggedIn, logout };
  }
  const STEP = { search: 'search', byBarcode: 'search', showCart: 'checkout', bill: 'checkout', add: 'fill', cart: 'fill', loggedIn: 'login', askLogin: 'login' };
  const S = 'https://www.shufersal.co.il', R = 'https://www.rami-levy.co.il';
  Sal.chains.shufersal = native({ id: 'shufersal', name: 'שופרסל', origin: S, home: '/online/', needsLogin: true, loginUrl: `${S}/online/he/login`, checkoutUrl: `${S}/online/he/cart/cartsummary` });
  // סל אורח ברמי לוי נשמר ומתמזג לחשבון בכניסה, ולכן נכנסים רק בתשלום
  Sal.chains.ramilevy = native({ id: 'ramilevy', name: 'רמי לוי', origin: R, home: '/he', needsLogin: false, checkoutUrl: `${R}/he/dashboard/checkout` });
  for (const s of Object.values(Sal.selfpoint.SHOPS)) Sal.chains[s.id] = native({ ...s, home: '/', needsLogin: false, ownCart: true });
  Sal.fetchPage = async (url) => { const r = await ask((n) => N.fetchPage(n, url), 30000); if (r?.error || !r?.html) throw fail('לא הצלחתי לפתוח את הקישור. בדקו אותו, או הדביקו כאן את רשימת המרכיבים.', { kind: { UnknownHostException: 'dns', SocketTimeoutException: 'timeout' }[r?.type] ?? (/^SSL/.test(r?.type) ? 'ssl' : r?.status ? 'http' : 'net'), status: r?.status, name: r?.type }); return r.html; };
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
  // יומן התקלות: פרטי המכשיר, קריסות מהפעם הקודמת, ושיתוף או העתקה של דיווח שהמשתמש ראה
  const read = (f, or) => { try { return JSON.parse(f()); } catch { return or; } };
  Sal.device = read(() => N.device(), {}); Sal.crashes = () => read(() => N.crashes(), []);
  Sal.openStore = (id,url) => { N.load(id,url); show(id,Sal.chains[id].name); };
  Sal.share = (text) => N.share(text); Sal.copy = async (text) => { N.copy(text); };
  Sal.app = Sal.native = true;
})();
