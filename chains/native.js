// באפליקציית הטלפון: אותו ממשק של מתאם, והפעולות רצות בחלון דפדפן פנימי של אתר הרשת.
// SaverNative (MainActivity.java) נותן רק: eval, load, show, hide. SHOP_JS הוא קוד המתאם, נכנס בזמן הבנייה.
(() => {
  const Sal = globalThis.Sal, N = globalThis.SaverNative, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pending = new Map(); let seq = 0, shown = false;
  globalThis.__saver = (id, value) => { pending.get(id)?.(value); pending.delete(id); };
  globalThis.__saverClosed = () => { shown = false; };
  globalThis.__saverBack = () => !!Sal.back?.();
  const run = (js) => new Promise((done, fail) => {
    const id = ++seq; pending.set(id, done); N.eval(id, js);
    setTimeout(() => { if (pending.delete(id)) fail(new Error('אין תשובה מהאתר')); }, 10000);
  });
  function native({ id, name, origin, path, loginUrl, checkoutUrl }) {
    const where = async () => { const [o, p, s] = String(await run("location.origin+'\\n'+location.pathname+'\\n'+document.readyState")).split('\n'); return { on: o === origin && p.startsWith(path), login: p.includes('/login'), ready: s !== 'loading' }; };
    let opening = null;
    async function open() {
      let w = await where().catch(() => ({}));
      if (!w.on) N.load(origin + path);
      for (let i = 0; i < 150; i++) { if (w.on && w.ready) return; await wait(200); w = await where().catch(() => ({})); }
      throw new Error(`אתר ${name} לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.`);
    }
    const ready = () => (opening ??= open().finally(() => { opening = null; }));
    async function once(method, args) {
      await ready();
      const key = `${Date.now()}_${++seq}`, K = JSON.stringify(key);
      await run(`(()=>{const s=window.__sal??=({chain:(()=>{const globalThis={Sal:{}};${SHOP_JS}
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
      shown = true; N.load(loginUrl); N.show(`כניסה לחשבון ${name}`);
      await wait(1500);
      while (shown) {
        try { const w = await where(); if (shown && w.on && w.ready && !w.login && await loggedIn()) { if (shown) { shown = false; N.hide(); } break; } } catch { /* הדף באמצע טעינה */ }
        await wait(1200);
      }
      done();
    }
    // פותח את דף הסיכום מול המשתמש. מכאן והלאה רק המשתמש פועל.
    const openCheckout = () => { shown = true; N.load(checkoutUrl); N.show(`הסל שלך ב${name}`); };
    return { id, name, checkoutUrl, openCheckout, login, loggedIn, search: (...a) => call('search', ...a), add: (...a) => call('add', ...a) };
  }
  const S = 'https://www.shufersal.co.il';
  Sal.chains.shufersal = native({ id: 'shufersal', name: 'שופרסל', origin: S, path: '/online/', loginUrl: `${S}/online/he/login`, checkoutUrl: `${S}/online/he/cart/cartsummary` });
  Sal.app = Sal.native = true;
})();
