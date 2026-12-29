// בדף האפליקציה: אותו ממשק של מתאם, אבל כל פעולה מתבצעת בלשונית של אתר הרשת ברקע.
(() => {
  const Sal = globalThis.Sal, { fail } = Sal.site, STEP = { search: 'search', add: 'fill', loggedIn: 'login', bill: 'checkout' }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function remote({ id, name, home, match, loginUrl, checkoutUrl }) {
    let tabId = null, opening = null;
    const send = (tab, method, args = []) => chrome.tabs.sendMessage(tab, { sal: id, method, args });
    const alive = async (tab) => { try { return !!(await send(tab, 'ping'))?.ok; } catch { return false; } };
    async function connect() {
      if (tabId != null && await alive(tabId)) return tabId;
      for (const t of await chrome.tabs.query({ url: match })) if (await alive(t.id)) return (tabId = t.id);
      tabId = (await chrome.tabs.create({ url: home, active: false })).id;
      for (let i = 0; i < 100; i++) { await wait(250); if (await alive(tabId)) return tabId; }
      throw fail(`אתר ${name} לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.`, { kind: 'load', ms: 25000 });
    }
    const tab = () => (opening ??= connect().finally(() => { opening = null; }));
    async function call(method, ...args) {
      let r;
      // הלשונית יכולה להתחלף או להיסגר באמצע. בטוח לחזור על הבקשה: הכמות בסל נקבעת, לא מתווספת.
      for (let i = 0; ; i++) { try { r = await send(await tab(), method, args); if (r) break; throw fail('אין תשובה מהאתר', { kind: 'replaced', tries: i + 1 }); } catch (e) { if (i) throw e; Sal.log.fault(STEP[method], { store: id, error: e, quiet: true }); await wait(400); } }
      for (const x of r.notes ?? []) Sal.log.fault(STEP[method], { ...x, store: id, quiet: true });
      if (!r.ok) throw fail(r.error, r.info ?? {});
      return r.value;
    }
    // פותח את דף ההתחברות של הרשת. הסיסמה מוקלדת שם בלבד. אחרי כניסה מוצלחת חוזרים לאפליקציה.
    async function login(done) {
      const me = await chrome.tabs.getCurrent(), t = await chrome.tabs.create({ url: loginUrl });
      const stop = () => { chrome.tabs.onUpdated.removeListener(seen); chrome.tabs.onRemoved.removeListener(gone); };
      const gone = (i) => { if (i === t.id) { stop(); Sal.log.fault('login', { kind: 'unfinished', store: id }); } };
      const seen = async (i, info) => {
        if (i !== t.id || info.status !== 'complete') return;
        try { if (!(await call('loggedIn'))) return; } catch (e) { Sal.log.fault('login', { store: id, error: e, quiet: true }); return; }
        stop(); await chrome.tabs.update(me.id, { active: true }); done();
      };
      chrome.tabs.onUpdated.addListener(seen); chrome.tabs.onRemoved.addListener(gone);
    }
    return { id, name, needsLogin: true, checkoutUrl, login, search: (...a) => call('search', ...a), add: (...a) => call('add', ...a), loggedIn: () => call('loggedIn'), bill: () => call('bill') };
  }
  const S = 'https://www.shufersal.co.il/online/he';
  Sal.chains.shufersal = remote({ id: 'shufersal', name: 'שופרסל', home: `${S}/`, match: 'https://www.shufersal.co.il/online/*', loginUrl: `${S}/login`, checkoutUrl: `${S}/cart/cartsummary` });
  Sal.app = true;
})();
