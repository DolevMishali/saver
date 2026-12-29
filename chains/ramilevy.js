// מתאם לרמי לוי. רץ בתוך הדף של האתר עצמו (צריך את $nuxt), ולכן פעיל רק באפליקציית הטלפון.
(() => {
  const Sal = globalThis.Sal, { fail, ask, refused, json, look } = Sal.site, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const raw = new Map();                         // המוצר המלא, כפי שהסל של האתר דורש
  const asked = { get: (c) => { try { return sessionStorage.getItem('saver:' + c); } catch { return null; } }, set: (c, q) => { try { sessionStorage.setItem('saver:' + c, q); } catch { /* מלא */ } } };
  async function shop() {
    for (let i = 0; i < 80; i++) { if (window.$nuxt?.$store?.state?.cart) return window.$nuxt.$store; await wait(200); }
    throw fail('אתר רמי לוי לא נטען', { kind: 'no-app', page: look(document.documentElement?.outerHTML, location.href), nuxt: !!window.$nuxt });
  }
  const inCart = (s, code) => Object.values(s.state.cart.items ?? {}).find((i) => String(i.id) === code);

  function map(p, s, storeId) {
    const kilo = Number(p.prop?.by_kilo) === 1, each = p.prop?.by_kilo_content > 0;
    // נמכר ביחידות אבל נשקל: המחיר לק"ג, ולכן מחוץ לסכום המשוער
    const method = !kilo ? 'BY_UNIT' : each ? 'BY_PACKAGE' : 'BY_WEIGHT';
    // "תכולה: כ-1.5 קילו": כמה שוקלת בערך חבילה שנשקלת. נכתב ליד היחידה, כדי שכולם יקראו אותו משם. 1 יכול להיות גם "כן", ולכן לא סומכים עליו
    const own = p.gs?.Net_Content?.text ?? '', held = Number(p.prop?.by_kilo_content), grams = !each || held === 1 ? 0 : held >= 50 ? held : held <= 20 ? held * 1000 : 0, about = method === 'BY_PACKAGE' && grams >= 50 && !Sal.matcher.packSize(own) ? `כ-${grams >= 1000 ? `${+(grams / 1000).toFixed(2)} ק"ג` : `${Math.round(grams)} גרם`}` : '';
    const unit = [own, about].filter(Boolean).join(', '), rawPrice = p.price?.price, price = Number(rawPrice) > 0 && Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null, n = parseFloat(unit);
    const [mul, base] = /ליטר/.test(unit) ? [1, 'ליטר'] : /מ"?ל/.test(unit) ? [1000, 'ליטר'] : /ק"?ג/.test(unit) ? [.1, '100 גרם'] : /גרם/.test(unit) ? [100, '100 גרם'] : [0, ''];
    const shelf = String(p.group?.name ?? '').trim(), produce = /^(?:ירקות|פירות|עשבי תיבול|עלים ירוקים|פטריות)/.test(shelf) && !/יבש|קפוא|מוקפא|שימור|משומר|פיצוח/.test(shelf);
    return {
      code: String(p.id), barcode: method === 'BY_UNIT' && !produce ? Sal.barcode.norm(p.barcode) : null, name: p.name ?? '', description: '', brand: p.gs?.BrandName ?? '', unit, price, method,
      sellBy: [method], qtyStep: p.multiplication > 0 ? p.multiplication : null,
      ppu: method === 'BY_UNIT' && n > 0 && mul && price ? +(price / n * mul).toFixed(2) : 0, ppuBase: base,
      image: p.images?.small ? 'https://img.rami-levy.co.il' + p.images.small : '',
      inStock: !Array.isArray(p.available_in) || p.available_in.some((id) => String(id) === String(storeId)),
      produce, shelved: !!shelf, aisle: shelf ? [shelf] : [], ...(kilo && { clues: Object.fromEntries(Object.entries({ ...p.prop, multiplication: p.multiplication }).filter(([, v]) => ['number', 'string'].includes(typeof v) && v !== '' && String(v).length <= 40)) }), branch: String(storeId), stockKnown: Array.isArray(p.available_in),
      inCart: inCart(s, String(p.id))?.amount ?? null
    };
  }
  async function search(q) {
    const s = await shop(), store = s.getters['cart/getStoreId'] ?? 331;
    const r = await ask('/api/catalog?', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, store: String(store), aggs: 0 }) });
    if (!r.ok) throw await refused(r, `החיפוש נכשל (${r.status})`);
    const found = await json(r); if (!Array.isArray(found?.data)) throw fail('לא ניתן לקרוא את תוצאות החיפוש ברמי לוי', { kind: 'shape', status: r.status });
    return (found?.data ?? []).map((p) => { raw.set(String(p.id), p); asked.set(p.id, q); return map(p, s, +store); });
  }
  const byBarcode = async (barcode) => (await search(barcode)).filter((p) => p.barcode === barcode);
  const settle = async (s) => { await wait(250); for (let i = 0; s.state.cart.loadingCart; i++) { if (i > 80) throw fail('האתר לא ענה בזמן', { kind: 'timeout', cartLoading: true }); await wait(150); } };
  const isFee = (n) => /משלוח/.test(n ?? ''), held = (s) => Object.values(s.state.cart.items ?? {}).filter((x) => !isFee(x.name) && Number(x.amount) > 0).map((x) => ({ code: String(x.id), qty: Number(x.amount) }));
  // amount הוא הכמות הסופית. עדכון חדש מבטל עדכון שעוד לא נשמר, ולכן מחכים לסיום.
  async function add(code, method, qty) {
    const s = await shop();
    if (!raw.has(code) && asked.get(code)) await search(asked.get(code));
    if (!raw.has(code)) throw fail('המוצר לא נמצא. חפשו שוב', { kind: 'notfound' });
    await settle(s);
    s.commit('cart/updateItem', { ...JSON.parse(JSON.stringify(raw.get(code))), amount: qty });
    await settle(s);
    const got = inCart(s, code)?.amount;
    if (got == null) throw fail('האתר לא הוסיף את המוצר', { kind: 'not-added' });
    if (Math.abs(got - qty) > .001) throw fail(`האתר עדכן לכמות ${got} במקום ${qty}`, { kind: 'qty', asked: qty, got });
    return { items: held(s) };
  }
  // מה יש בסל עכשיו, בלי לשנות אותו. הסל נטען רגע אחרי הדף, ולכן סל ריק נבדק שוב.
  async function cart() { const s = await shop(); await settle(s); if (!held(s).length) { await wait(1200); await settle(s); } return { items: held(s) }; }
  // הסכום כפי שהסל של האתר מראה: כפתור "לתשלום" ושורת "מחיר משלוח". קוראים בלבד. בטלפון הסל מצויר רק אחרי שפותחים אותו.
  const shekels = (e, after) => { for (const t of e ? [e.getAttribute('aria-label'), e.textContent] : []) { const m = String(t ?? '').replace(/\s+/g, ' ').match(new RegExp(after + '[^\\d]{0,12}(\\d[\\d,]*(?:\\.\\d+)?)')); if (m) return parseFloat(m[1].replace(/,/g, '')); } return null; };
  async function bill() {
    const s = await shop(), all = (q) => [...document.querySelectorAll(q)];
    let was = null, opened = false;
    for (let i = 0; i < 24; i++) {
      const pay = all('button,a,[role=button]').map((e) => shekels(e, 'לתשלום')).find((n) => n != null) ?? null;
      const items = Object.values(s.state.cart.items ?? {}).filter((x) => !isFee(x.name)).map((x) => ({ code: String(x.id), name: x.name ?? '', qty: Number(x.amount), price: Number(x.price?.price) > 0 ? Number(x.price.price) : null, weighed: Number(x.prop?.by_kilo) === 1 }));
      const fee = all('[aria-label*="מחיר משלוח"]').map((e) => shekels(e, 'לתשלום')).find((n) => n != null) ?? null, now = `${pay}|${fee}|${items.length}`;
      if (pay != null && !s.state.cart.loadingCart && now === was) {
        const products = +(pay - (fee ?? 0)).toFixed(2), listed = items.every((x) => x.price != null && !x.weighed) ? items.reduce((a, x) => a + x.price * x.qty, 0) : null;
        // סכום גבוה ממחירי המוצרים שבסל אומר שקראנו משהו אחר, או שיש תוספת שלא הכרנו: לא מציגים אותו בתור מוצרים
        if (products < 0 || (listed != null && products > listed + .05)) throw fail('הסכום באתר לא תואם למוצרים שבסל', { kind: 'shape' });
        return { products, delivery: fee, total: fee == null ? null : pay, items };
      }
      was = now;
      if (pay == null && i >= 2 && !opened) { opened = true; all('button,a,[role=button]').find((e) => /הסל שלי/.test(`${e.getAttribute('aria-label') ?? ''} ${e.textContent}`))?.click(); }
      await wait(250);
    }
    throw fail('לא הצלחתי לקרוא את הסכום מהסל באתר', { kind: 'shape' });
  }
  // המשתמש נטען רגע אחרי הדף, ולכן ממתינים לפני שקובעים שאין חיבור
  const loggedIn = async () => { const s = await shop(); for (let i = 0; i < 12; i++) { if (s.state.authuser?.user) return true; await wait(250); } return false; };
  // חלון הכניסה של האתר. עם checkout, האתר ממשיך אחריו לבד לדף התשלום.
  const askLogin = async (checkout) => { await shop(); window.$nuxt.$root.$emit('OpenLoginModal', ...(checkout ? [{ name: 'dashboard-checkout' }] : [])); };
  (Sal.chains ??= {}).ramilevy = { id: 'ramilevy', name: 'רמי לוי', search, byBarcode, add, cart, bill, loggedIn, askLogin };
})();
