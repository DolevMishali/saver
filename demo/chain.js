// רשת מדומה להדגמה: אותו ממשק כמו chains/shufersal.js, בלי שום פנייה לאתר אמיתי.
(() => {
  const Sal = globalThis.Sal, { words, stem, same } = Sal.text;
  const svg = (body) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${body}</svg>`);
  const ART = {
    carton: (c) => svg(`<path d="M17 20 24 8h14l6 12v34H17z" fill="#fff" stroke="#b9c4bd"/><path d="M17 20h27L38 8H24z" fill="${c}"/><path d="M17 32h27v13H17z" fill="${c}"/><path d="M37 20h7v34h-7z" fill="#0002"/>`),
    round: (c) => svg(`<circle cx="22" cy="36" r="16" fill="${c}"/><circle cx="41" cy="39" r="14" fill="${c}"/><path d="M41 25a14 14 0 0 1 0 28 20 20 0 0 0 0-28z" fill="#0002"/><path d="M22 21q1-8 7-10M41 25q0-6 4-9" stroke="#3b7a3f" stroke-width="3" fill="none" stroke-linecap="round"/>`),
    long: (c) => svg(`<g transform="rotate(-35 30 30)"><rect x="6" y="15" width="48" height="13" rx="6.5" fill="${c}"/><rect x="8" y="32" width="46" height="13" rx="6.5" fill="${c}"/><path d="M12 41h38" stroke="#0003" stroke-width="3" stroke-linecap="round"/></g>`),
    bag: (c) => svg(`<path d="M14 10h32l-3 7 4 36H13l4-36z" fill="${c}"/><rect x="19" y="26" width="22" height="15" rx="3" fill="#fff"/><path d="M39 17l4 36h4l-4-36 3-7h-4z" fill="#0002"/>`),
    tub: (c) => svg(`<path d="M12 24h36l-4 28H16z" fill="#fff" stroke="#b9c4bd"/><rect x="9" y="17" width="42" height="9" rx="4" fill="${c}"/><path d="M14 34h32l-1.500 10h-29z" fill="${c}"/>`),
    eggs: (c) => svg(`<g fill="${c}"><ellipse cx="17" cy="29" rx="8" ry="11"/><ellipse cx="31" cy="29" rx="8" ry="11"/><ellipse cx="45" cy="29" rx="8" ry="11"/></g><path d="M6 32h50l-5 17H11z" fill="#9aa79f"/>`),
    bottle: (c) => svg(`<path d="M25 6h10v10q8 5 8 14v24H17V30q0-9 8-14z" fill="${c}"/><rect x="17" y="33" width="26" height="12" fill="#fff"/><rect x="24" y="4" width="12" height="6" rx="2" fill="#33443b"/>`),
    loaf: (c) => svg(`<path d="M8 30q0-14 14-14h20q12 0 12 14v18H8z" fill="${c}"/><path d="M20 22l5 9M31 22l5 9M42 22l5 9" stroke="#fff9" stroke-width="3" stroke-linecap="round"/>`)
  };
  const U = 'BY_UNIT', W = 'BY_WEIGHT', K = 'BY_PACKAGE';
  // שם, מחיר, אריזה, ציור, צבע, שיטת מכירה, אזל
  const LIST = [
    ['חלב 3% בקרטון', 7.2, '1 ליטר', 'carton', '#2f6fb5'], ['חלב 1% בקרטון', 6.9, '1 ליטר', 'carton', '#6fb1dd'], ['חלב 3% בקרטון גדול', 13.4, '2 ליטר', 'carton', '#2f6fb5'], ['חלב נטול לקטוז 2%', 9.8, '1 ליטר', 'carton', '#8a63b0'], ['משקה סויה', 11.9, '1 ליטר', 'carton', '#c9a45c'],
    ['שמנת מתוקה 38%', 8.9, '250 מ"ל', 'carton', '#d9647a'], ['שמנת לבישול 15%', 6.5, '250 מ"ל', 'carton', '#d98f3e'], ['שמנת חמוצה 15%', 3.2, '200 מ"ל', 'tub', '#3f8fc4'],
    ['ביצים L', 14.2, '12 יחידות', 'eggs', '#d9a679'], ['ביצים M', 13.1, '12 יחידות', 'eggs', '#e3b98f'], ['ביצים XL', 15.4, '12 יחידות', 'eggs', '#cf9563'],
    ['גבינה צהובה 28% פרוסה', 18.9, '200 גרם', 'bag', '#e0ab2f'], ['גבינה לבנה 5%', 5.9, '250 גרם', 'tub', '#4f9bd1'], ['קוטג\' 5%', 6.4, '250 גרם', 'tub', '#3c7fb8'], ['גבינה בולגרית 5%', 16.9, '250 גרם', 'tub', '#5b7f52'],
    ['יוגורט טבעי 3%', 4.2, '200 גרם', 'tub', '#7fb3d9'], ['חמאה', 8.6, '200 גרם', 'bag', '#e9c64b'],
    ['מלפפון', 5.9, '', 'long', '#4d9a4a', W], ['עגבנייה', 6.9, '', 'round', '#d8432f', W], ['עגבניות שרי', 12.9, '500 גרם', 'round', '#e2563b'], ['פלפל אדום', 9.9, '', 'round', '#c8281e', W], ['פלפל ירוק', 8.9, '', 'round', '#5a9e3d', W], ['בצל יבש', 4.5, '', 'round', '#c48a4a', W], ['תפוח אדמה', 4.9, '', 'round', '#c9a46b', W], ['גזר', 5.5, '', 'long', '#e87f2a', W], ['חסה', 7.5, 'יחידה', 'round', '#6fb04a'], ['לימון', 8.9, '', 'round', '#eccb2f', W],
    ['תפוח עץ', 9.9, '', 'round', '#c93a34', W], ['בננה', 7.9, '', 'long', '#edc93b', W], ['תפוז', 6.5, '', 'round', '#ef8b22', W], ['אבוקדו', 14.9, '', 'round', '#4c6b35', W, true],
    ['לחם אחיד פרוס', 7.1, '750 גרם', 'loaf', '#b9783c'], ['לחם מלא', 13.9, '700 גרם', 'loaf', '#8d5a2e'], ['פיתות', 9.9, '10 יחידות', 'loaf', '#d9b37d'], ['חלה', 8.9, '500 גרם', 'loaf', '#c5853d'],
    ['פתיתים אפויים', 6.5, '500 גרם', 'bag', '#d6912f'], ['אורז לבן', 9.9, '1 ק"ג', 'bag', '#5f8fb8'], ['פסטה ספגטי', 5.9, '500 גרם', 'bag', '#2f5fa3'], ['קמח לבן', 5.2, '1 ק"ג', 'bag', '#b7a98d'], ['סוכר לבן', 4.9, '1 ק"ג', 'bag', '#7aa6c8'], ['קפה נמס', 21.9, '200 גרם', 'tub', '#6b4227'], ['טונה בשמן', 19.9, '4 יחידות', 'tub', '#3a6d8f'], ['חומוס', 9.9, '400 גרם', 'tub', '#c99b4a'], ['קורנפלקס', 17.9, '750 גרם', 'bag', '#d8582f'],
    ['שמן זית', 39.9, '750 מ"ל', 'bottle', '#7d8c2c'], ['שמן קנולה', 11.9, '1 ליטר', 'bottle', '#e2b93a'], ['קולה', 8.5, '1.5 ליטר', 'bottle', '#5a2b22'], ['מים מינרלים', 12.9, '6 יחידות', 'bottle', '#6fb3dc'],
    ['חזה עוף טרי', 39.9, '', 'bag', '#e3a08f', K], ['בשר בקר טחון', 54.9, '', 'bag', '#a8372f', K], ['נייר טואלט', 34.9, '32 יחידות', 'bag', '#a9b9d6'], ['סבון כלים', 9.9, '750 מ"ל', 'bottle', '#3fa07a']
  ];
  const cart = new Map(), listeners = [];
  const products = LIST.map(([name, price, unit, art, color, method = U, out], i) => {
    const s = Sal.matcher.packSize(unit);
    return { code: 'D_' + i, name, description: '', brand: '', unit, price, method, sellBy: method === W ? [W, U] : [method], qtyStep: null,
      ppu: s ? +(price / s.value * (s.unit === 'ml' ? 1000 : 100)).toFixed(2) : 0, ppuBase: s ? (s.unit === 'ml' ? 'ליטר' : '100 גרם') : '',
      image: ART[art](color), inStock: !out, produce: method === W };
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function search(query) {
    await wait(180 + Math.random() * 200);
    const q = words(query).map(stem);
    const hits = products.map((p) => { const n = words(p.name).map(stem); return [p, q.filter((t) => n.some((w) => same(t, w))).length]; }).filter(([, c]) => c);
    const max = Math.max(0, ...hits.map(([, c]) => c));
    return hits.filter(([, c]) => c === max).map(([p]) => ({ ...p, inCart: cart.get(p.code)?.qty ?? null }));
  }
  async function add(code, method, qty) {
    await wait(380);
    const p = products.find((x) => x.code === code);
    if (!p.inStock) throw new Error('המוצר אזל מהמלאי');
    cart.set(code, { pick: p, method, qty, on: true }); listeners.forEach((f) => f());
  }
  Sal.chains.shufersal = { id: 'shufersal', name: 'שופרסל', checkoutUrl: '#checkout', search, add };
  // אחסון של הדף במקום chrome.storage
  const mem = {};
  Sal.fakeChrome = { storage: { local: {
    get: async (k) => { try { const v = localStorage.getItem('sal:' + k); if (v != null) return { [k]: JSON.parse(v) }; } catch { /* אין אחסון */ } return { [k]: mem[k] }; },
    set: async (o) => { Object.assign(mem, o); try { for (const k in o) localStorage.setItem('sal:' + k, JSON.stringify(o[k])); } catch { /* אין אחסון */ } }
  } } };
  Sal.demo = { cart, listeners, showCart() {} };
})();
