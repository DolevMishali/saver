// שלוש חנויות מדומות, במבנה התשובות שהאתרים האמיתיים מחזירים. אין כאן אף מוצר, מחיר או פרט אמיתי, חוץ מצורת הנתונים.
// הן משרתות גם את הבדיקה המהירה (jsdom) וגם את הטלפון הווירטואלי (דרך server.mjs, ב-https).
const code13 = (n) => { const d = '729999' + String(n).padStart(6, '0'); return d + (10 - [...d].reduce((s, c, i) => s + c * (i % 2 ? 3 : 1), 0) % 10) % 10; };
export const HOSTS = { 'www.shufersal.co.il': 'shufersal', 'www.rami-levy.co.il': 'ramilevy', 'www.carrefour.co.il': 'carrefour' };
// שם, חברה, יחידה, מחיר לפי רשת [שופרסל, רמי לוי, קרפור]. null: אין ברשת. kg: נשקל. own: יצרן אחר בכל רשת.
const LIST = [
  ['חלב 3% קרטון', 'תנובה', '1 ליטר', [7.1, 6.9, 7]], ['חלב 3% בקבוק', 'תנובה', '2 ליטר', [13.9, 13.5, 13.7]],
  ["קוטג' 5%", 'תנובה', '250 גרם', [5.9, 5.8, 5.9]], ['ביצים L', '', '12 יחידות', [14.5, 13.9, 14.9]],
  ['שמנת מתוקה 38%', 'תנובה', '250 מ"ל', [7.9, 7.5, 8.1]], ['שמנת לבישול 15%', 'תנובה', '250 מ"ל', [6.4, 6.2, 6.6]], ['שמנת חמוצה 15%', 'תנובה', '200 גרם', [3.1, 2.9, 3.2]],
  ['קפה נמס', 'עלית', '200 גרם', [24.9, 23.9, 25.9]], ['פסטה פנה', 'אוסם', '500 גרם', [6, 5.5, 5.9]],
  ['לחם אחיד', 'מאפייה', '750 גרם', [7.4, 7.2, 8], { own: true }], ['עגבנייה', '', '', [6.9, 5.9, 11.9], { kg: true }],
  ['שמן זית', 'יד מרדכי', '750 מ"ל', [90, 90, 91]], ['נייר טואלט', 'לילי', '32 יחידות', [90, 90, 92]], ['סבון כלים', 'פיירי', '750 מ"ל', [null, 15, 16]], ['ספוגים', 'סנו', '5 יחידות', [null, 15, 16]],
  ['סנו JAVEL אקונומיקה', 'סנו', '4 ליטר', [null, 16.9, 16.9]],   // האתר מוצא אותה לפי "אקונומיקה", ולא לפי "Javel"
  ['טחינה גולמית', 'אחוה', '500 גרם', [12.9, 11.9, 13.5], { hidden: 2 }],   // קרפור לא מחזירה אותה בחיפוש לפי שם, רק לפי ברקוד
  // למתכון: ליד המוצר הפשוט יש תמיד מוצר אחר שמתחיל באותה מילה, ובראש התוצאות
  ['מלח לימון', '', '100 גרם', [3.9, 3.9, null]], ['מלח שולחן', '', '1 ק"ג', [2, 1.8, null]], ['סוכר וניל', '', '10 יחידות', [4.9, 4.9, null]], ['סוכר לבן', '', '1 ק"ג', [4.9, 4.7, null]],
  ['קמח תופח', '', '1 ק"ג', [5.4, 5.2, null]], ['קמח חיטה לבן', '', '1 ק"ג', [4.2, 3.9, null]], ['חמאה מלוחה', '', '200 גרם', [9.9, 9.7, null]], ['חמאה', '', '200 גרם', [8.9, 8.5, null]], ['אבקת אפייה', '', '10 יחידות', [2.5, 2, null]],
  // sizes: נראים רק כש-s.sizes דלוק, ובמקום הסוכר ונייר הטואלט שלמעלה. כל רשת מחזירה קודם משהו אחר, וכותבת את הגודל בדרך שלה (cf: כמו שקרפור מוסרת).
  ['סוכר חום', 'מיה', '1 ק"ג', [null, null, 16.2], { sizes: true }], ['סוכר לבן בצנצנת', 'סוגת', '1 ק"ג', [null, null, 12.9], { sizes: true }], ['סוכר לבן', 'סוגת', '1 ק"ג', [4.9, 4.7, 5.1], { sizes: true, own: true }],
  ['נייר טואלט לבן', 'שניב', '24 גלילים', [29.9, null, null], { sizes: true }], ['נייר טואלט ורוד', 'שניב', '38 גלילים', [null, 44.4, null], { sizes: true }], ['נייר טואלט פסטל', 'לילי', '32 גלילים', [39.9, 37.9, 40.3], { sizes: true, own: true, cf: { weight: 18.37, unit: 'מטר', n: 32 } }],
  ['מגבונים לחים', 'סנו', '72 יחידות', [14.4, null, null], { sizes: true }], ['מגבונים לחים', 'האגיס', '64 יחידות', [null, 6.4, null], { sizes: true }],
  ['פסטה קצרה', 'ברילה', '500 גרם', [5, null, null], { sizes: true }], ['פסטה קצרה', 'ברילה', '1 ק"ג', [null, 9, null], { sizes: true }],
  ['ספריי ניקוי', 'סנו', '', [9.9, null, null], { sizes: true }], ['ספריי ניקוי', 'סנו', '750 מ"ל', [null, 7.9, null], { sizes: true }],
  // shelf: נראים רק כש-s.shelf דלוק. פרי על המדף, ולידו מוצרים שרק נושאים את השם. "קיווי" של משחת נעליים ראינו באתר של רמי לוי ב-29.12.2026.
  ['קיווי', '', '', [12.9, 9.9, null], { shelf: true, kg: true }], ['קיווי להגנת נעלי ספורט', 'קיווי', '200 מ"ל', [17, 16.1, null], { shelf: true }], ['משקה קיווי', 'פריגת', '1.5 ליטר', [8.9, 7.9, null], { shelf: true }],
  ['אגס', '', '', [11.9, 9.9, null], { shelf: true, kg: true }], ['בננה', '', '', [8.9, 9.9, null], { shelf: true, kg: true }], ['מעדן בננות', 'שטראוס', '100 גרם', [3.9, 3.8, null], { shelf: true }],
  ['פיטאיה', '', '', [29.9, null, null], { shelf: true, kg: true }], ['פיטאיה מסוכרת', 'טבע', '200 גרם', [null, 19.9, null], { shelf: true }],
  // swap: נראים רק כש-s.swap דלוק, ליד כל השאר. tags: מילים שהאתר מוצא את המוצר לפיהן ולא כתובות בשם. dept: המדף.
  ['מטרנה גולד שלב 2', 'מטרנה', '700 גרם', [79.9, 76.3, 78], { swap: true, tags: 'חלב', dept: ['A55', 'מזון תינוקות'] }], ['מטרנה גולד שלב 1', 'מטרנה', '700 גרם', [78.9, 75.3, 77], { swap: true, dept: ['A55', 'מזון תינוקות'] }],
  ['חלב 3% קרטון', 'טרה', '1 ליטר', [6.8, 6.6, 6.7], { swap: true }], ['חלב 3% בשקית', 'תנובה', '', [6.2, 5.9, 6], { swap: true }], ['משקה סויה', 'אלפרו', '1 ליטר', [12.9, 11.9, 12], { swap: true, tags: 'חלב', dept: ['A01', 'חלב'] }],
  ['רוטב לפסטה', 'ברילה', '400 גרם', [14.9, 13.9, 14], { swap: true, tags: 'פסטה', dept: ['A33', 'רטבים'] }],
  // scale: נראים רק כש-s.scale דלוק, ולבדם. אותו מוצר שכל רשת מוכרת אחרת: ks אומר איך בכל רשת. kg: בתפזורת לפי משקל, pack: חבילה שנשקלת בחנות (המחיר לק"ג), אחרת מחיר ליחידה. us: מה שכתוב על האריזה בכל רשת.
  ['קיווי ארוז', 'קטיף', '', [19.9, null, null], { ks: ['pack'], us: ['כ 10 יחידות'] }], ['קיווי', '', '', [null, 9.9, 12.9], { ks: [null, 'kg', 'kg'] }], ['אגס נאשי', '', '', [14.9, 12.9, 13.9], { ks: ['kg', 'kg', 'kg'] }],
  ['פתיבר', 'אסם', '500 גרם', [9.9, 8.9, 9.5], { ks: [] }], ['טחינה גולמית', 'אחוה', '500 גרם', [12.29, 9.9, 12], { ks: [] }], ['לחם אחיד', 'מאפייה', '750 גרם', [6.8, 5.8, 6.5], { ks: [], own: true }],
  ['חזה עוף', '', '', [39.9, 44.9, null], { ks: ['kg', 'pack'] }], ['פילה סלמון', '', '', [99, 89, null], { ks: ['pack', 'pack'], us: ['כ- 500 גרם', ''] }], ['גבינה צהובה', '', '', [55, 60, null], { ks: ['pack', 'pack'] }], ['פסטרמה', '', '', [70, 62, null], { ks: ['pack', 'kg'], us: ['כ- 200 גרם', ''] }],
  // packed: נראים רק כש-s.packed דלוק. מוצר ארוז, ולידו מוצר אחר ששמו מתחיל באותה מילה
  ['טונה לחתול', 'לה קט', '85 גרם', [4.5, 4.4, null], { packed: true }], ['טונה בשמן זית', 'סטארקיסט', '160 גרם', [7.9, 7.5, null], { packed: true }],
  // כל רשת כותבת אחרת. tags: רמי לוי מוצאת את הירק גם בכתיב השני, כמו באתר
  ['פטרוזיליה', '', '', [4.9, null, null], { shelf: true }], ['פטרוזליה מהדרין', '', '', [null, 5.8, null], { shelf: true, tags: 'פטרוזיליה', green: true }]
].map(([name, brand, unit, price, more = {}], i) => ({ n: i + 1, name, brand, unit, price, barcode: more.kg || more.ks?.some(Boolean) ? null : code13(i + 1), ...more, ...(more.ks && { scale: true }) }));
export const barcode = (name) => LIST.find((p) => p.name === name)?.barcode;
const codeOf = (shop, p) => (shop === 'shufersal' ? (p.scale && !p.barcode ? `P_${p.n}` : p.kg ? 'P_46' : `P_${barOf(p, 0)}`) : String((shop === 'ramilevy' ? 1000 : 5000) + p.n));
export const idOf = (shop, name, unit, brand) => codeOf(shop, LIST.find((x) => x.name === name && (!unit || x.unit === unit) && (!brand || x.brand === brand)));
const barOf = (p, s) => (p.barcode && p.own ? code13(p.n + 1000 * (s + 1)) : p.barcode);

