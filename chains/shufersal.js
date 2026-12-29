// מתאם לשופרסל. רשת נוספת = קובץ נוסף עם אותו ממשק: id, name, checkoutUrl, search(), add().
(() => {
  const Sal = globalThis.Sal, { fail, ask, refused, json, look } = Sal.site;
  const BASE = 'https://www.shufersal.co.il/online/he';
  let fresh = null;   // אסימון מהבדיקה האחרונה: הוא מתחלף בהתחברות, והדף הפתוח עלול להיות ישן
  const csrf = () => fresh ?? /** @type {HTMLMetaElement} */ (document.querySelector('meta[name="_csrf"]'))?.content ?? '';

  const map = (p) => ({
    code: p.code,
    barcode: (p.sellingMethod?.code ?? 'BY_UNIT') === 'BY_UNIT' && !(p.allCategoryCodes ?? []).includes('A04') ? Sal.barcode.shufersal(p.code) : null, stockKnown: !!p.stock?.stockLevelStatus?.code,
    name: p.name ?? '',
    description: p.description ?? '',
    brand: p.brandName ?? '',
    unit: p.unitDescription ?? '',
    price: p.price?.value ?? null,
    method: p.sellingMethod?.code ?? 'BY_UNIT',
    sellBy: p.sellingMethod?.code === 'BY_WEIGHT' ? ['BY_WEIGHT', 'BY_UNIT'] : [p.sellingMethod?.code ?? 'BY_UNIT'],
    qtyStep: p.sellingMethod?.code === 'BY_WEIGHT' && p.weightIncrement > 0 ? p.weightIncrement / 1000 : null,   // האתר מוסר בגרמים
    ppu: p.pricePerUnit?.value ?? 0,
    ppuBase: `${p.valueForComparison ?? ''} ${p.unitForComparison ?? ''}`.trim(),
    image: p.baseProductImageSmall ?? '',
    inStock: p.stock?.stockLevelStatus?.code !== 'outOfStock',
    ...(['BY_WEIGHT', 'BY_PACKAGE'].includes(p.sellingMethod?.code) && { clues: Object.fromEntries(Object.entries(p).filter(([k, v]) => /weight|unit|kilo|content|increment|minorder|maxorder/i.test(k) && (typeof v === 'number' || (typeof v === 'string' && v && v.length <= 40)))) }),   // לדיווח: מה הרשת מוסרת על המשקל
    produce: (p.allCategoryCodes ?? []).includes('A04'), shelved: !!p.allCategoryCodes?.length, aisle: (p.allCategoryCodes ?? []).filter((c) => String(c).length >= 3),   // shelved: הרשת אמרה באיזה מדף המוצר
    inCart: p.cartStatus?.inCart ? p.cartStatus.qty : null
  });

  async function search(query, limit = 20) {
    const r = await ask(`${BASE}/search/results?${new URLSearchParams({ q: query, limit: String(limit) })}`, {
      credentials: 'include', headers: { accept: 'application/json', 'x-requested-with': 'XMLHttpRequest' }
    });
    if (!r.ok) throw await refused(r, `החיפוש נכשל (${r.status})`);
    const data = await json(r); if (!Array.isArray(data?.results)) Sal.note?.({ kind: 'shape', status: r.status });   // לא ידוע אם זה מה שהאתר מחזיר כשאין תוצאות, ולכן רק נרשם
    return (data?.results ?? []).map(map);
  }

  // חיפוש לפי מספר הברקוד. האתר לא תמיד מחזיר תוצאה, ולכן מה שלא תואם בדיוק נזרק.
  const byBarcode = async (barcode) => (await search(barcode, 5)).filter((p) => p.barcode === barcode);

  const lines = (html) => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('[data-entry-qty]')].map((/** @type {HTMLElement} */ e) => ({ code: e.dataset.productCode, qty: parseFloat(e.dataset.entryQty) }));
  // האתר קובע את הכמות (לא מוסיף עליה) ומחזיר את הסל המעודכן; מאמתים מולו.
  async function add(code, method, qty) {
    const token = csrf(), r = await ask(`${BASE}/cart/add?${new URLSearchParams({ 'cartContext[openFrom]': 'SEARCH', 'cartContext[recommendationType]': 'REGULAR' })}`, {
      method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest', CSRFToken: token },
      body: JSON.stringify({ productCodePost: code, productCode: code, sellingMethod: method, qty, frontQuantity: qty, comment: '', affiliateCode: '' })
    });
    if (!r.ok) { const e = await refused(r, r.status === 403 ? 'פג תוקף החיבור. רעננו את הדף ונסו שוב' : `האתר החזיר שגיאה ${r.status}`); e.info.signed = !!token; throw e; }   // signed: האם היה אסימון, לא האסימון עצמו
    const html = await r.text(), rows = lines(html), row = rows.find((x) => x.code === code);
    if (!row) throw fail('האתר לא הוסיף את המוצר', { kind: 'not-added', status: r.status, page: rows.length ? null : look(html, r.url), rows: rows.length });
    const got = row.qty;
    if (!Number.isFinite(got) || Math.abs(got - qty) > .001) throw fail(`האתר עדכן לכמות ${got} במקום ${qty}`, { kind: 'qty', asked: qty, got });
    return { items: rows };
  }
  // מה יש בסל עכשיו, בלי לשנות אותו. דף בלי שורות הוא סל ריק, או דף שלא הבנו. sample הוא מוצר שהכנסנו: רק אם גם החיפוש אומר שהוא לא בסל, הסל ריק.
  async function cart(sample) {
    const r = await ask(`${BASE}/cart/load`, { credentials: 'include', cache: 'no-store', headers: { 'x-requested-with': 'XMLHttpRequest' } }); if (!r.ok) throw await refused(r, `הסל לא נקרא (${r.status})`);
    const rows = lines(await r.text()).filter((x) => x.qty > 0); if (rows.length) return { items: rows };
    const p = sample && (await search(sample.q)).find((x) => x.code === sample.code); return p && p.inCart == null ? { items: [] } : null;
  }
  // הסכום מדף הסל. המבנה של הדף לא נבדק מול האתר, ולכן מתקבל רק אם כתובים בו שלושה סכומים שמסתדרים: מוצרים + משלוח = סך הכול.
  async function bill() {
    const r = await ask(`${BASE}/cart/cartsummary`, { credentials: 'include', cache: 'no-store' }); if (!r.ok || new URL(r.url).pathname.includes('/login')) throw fail('דף הסל לא נפתח', { kind: 'http', status: r.status });
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html'); for (const e of doc.querySelectorAll('script,style')) e.remove();
    const text = doc.body.textContent.replace(/\s+/g, ' '), cents = (t) => Math.round(parseFloat(t.replace(/,/g, '')) * 100), amounts = new Set([...text.matchAll(/\d[\d,]*\.\d{2}(?!\d)/g)].map((m) => cents(m[0])));
    const after = (words) => [...text.matchAll(new RegExp(`(?:${words})[^\\d]{0,30}(\\d[\\d,]*\\.\\d{2})(?!\\d)`, 'g'))].map((m) => cents(m[1]));
    for (const total of after('סה["״]כ לתשלום|סך הכ?ו?ל לתשלום|לתשלום|סה["״]כ')) for (const fee of after('משלוח')) if (fee < total && amounts.has(total - fee)) return { products: (total - fee) / 100, delivery: fee / 100, total: total / 100, items: null };
    throw fail('לא הצלחתי לקרוא את הסכום מהסל באתר', { kind: 'shape' });
  }
  // דף החשבון מפנה לדף ההתחברות כשאין חיבור.
  async function loggedIn() {
    const r = await ask(`${BASE}/my-account`, { credentials: 'include', cache: 'no-store' });
    if (!r.ok) throw await refused(r, `בדיקת החיבור נכשלה (${r.status})`);
    fresh = /** @type {HTMLMetaElement} */ (new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('meta[name="_csrf"]'))?.content || null;
    return !new URL(r.url).pathname.includes('/login');
  }
  (Sal.chains ??= {}).shufersal = { id: 'shufersal', name: 'שופרסל', checkoutUrl: `${BASE}/cart/cartsummary`, search, byBarcode, add, cart, bill, loggedIn };
})();
