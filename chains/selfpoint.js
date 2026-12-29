// מתאם אחד לכל הרשתות שהאתר שלהן בנוי על Self Point (Stor.ai). רשת נוספת = שורה ב-SHOPS, ראו HANDOFF.md.
// רץ בתוך דף הרשת, בחלון הדפדפן של האפליקציה, עם הסשן של המשתמש. אם האתר חוסם, עוצרים ואומרים. לא עוקפים.
(() => {
  const Sal = globalThis.Sal;
  // retailer: המזהה של הרשת. branch: הסניף שהאתר פותח איתו אורח, כשעוד לא ראינו מול איזה סניף הדף עובד.
  const SHOPS = {
    carrefour: { id: 'carrefour', name: 'קרפור', origin: 'https://www.carrefour.co.il', retailer: 1540, branch: 3003 }
  };

  function make(shopId) {
    const { fail, ask, json, look } = Sal.site, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const { id, name, retailer, branch } = SHOPS[shopId], ROOT = `/v2/retailers/${retailer}/branches/`, MINE = 'saver:cart', TERM = { 'branch.isActive': true, 'branch.isVisible': true };
    const limits = new Map(); let lines = null; performance.setResourceTimingBufferSize?.(3000);   // הגבלת כמות לפי מוצר, ומה שיש בסל לפי התשובה האחרונה

    // הסניף שהדף עצמו עובד מולו עכשיו. בחירת כתובת או איסוף באתר מחליפה אותו, ואיתו את המחירים.
    const branchNow = () => performance.getEntriesByType('resource').map((e) => e.name.split(ROOT)[1]?.match(/^\d+/)?.[0]).filter(Boolean).at(-1) ?? branch;
    /** @param {string} path @param {{ query?: object, body?: object, patch?: boolean }} [options] */
    async function call(path, { query = {}, body, patch } = {}, again = true) {
      const r = await ask(`${ROOT}${branchNow()}${path}?${new URLSearchParams({ appId: '4', ...query })}`, {
        credentials: 'include', headers: { accept: 'application/json, text/plain, */*', ...(body && { 'content-type': 'application/json' }), ...(patch && { 'X-HTTP-Method-Override': 'PATCH' }) },   // כך ה-API של הפלטפורמה מקבל עדכון של סל
        ...(body && { method: 'POST', body: JSON.stringify(body) })
      });
      if (r.ok) return json(r);
      const page = look(await r.text().catch(() => ''), r.url), info = { kind: 'http', status: r.status, page, branch: +branchNow() };
      if ([403, 429, 503].includes(r.status)) {
        // בטעינה ראשונה האתר יכול להציג לרגע דף בדיקה שעובר מעצמו. מחכים פעם אחת, ולא יותר.
        if (page === 'bot' && again) { await wait(6000); return call(path, { query, body, patch }, false); }
        throw fail(`אתר ${name} חסם את האפליקציה (${r.status}). אפשר להמשיך ברשתות האחרות`, info);
      }
      throw fail(`אתר ${name} החזיר שגיאה ${r.status}`, info);
    }

    // ---- מוצרים ----
    const he = (names) => names?.['1'] ?? Object.values(names ?? {})[0];
    function size(p) {
      if (p.isWeighable || !(p.weight > 0)) return '';
      const unit = String(he(p.unitOfMeasure?.names) ?? '').trim(), n = p.numberOfItems > 1 ? p.numberOfItems : 1, total = +(p.weight * n).toFixed(3); if (!unit) return n > 1 ? `${n} יחידות` : '';
      const rolls = /גליל/.test(`${p.localName} ${he(p.family?.names)?.name ?? ''}`);   // נייר טואלט: פעם "32 יחידה" ופעם 32 פריטים של 18.37 מטר
      if (/^יח/.test(unit)) return `${total} ${rolls ? 'גלילים' : 'יחידות'}`;
      if (/^מטר/.test(unit) && n > 1) return `${n} ${rolls ? 'גלילים' : 'יחידות'} של ${p.weight} מטר`;
      return n > 1 ? `${total} ${unit} (${n} יחידות של ${p.weight})` : `${p.weight} ${unit}`;   // 6 בקבוקים של 2 ליטר הם 12 ליטר
    }
    function map(p) {
      const weighed = !!p.isWeighable, names = he(p.names), unit = size(p), price = p.branch?.regularPrice ?? null, n = parseFloat(unit);
      const [mul, base] = /ליטר/.test(unit) ? [1, 'ליטר'] : /מ"?ל/.test(unit) ? [1000, 'ליטר'] : /ק"?ג/.test(unit) ? [.1, '100 גרם'] : /גר/.test(unit) ? [100, '100 גרם'] : [0, ''];
      const shelf = String(he(p.family?.categories?.[0]?.names) ?? ''), produce = /^(ירקות|פירות)/.test(shelf), limit = p.quantityLimit > 0 ? p.quantityLimit : null; limits.set(String(p.id), limit);
      return {
        code: String(p.id), name: String(names?.long || names?.short || p.localName || '').replace(/\s*[-–]?\s*מחיר בפיקוח( ממשלתי)?\s*$/, ''), description: '', about: p.localName ?? '', brand: he(p.brand?.names) ?? '', unit, price,   // about: השם הפנימי של הרשת, לפעמים רק בו כתוב כמה יש באריזה
        // האתר לא מוסר ברקוד, אבל תמונה שהגיעה ממאגר GS1 יושבת בתיקייה שנקראת על שמו
        barcode: weighed ? null : Sal.barcode.norm(p.image?.url?.match(/\/gs1-products\/\d+\/[^/]+\/(\d{8,14})-/)?.[1]),
        method: weighed ? 'BY_WEIGHT' : 'BY_UNIT', sellBy: [weighed ? 'BY_WEIGHT' : 'BY_UNIT'], qtyStep: weighed && p.unitResolution > 0 ? p.unitResolution : null,
        ppu: !weighed && n > 0 && mul && price ? +(price / n * mul).toFixed(2) : 0, ppuBase: base,
        image: String(p.image?.url ?? '').replace('{{size}}', 'medium').replace(/\{\{[^}]*\}\}/, 'jpg'),
        inStock: !!p.branch && p.branch.isActive !== false && p.branch.isVisible !== false && !p.branch.isOutOfStock, produce, shelved: !!shelf, aisle: (p.family?.categories ?? []).map((c) => String(he(c.names) ?? '')).filter(Boolean),
        inCart: lines?.get(String(p.id)) ?? null
      };
    }
    async function products(query, note) {
      const found = await call('/products', { query: { languageId: 1, from: 0, ...query } }); if (!Array.isArray(found?.products)) Sal.note?.({ kind: 'shape', status: 200 });
      return (found?.products ?? []).map(map);
    }
    async function search(query, limit = 20) { await peek(); return products({ size: limit, filters: JSON.stringify({ must: { term: TERM } }), query }); }
    // כאן הסינון הוא לפי הברקוד עצמו, ולכן אפשר לומר מה הברקוד גם כשהתמונה לא ממאגר GS1
    async function byBarcode(barcode) { return (await products({ size: 3, filters: JSON.stringify({ must: { term: { barcode } } }) })).filter((p) => p.method === 'BY_UNIT' && (!p.barcode || p.barcode === barcode)).map((p) => ({ ...p, barcode })); }

    // ---- סל. גם של אורח הוא נשמר אצל הרשת, והדף מכיר אותו לפי מספר ששמור אצלו באחסון ----
    const box = () => { try { return JSON.parse(localStorage.getItem('frontend') ?? '{}') ?? {}; } catch { return {}; } };
    const mine = () => { try { return JSON.parse(localStorage.getItem(MINE)); } catch { return null; } };
    const cartId = () => box().serverCartId ?? mine();   // הסל של הדף קודם: אם נכנסו לחשבון, זה הסל של החשבון
    const keepId = (cart) => localStorage.setItem(MINE, JSON.stringify(cart));
    function tell(cart, open) { const now = box(); if (cart) now.serverCartId = cart; if (open) now.cartClosed = '0'; localStorage.setItem('frontend', JSON.stringify(now)); if (cart) keepId(cart); }
    const rowId = (l) => String(l.retailerProductId ?? l.product?.id ?? '');
    function read(cart) { if (!Array.isArray(cart?.lines)) return false; lines = new Map(cart.lines.filter((l) => l.quantity > 0).map((l) => [rowId(l), l.quantity])); return true; }
    // מה כבר יש בסל, כדי לא לדרוס בשקט כמות שנקבעה באתר. פעם אחת לדף, וכישלון כאן לא עוצר חיפוש.
    let peeking = null; const peek = () => (peeking ??= (async () => { const cart = cartId(); if (!cart) return; try { read((await call(`/carts/${cart}`)).cart); } catch (e) { Sal.note?.({ ...e.info, kind: 'cart' }); } })());
    async function create() { const made = (await call('/carts', { body: { lines: [], source: 'Category' } }))?.cart?.id; if (!made) throw fail('האתר לא פתח סל', { kind: 'shape' }); tell(made); return made; }

    // quantity הוא הכמות הסופית, לא תוספת. מאמתים מול הסל שחוזר: האתר משמיט בשקט מוצר שהוא לא מוכר.
    async function add(code, method, qty) {
      const limit = limits.get(code); if (limit && qty > limit) throw fail(`${name} מגבילה את המוצר הזה ל-${limit} יחידות`, { kind: 'limit', asked: qty, limit });
      const body = { lines: [{ quantity: qty, soldBy: method === 'BY_WEIGHT' ? 'Weight' : null, retailerProductId: +code, type: 1 }], source: 'Category' };
      const known = cartId(), cart = known ?? await create(); let answer;
      try { answer = await call(`/carts/${cart}`, { body, patch: true }); } catch (e) {
        if (!known || ![404, 410].includes(e.info?.status)) throw e;   // סל ישן שהרשת כבר מחקה
        answer = await call(`/carts/${await create()}`, { body, patch: true });
      }
      if (!read(answer?.cart)) throw fail('האתר החזיר תשובה לא צפויה. בדקו את הסל באתר', { kind: 'shape' });
      keepId(cartId() ?? cart); const got = lines.get(code); if (got == null) throw fail('האתר לא הוסיף את המוצר', { kind: 'not-added', rows: lines.size });
      if (Math.abs(got - qty) > .001) throw fail(`האתר עדכן לכמות ${got} במקום ${qty}`, { kind: 'qty', asked: qty, got });
      return { items: held() };
    }
    const held = () => [...lines ?? []].map(([code, qty]) => ({ code, qty }));
    // מה יש בסל עכשיו, בלי לשנות אותו. סל שהרשת כבר מחקה הוא סל ריק.
    async function cart() {
      const open = cartId(); if (!open) return { items: [] };
      let answer; try { answer = await call(`/carts/${open}`); } catch (e) { if ([404, 410].includes(e.info?.status)) return { items: [] }; throw e; }
      if (!read(answer?.cart)) throw fail('האתר החזיר תשובה לא צפויה', { kind: 'shape' }); return { items: held() };
    }
    // לפני שמציגים את האתר: הדף צריך להכיר את הסל שמילאנו, ולפתוח אותו. סל אחר שהדף כבר עובד איתו (למשל של החשבון) לא מוחלף.
    // מחזיר true אם צריך לטעון את הדף שוב.
    async function showCart() { const lost = !box().serverCartId && !!mine(); tell(lost ? mine() : null, true); return lost; }
    return { id, name, search, byBarcode, add, cart, showCart };
  }
  Sal.selfpoint = { SHOPS, make };
})();