export function stores() {
  const s = { log: [], refuse: {}, broken: {}, slow: {}, carts: { shufersal: new Map(), ramilevy: new Map(), carrefour: new Map() }, signedIn: false, drop: new Set(), carrefourCarts: 0, soldOut: new Set(), fee: 35.9, raised: {}, oddTotal: 0, sizes: false, shelf: false, scale: false, swap: false, packed: false, moved: {}, branch: 331, noSearch: false, unread: false, lost: new Set() };
  s.reset = () => { s.log = []; s.refuse = {}; s.broken = {}; s.slow = {}; s.signedIn = false; s.drop = new Set(); s.soldOut = new Set(); s.carrefourCarts = 0; s.fee = 35.9; s.raised = {}; s.oddTotal = 0; s.sizes = false; s.shelf = false; s.scale = false; s.swap = false; s.packed = false; s.moved = {}; s.branch = 331; s.noSearch = false; s.unread = false; s.lost = new Set(); for (const c of Object.values(s.carts)) c.clear(); };
  const norm = (t) => String(t).replace(/ות$|ייה$|יה$|ה$|ים$/, ''), words = (q) => String(q).split(/\s+/).filter(Boolean).map(norm);
  const shown = (p) => (p.packed ? s.packed : p.swap ? s.swap : p.scale || s.scale ? !!p.scale && s.scale : p.shelf ? s.shelf : p.sizes ? s.sizes : !s.sizes || !/^(?:סוכר|נייר טואלט)/.test(p.name));
  // על המדף (s.shelf) רמי לוי מוצאת רק את המילה כמו שנכתבה, כמו באתר: "אגסים" לא מוצא "אגס"
  const hits = (shop, q, name) => (s.shelf && shop === 'ramilevy' ? String(q).split(/\s+/).some((w) => name.split(' ').includes(w)) : words(q).some((w) => words(name).includes(w)));
  const find = (shop, q) => { const at = ['shufersal', 'ramilevy', 'carrefour'].indexOf(shop); return LIST.filter((p) => shown(p) && p.price[at] != null && !(p.hidden === at) && hits(shop, q, [p.name, p.tags].filter(Boolean).join(' '))).map((p) => ({ ...p, cost: s.moved[shop]?.[p.name] ?? p.price[at], bar: barOf(p, at), at, ...(p.scale && { kg: p.ks[at] === 'kg', pack: p.ks[at] === 'pack', unit: p.us?.[at] ?? p.unit }) })); };
  const byBar = (shop, b) => { const at = ['shufersal', 'ramilevy', 'carrefour'].indexOf(shop); return LIST.filter((p) => shown(p) && p.price[at] != null && barOf(p, at) === String(b)).map((p) => ({ ...p, cost: s.moved[shop]?.[p.name] ?? p.price[at], bar: barOf(p, at), at, ...(p.scale && { kg: p.ks[at] === 'kg', pack: p.ks[at] === 'pack', unit: p.us?.[at] ?? p.unit }) })); };
  const dept = (p) => p.dept ?? (s.swap && /^חלב/.test(p.name) ? ['A01', 'חלב'] : s.swap && /^פסטה/.test(p.name) ? ['A30', 'פסטה'] : null);
  const page = (title, body, script = '') => ({ type: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="_csrf" content="${s.signedIn ? 'in' : 'out'}"><title>${title}</title></head><body><h1>${title}</h1>${body}<script>${script}</script></body></html>` });
  const js = (b, status = 200) => ({ status, type: 'application/json', body: JSON.stringify(b) });

  // שלושת הסכומים בדף הסל של שופרסל. הניסוח מומצא: המבנה האמיתי של הדף לא נבדק.
  const sums = (cart) => { const p = [...cart].reduce((a, [c, n]) => a + n * (LIST.find((x) => codeOf('shufersal', x) === c)?.price[0] ?? 0), 0); return `<dl><dt>מוצרים</dt><dd>${p.toFixed(2)} ₪</dd><dt>דמי משלוח</dt><dd>${s.fee.toFixed(2)} ₪</dd><dt>סה"כ לתשלום</dt><dd>${(p + s.fee).toFixed(2)} ₪</dd></dl>`; };
  const entries = (cart) => [...cart].map(([c, n]) => `<div data-entry-qty="${n}" data-product-code="${c}"></div>`).join('');
  const SHOPS = {
    shufersal(m, path, q, body) {
      const cart = s.carts.shufersal;
      if (path.endsWith('/search/results')) { const list = /^\d{13}$/.test(q.get('q')) ? byBar('shufersal', q.get('q')) : find('shufersal', q.get('q')); return js({ results: list.map((p) => ({ code: codeOf('shufersal', p), name: p.name, brandName: p.brand, unitDescription: p.unit, price: { value: p.cost }, sellingMethod: { code: p.pack ? 'BY_PACKAGE' : p.kg ? 'BY_WEIGHT' : 'BY_UNIT' }, weightIncrement: p.kg ? 100 : 0, allCategoryCodes: p.scale ? (/קיווי|אגס/.test(p.name) ? ['A04'] : ['A22']) : p.kg ? ['A04'] : p.shelf ? ['A22'] : dept(p) ? [dept(p)[0]] : [], stock: { stockLevelStatus: { code: s.soldOut.has(p.name) ? 'outOfStock' : 'inStock' } }, baseProductImageSmall: '', cartStatus: { inCart: cart.has(codeOf('shufersal', p)), qty: cart.get(codeOf('shufersal', p)) ?? 0 } })) }); }
      if (path.endsWith('/my-account')) return s.signedIn ? page('החשבון שלי', '') : { status: 302, location: '/online/he/login' };
      if (path.endsWith('/login')) { if (m === 'POST') { s.signedIn = true; return { status: 302, location: '/online/he/' }; } return page('כניסה', '<form method="post" action="/online/he/login"><button id="enter">כניסה לבדיקה</button></form>'); }
      if (path.endsWith('/cart/load')) return s.unread ? page('תקלה', '') : { type: 'text/html; charset=utf-8', body: entries(cart) };   // קריאה בלבד. s.unread: הדף חוזר בלי שורות
      if (path.endsWith('/cart/add')) { if (!s.signedIn) return { status: 403, type: 'text/html', body: 'Forbidden' }; const b = JSON.parse(body); if (!s.drop.has(b.productCode)) cart.set(b.productCode, b.qty); if (s.lost.has(b.productCode)) return { lost: true }; return { type: 'text/html; charset=utf-8', body: entries(cart) }; }
      if (path.endsWith('/cart/cartsummary')) return s.signedIn ? page('סיכום הסל', `<p id="cart">${[...cart].map(([c, n]) => `${c}:${n}`).join(' ')}</p>${sums(cart)}<button id="order">שליחת הזמנה</button>`) : { status: 302, location: '/online/he/login' };
      return page('שופרסל לבדיקה', '');
    },
    ramilevy(m, path, q, body) {
      if (path === '/api/catalog') { const b = JSON.parse(body), list = /^\d{13}$/.test(b.q) ? byBar('ramilevy', b.q) : find('ramilevy', b.q); return js({ data: list.map((p) => ({ id: +codeOf('ramilevy', p), name: p.name, barcode: p.bar ? +p.bar : 26804, gs: { BrandName: p.brand, Net_Content: { text: p.unit } }, price: { price: p.cost }, prop: p.pack ? { by_kilo: 1, by_kilo_content: 1 } : p.kg ? { by_kilo: 1 } : {}, multiplication: p.kg ? (p.name === 'פסטרמה' ? .1 : .5) : 1, group: p.kg && !(p.scale && !/קיווי|אגס/.test(p.name)) ? { name: 'ירקות' } : p.green ? { name: 'ירקות' } : p.shelf ? { name: 'משקאות' } : dept(p) ? { name: dept(p)[1] } : {}, available_in: s.soldOut.has(p.name) ? [] : [s.branch] })) }); }
      if (path === '/api/v2/cart') { const b = JSON.parse(body); if (!s.drop.has(String(b.id))) s.carts.ramilevy.set(String(b.id), b.amount); return js({ ok: true }); }
      if (path === '/api/v2/cart/items') return js([...s.carts.ramilevy].map(([id, n]) => { const p = LIST.find((x) => codeOf('ramilevy', x) === id); return [id, n, p?.name ?? 'מוצר ישן', s.raised[p?.name] ?? p?.price[1] ?? 10, p?.kg || p?.ks?.[1] ? 1 : 0]; }));
      if (path === '/api/v2/cart/fee') return js({ fee: s.fee, odd: s.oddTotal });
      // החנות של הדף: מה שהמתאם משתמש בו ב-$nuxt, עם שמירה אצל השרת כמו באתר
      return page(path.includes('checkout') ? 'תשלום' : 'רמי לוי לבדיקה', '<p id="cart"></p><p id="modal"></p><button id="mine">הסל שלי</button><div id="side"></div>', `(async()=>{const of=([id,amount,name,price,kilo])=>[id,{id:+id,amount,name,price:{price},prop:kilo?{by_kilo:1}:{}}],items=Object.fromEntries((await (await fetch('/api/v2/cart/items')).json()).map(of));const cart={items,loadingCart:false},state={cart,authuser:{user:null}};
        document.getElementById('cart').textContent=Object.values(items).map(i=>i.id+':'+i.amount).join(' ');
        // הסל שבצד, כמו באתר בטלפון: מצויר רק אחרי לחיצה על "הסל שלי", ושורת המשלוח נראית כמו שורת מוצר
        let open=false;async function draw(){if(!open)return;const {fee,odd}=await (await fetch('/api/v2/cart/fee')).json(),all=Object.values(cart.items),t=all.reduce((a,i)=>a+i.price.price*i.amount,0)+fee+odd,row=(n,q,p)=>'<div role="group" aria-label="'+n+' כמות '+q+' יחידות סך הכל לתשלום '+p.toFixed(2)+' שקלים"><span>'+n+'</span><b>'+p.toFixed(2)+' ₪</b></div>';
          document.getElementById('side').innerHTML=(fee?row('מחיר משלוח',1,fee):'')+all.map(i=>row(i.name,i.amount,i.price.price*i.amount)).join('')+'<button id="pay"><span>לתשלום</span> <span>'+t.toFixed(2)+'</span><span class="sr-only"> שקלים חדשים</span></button>';}
        document.getElementById('mine').onclick=()=>{open=true;draw()};
        window.$nuxt={$store:{state,getters:{'cart/getStoreId':${s.branch}},commit(n,p){cart.loadingCart=true;fetch('/api/v2/cart',{method:'POST',body:JSON.stringify({id:p.id,amount:p.amount})}).then(async()=>{const now=await (await fetch('/api/v2/cart/items')).json();for(const x of now){const [id,i]=of(x);cart.items[id]=i}draw()}).finally(()=>{cart.loadingCart=false})}},$root:{$emit(n){document.getElementById('modal').textContent='חלון הכניסה של האתר'}}};})()`);
    },
    carrefour(m, path, q, body, headers) {
      const hit = path.match(/^\/v2\/retailers\/1540\/branches\/(\d+)\/(\w+)(?:\/(\d+))?$/), carts = s.carts.carrefour;
      const U = (u) => [parseFloat(u), String(u).replace(/^[\d.]+\s*/, '')];
      if (hit?.[2] === 'products') { const code = JSON.parse(q.get('filters')).must.term.barcode, list = code ? byBar('carrefour', code) : find('carrefour', q.get('query')); return js({ total: list.length, products: list.map((p) => ({ id: +codeOf('carrefour', p), names: { 1: { long: p.name, short: p.name } }, brand: { names: { 1: p.brand } }, weight: p.kg ? 0 : p.cf?.weight ?? U(p.unit)[0], unitOfMeasure: { names: { 1: p.cf?.unit ?? U(p.unit)[1] } }, numberOfItems: p.cf?.n ?? 1, isWeighable: !!p.kg, unitResolution: p.kg ? .5 : 1, family: { categories: [{ names: { 1: p.kg ? 'ירקות ופירות' : dept(p)?.[1] ?? 'מזווה' } }] }, image: { url: p.bar ? `https://www.carrefour.co.il/img/gs1-products/1540/{{size}}/${p.bar}-1/${p.bar}/x.{{extension||'jpg'}}` : '' }, branch: { regularPrice: p.cost, isActive: true, isVisible: true, isOutOfStock: s.soldOut.has(p.name) } })) }); }
      if (hit?.[2] === 'carts') {
        const view = (id) => ({ cart: { id: +id, lines: [...(carts.get(id) ?? [])].map(([r, n]) => ({ retailerProductId: +r, quantity: n })) } });
        if (!hit[3]) { const id = String(900 + ++s.carrefourCarts); carts.set(id, new Map()); return js(view(id), 201); }
        if (!carts.has(hit[3])) return js({}, 404);
        if (m === 'POST' && headers['x-http-method-override'] === 'PATCH') for (const l of JSON.parse(body).lines) if (!s.drop.has(String(l.retailerProductId))) carts.get(hit[3]).set(String(l.retailerProductId), l.quantity);
        return js(view(hit[3]));
      }
      if (path.startsWith('/img/')) return { status: 404, type: 'text/plain', body: '' };
      return page('קרפור לבדיקה', '<div id="cart" hidden></div>', `const f=JSON.parse(localStorage.getItem('frontend')||'{}');if(f.serverCartId&&f.cartClosed==='0')fetch('/v2/retailers/1540/branches/3003/carts/'+f.serverCartId+'?appId=4').then(r=>r.json()).then(c=>{const e=document.getElementById('cart');e.hidden=false;e.textContent=c.cart.lines.map(l=>l.retailerProductId+':'+l.quantity).join(' ')})`);
    }
  };
  const BOT = '<!doctype html><title>רק רגע...</title><p>בדיקה</p><script src="/cdn-cgi/challenge-platform/h"></script>';
  // answer: {status, type, body, location}, או null כשהחיבור נופל
  s.handle = async (shop, method, url, headers = {}, body = '') => {
    const u = new URL(url, 'https://x.invalid'); s.log.push({ shop, method, path: u.pathname });
    if (s.slow[shop]) await new Promise((r) => setTimeout(r, s.slow[shop]));
    if (s.broken[shop]) return null;
    if (s.noSearch && /catalog|search|products/.test(u.pathname) && (s.noSearch === true || ([...u.searchParams.values()].join(' ') + body).includes(s.noSearch) || /"q":"\d{13}"/.test(body))) return null;   // רק החיפוש לא עונה. טקסט: רק החיפוש שמכיל אותו, וגם חיפוש לפי ברקוד
    if (s.refuse[shop]) return { status: s.refuse[shop], type: 'text/html; charset=utf-8', body: BOT };
    const r = { status: 200, ...SHOPS[shop](method, u.pathname, u.searchParams, body, headers) }; return r.lost ? null : r;   // lost: האתר ביצע, והתשובה אבדה בדרך
  };
  s.calls = (shop, re = /./) => s.log.filter((c) => c.shop === shop && re.test(c.path)).length;
  return s;
}
