// כל מנוע לבדו, ב-Node: בלי דפדפן, בלי מסך ובלי panel.js. הרשתות כאן מומצאות, והמוצרים מומצאים.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const file = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
globalThis.Sal = {};
// הקבצים לפי הסדר שבו האפליקציה טוענת אותם, בלי הממשק ובלי המתאמים האמיתיים
const files = file('android/build-assets.mjs').match(/\['core\/text\.js'[^\]]*\]/)[0].match(/[a-z]+\/[a-z]+\.js|panel\.js/g);
for (const f of files.filter((x) => /^(core|engines)\/|^chains\/page/.test(x))) (0, eval)(file(f));
const { Sal } = globalThis, { parse } = Sal.parser;

const product = (code, name, more = {}) => ({ code, name, brand: '', description: '', unit: '', price: 10, method: 'BY_UNIT', sellBy: ['BY_UNIT'], qtyStep: null, inStock: true, barcode: null, ppu: null, ppuBase: null, image: null, produce: false, inCart: null, ...more });
const has = (words) => (p) => words.split(' ').every((w) => p.name.includes(w));
// shelves: { [רשת]: מוצרים, או פונקציה שמקבלת את החיפוש }
function world(shelves, { prefs = {}, saved = {}, shops = {} } = {}) {
  const w = {
    saved: { ...saved }, said: [], rows: [], asked: [], changes: 0, sent: [], loggedIn: true, carts: Object.fromEntries(Object.keys(shelves).map((id) => [id, new Map()])),
    state: { items: [], ids: Object.keys(shelves), cur: Object.keys(shelves)[0], cheapest: false, prefs }
  };
  const chains = Object.fromEntries(Object.entries(shelves).map(([id, shelf]) => [id, {
    id, name: id,
    search: async (q) => { w.asked.push([id, q]); return structuredClone(typeof shelf === 'function' ? await shelf(q) : shelf.filter(has(q))); },
    needsLogin: false, checkoutUrl: 'https://example.com', openCheckout: () => { throw new Error('אסור: המנוע פתח את דף התשלום'); },
    loggedIn: async () => w.loggedIn,
    cart: async () => { if (w.unread && w.sent.length) throw Sal.site.fail('הסל לא נקרא', { kind: 'net' }); return { items: [...w.carts[id]].map(([code, qty]) => ({ code, qty })) }; },
    add: async (code, method, qty) => { w.sent.push([id, code, qty]); if (w.refuse === code) throw Sal.site.fail('האתר סירב', { kind: 'refused' }); w.carts[id].set(code, w.limit?.[code] ?? qty); if (w.limit?.[code]) throw Sal.site.fail('האתר עדכן כמות', { kind: 'qty', asked: qty, got: w.limit[code] }); if (w.lost === code) throw Sal.site.fail('האתר לא ענה', { kind: 'timeout' }); return { items: [...w.carts[id]].map(([code, qty]) => ({ code, qty })) }; },
    byBarcode: async (b) => structuredClone(typeof shelf === 'function' ? [] : shelf.filter((p) => p.barcode === b))
  }]));
  w.chain = (id) => chains[id];
  w.match = Sal.engines.match({
    chain: w.chain, state: w.state, load: async (k) => w.saved[k], save: (k, v) => { w.saved[k] = structuredClone(v); },
    policyOf: () => null, savePacks: (packs) => { w.state.prefs = { ...w.state.prefs, packs }; },
    changed: () => { w.changes++; }, say: (text, undo) => w.said.push({ text, undo }), onRow: (e, what) => w.rows.push(what)
  });
  w.list = Sal.engines.list({ state: w.state, match: w.match, fetchPage: async () => w.page, onRow: (e, what) => w.rows.push(what) });
  w.compare = Sal.engines.compare({ state: w.state, chain: w.chain, shopInfo: (id) => shops[id] ?? {} });
  w.fill = Sal.engines.fill({
    state: w.state, chain: w.chain, shopInfo: (id) => shops[id] ?? {}, checkLogin: true, match: w.match, compare: w.compare,
    load: async (k) => w.saved[k], save: (k, v) => { w.saved[k] = structuredClone(v); }, policyOf: () => null, changed: () => { w.changes++; }
  });
  w.ready = () => Promise.all(w.state.ids.flatMap((id) => [w.match.memory(id), w.fill.open(id)]));
  // ממלא כמו שהמסך עושה. halt: אחרי כמה מוצרים המשתמש עוצר
  w.run = async (id, halt = Infinity) => {
    let result, begun = 0;
    const todo = w.fill.plan(id), marks = [];
    await w.fill.exclusive(id, async () => { result = await w.fill.run(id, todo, { halted: () => begun >= halt, phase() {}, item(i, state) { marks[i] = state; if (state !== 'now') begun++; } }); });
    return { ...result, marks };
  };
  w.add = async (text) => {
    const list = parse(text).map((item, i) => ({ n: w.state.items.length + i + 1, item, rows: {} }));
    w.state.items = [...list, ...w.state.items];
    for (const id of w.state.ids) await w.match.memory(id);
    await Promise.all(list.map((e) => w.match.search(e)));
    return list[0];
  };
  return w;
}

test('אף מנוע לא מכיר מסך', () => {
  for (const f of readdirSync(new URL('../engines/', import.meta.url))) {
    const code = file('engines/' + f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\b(document|window|localStorage|desk)\b|Sal\.(ui|parts|screens)\b/, f);
  }
  assert.equal(globalThis.document, undefined);
});

test('התאמה: מוצר מתאים נבחר, ומוצר מסוג אחר מחכה לתשובה', async () => {
  const w = world({ א: [product('1', 'טונה לחתול', { brand: 'לה קט' })], ב: [product('2', 'טונה בשמן', { unit: '160 גרם' })] });
  const e = await w.add('טונה');
  assert.equal(e.rows.א.on, false);
  assert.equal(e.rows.ב.on, true);
  assert.equal(e.rows.ב.pick.code, '2');
});

test('התאמה: אותה מילה בכתיב אחר', async () => {
  const shelf = [product('7', 'פטרוזליה', { produce: true })];
  const w = world({ א: () => shelf });
  const e = await w.add('פטרוזיליה');
  assert.equal(e.rows.א.on, true);
});

test('התאמה: שתי הרשתות עוברות לאותו ברקוד', async () => {
  const both = '7290004127329';
  const w = world({
    א: [product('a1', 'סוכר לבן', { barcode: '7290000066318', unit: '1 ק"ג' }), product('a2', 'סוכר לבן דק', { barcode: both, unit: '1 ק"ג' })],
    ב: [product('b2', 'סוכר לבן דק', { barcode: both, unit: '1 ק"ג' })]
  });
  const e = await w.add('סוכר לבן');
  assert.deepEqual(Object.values(e.rows).map((r) => r.pick.barcode), [both, both]);
});

test('התאמה: בחירה נשמרת, וחוזרת בפעם הבאה', async () => {
  const shelf = [product('1', 'פסטה פנה', { brand: 'אסם', unit: '500 גרם' }), product('2', 'פסטה פנה', { brand: 'ברילה', unit: '500 גרם' })];
  const w = world({ א: shelf }), e = await w.add('פסטה פנה'), r = e.rows.א;
  const other = r.options.find((o) => o !== r.pick);
  w.match.choose(e, r, other);
  assert.equal(w.rows.at(-1), 'closed');
  assert.ok(w.saved['picks:א']);
  const next = world({ א: shelf }, { saved: w.saved }), again = await next.add('פסטה פנה');
  assert.equal(again.rows.א.pick.code, other.code);
  assert.equal(again.rows.א.learned, true);
});

test('התאמה: כשהמשתמש כיבה זכירה, דבר לא נשמר', async () => {
  const w = world({ א: [product('1', 'פסטה פנה'), product('2', 'פסטה פנה מלאה')] }, { prefs: { remember: false } }), e = await w.add('פסטה פנה');
  w.match.choose(e, e.rows.א, e.rows.א.options[0]);
  assert.equal(w.saved['picks:א'], undefined);
});

test('התאמה: רשת שלא עונה לא עוצרת את השנייה', async () => {
  const w = world({ א: () => { throw Sal.site.fail('האתר לא עונה', { kind: 'net' }); }, ב: [product('2', 'מלח שולחן')] }), e = await w.add('מלח');
  assert.equal(e.rows.א.error, 'האתר לא עונה');
  assert.equal(e.rows.א.on, false);
  assert.equal(e.rows.ב.on, true);
});

test('התאמה: תשובה שהגיעה אחרי שהפריט נמחק לא נכנסת', async () => {
  let answer;
  const w = world({ א: () => new Promise((done) => { answer = () => done([product('1', 'מלח שולחן')]); }) });
  const wait = w.add('מלח');
  while (!answer) await new Promise((r) => setTimeout(r));
  const [e] = w.state.items;
  w.state.items = [];
  answer();
  await wait;
  assert.deepEqual(e.rows, {});
});

test('התאמה: אותו מוצר פעמיים הוא שורה אחת בכמות גדולה יותר', async () => {
  const w = world({ א: () => [product('1', 'קוטג תנובה 5%', { unit: '250 גרם' })] });
  await w.add('קוטג');
  await w.add('קוטג תנובה');
  assert.equal(w.state.items.length, 1);
  assert.equal(w.state.items[0].rows.א.qty, 2);
  assert.match(w.said.at(-1).text, /כבר ברשימה/);
});

test('התאמה: לא יותר משלושה חיפושים במקביל ברשת', async () => {
  let now = 0, most = 0;
  const w = world({ א: async (q) => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 2)); now--; return [product(q, q)]; } });
  await w.add('מלח, סוכר, קמח, אורז, פסטה, טחינה');
  assert.equal(most, 3);
});

// ממתינים עד שכל השורות נבדקו
const calm = async (w) => {
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 1));
    if (w.state.items.every((e) => !e.aligning && w.state.ids.every((id) => e.rows[id] && !e.rows[id].busy))) return;
  }
  assert.fail('החיפוש לא הסתיים');
};
const basics = () => [product('1', 'מלח שולחן', { unit: '1 ק"ג' }), product('2', 'אורז פרסי', { unit: '1 ק"ג' }), product('3', 'קוטג תנובה 5%', { unit: '250 גרם' })];
const queries = (w) => w.state.items.map((e) => e.item.query);

test('רשימה: הוספה, איחוד עם מה שכבר יש, וביטול', async () => {
  const w = world({ א: basics() });
  await w.ready();
  assert.equal(w.list.add('מלח, 2 אורז'), 2);
  await calm(w);
  assert.deepEqual(queries(w), ['מלח', 'אורז']);
  const undo = w.list.put(w.list.fromText('3 אורז, קוטג'));
  await calm(w);
  const rice = () => w.list.byName('אורז').rows.א.qty;
  assert.equal(rice(), 5);
  assert.deepEqual(queries(w), ['קוטג', 'מלח', 'אורז']);
  undo();
  assert.equal(rice(), 2);
  assert.deepEqual(queries(w), ['מלח', 'אורז']);
});

test('רשימה: הסרה וניקוי חוזרים בדיוק למקום', async () => {
  const w = world({ א: basics() });
  await w.ready();
  w.list.add('מלח, אורז, קוטג');
  await calm(w);
  const back = w.list.remove(w.list.byName('אורז'));
  assert.deepEqual(queries(w), ['מלח', 'קוטג']);
  back();
  assert.deepEqual(queries(w), ['מלח', 'אורז', 'קוטג']);
  const undo = w.list.clear();
  assert.deepEqual(queries(w), []);
  undo();
  assert.equal(queries(w).length, 3);
});

test('רשימה: שינוי כמות חל על כל הרשתות, ומתחת לאחת השורה יורדת', async () => {
  const w = world({ א: basics(), ב: basics() });
  await w.ready();
  w.list.add('מלח');
  await calm(w);
  const [e] = w.state.items;
  assert.equal(w.list.change(e, 1), true);
  assert.deepEqual([e.rows.א.qty, e.rows.ב.qty], [2, 2]);
  assert.equal(w.list.change(e, -1), true);
  assert.equal(w.list.change(e, -1), false);
});

test('רשימה: עריכה מחפשת מחדש, ומה שנוסף אחרי פסיק הוא שורה חדשה', async () => {
  const w = world({ א: basics() });
  await w.ready();
  w.list.add('מלחח');
  await calm(w);
  await w.list.edit(w.state.items[0], 'מלח, קוטג');
  await calm(w);
  assert.ok(w.rows.includes('replaced'));
  assert.deepEqual(queries(w).sort(), ['מלח', 'קוטג']);
  assert.ok(w.state.items.every((e) => e.rows.א.on));
});

test('רשימה: מה שנשמר נטען חזרה עם הבחירה והכמות', async () => {
  const w = world({ א: basics() });
  Sal.chains = { א: {} };
  await w.ready();
  w.list.add('4 מלח');
  await calm(w);
  w.match.choose(w.state.items[0], w.state.items[0].rows.א, w.state.items[0].rows.א.pick);
  const kept = structuredClone(w.list.snapshot()), next = world({ א: basics() });
  await next.ready();
  next.list.restore(kept);
  await calm(next);
  const r = next.state.items[0].rows.א;
  assert.deepEqual([r.pick.code, r.qty, r.on], ['1', 4, true]);
});

test('רשימה: מתכון, מהדבקה ומדף', async () => {
  const w = world({ א: basics() });
  const typed = await w.list.fromRecipe('כוס אורז\nכפית מלח');
  assert.deepEqual(typed.list.map((x) => x.item.query), ['אורז', 'מלח']);
  assert.ok(typed.list.every((x) => x.item.units));
  // קריאת ה-HTML צריכה דפדפן, ולכן היא נבדקת במסלולים (test/e2e). כאן: מה קורה עם מה שנקרא
  const { fromHtml } = Sal.recipe;
  Sal.recipe.fromHtml = (page) => page;
  try {
    w.page = { name: 'אורז לבן', lines: ['2 כוסות אורז'] };
    const page = await w.list.fromRecipe('https://example.com/rice');
    assert.deepEqual([page.name, page.list[0].item.query], ['אורז לבן', 'אורז']);
    w.page = null;
    await assert.rejects(w.list.fromRecipe('https://example.com/none'), /לא מצאתי כאן רשימת מרכיבים/);
  } finally { Sal.recipe.fromHtml = fromHtml; }
  const there = await w.list.probe(typed.list[0].item);
  assert.deepEqual([there.sure, there.maybe, w.state.items.length], [['א'], false, 0]);   // בודק מה יש, ולא נוגע ברשימה
});

test('רשימה: הקלטה, מה נכנס ומה מוצע בצד', () => {
  const w = world({ א: [] }), hear = (text) => Sal.speech.extend([], { text, seg: 1 }, {});
  const plain = w.list.fromSpeech(hear('שתי חבילות פסטה ומלח'));
  assert.deepEqual(plain.items.map((x) => [x.query, x.count]), [['פסטה', 2], ['מלח', null]]);
  assert.equal(plain.clear, true);
  const odd = w.list.fromSpeech(hear('פלוניקס'));
  assert.deepEqual([odd.items.length, odd.offers.length, odd.clear], [0, 1, false]);
});

test('רשימה: תמונה, רק מה שבטוח מסומן מראש', () => {
  const word = (t, x, y, h = 0.06, c = 0.95) => ({ t, c, x, y, w: 0.3, h });
  const seen = { turn: 0, items: [{ k: 26, s: 0.9, b: [0.05, 0.1, 0.45, 0.9] }, { k: 26, s: 0.9, b: [0.55, 0.1, 0.95, 0.9] }], texts: [word('פסטה', 0.25, 0.4, 0.12), word('פנה', 0.25, 0.55, 0.08), word('500 גרם', 0.25, 0.8), word('תה', 0.75, 0.4, 0.05, 0.62)] };
  const found = world({ א: [] }).list.fromPhoto(seen);
  assert.equal(found[0].item.query, 'פסטה פנה');
  assert.deepEqual(found.map((f) => f.on), [true, false]);
});

const both = '7290004127329', other = '7290000066318';
const filled = async (shelves, text, options) => {
  const w = world(shelves, options);
  await w.ready();
  w.list.add(text);
  await calm(w);
  return w;
};

test('השוואה: סל מלא בשתי הרשתות, כולל משלוח', async () => {
  const w = await filled({
    א: [product('1', 'מלח שולחן', { price: 5, barcode: both, unit: '1 ק"ג' }), product('2', 'אורז פרסי', { price: 12, barcode: other, unit: '1 ק"ג' })],
    ב: [product('3', 'מלח שולחן', { price: 4, barcode: both, unit: '1 ק"ג' }), product('4', 'אורז פרסי', { price: 10, barcode: other, unit: '1 ק"ג' })]
  }, 'מלח, אורז', { shops: { א: { delivery: 20 }, ב: { delivery: 25 } } });
  const a = w.compare.answer();
  assert.equal(a.title, 'א זול ב-2.00 ₪, כולל משלוח');   // 17 ועוד 20, מול 14 ועוד 25
  assert.deepEqual(a.overview.map((x) => x.text), ['37.00 ₪ כולל משלוח', '39.00 ₪ כולל משלוח']);
  assert.deepEqual(a.outs, []);
  assert.equal(a.cover, 'בכל השורות זה בדיוק אותו מוצר, לפי ברקוד.');
  const t = w.compare.table();
  assert.deepEqual(t.lines.find((x) => x.entry.item.query === 'מלח').cells.map((c) => [c.text, c.win]), [['5.00', false], ['4.00', true]]);
});

test('השוואה: מה שחסר ברשת אחת יוצא מהסכום בשתיהן, עם סיבה', async () => {
  const w = await filled({
    א: [product('1', 'מלח שולחן', { price: 5, barcode: both, unit: '1 ק"ג' }), product('2', 'אורז פרסי', { price: 12, unit: '1 ק"ג' })],
    ב: [product('3', 'מלח שולחן', { price: 4, barcode: both, unit: '1 ק"ג' })]
  }, 'מלח, אורז');
  const a = w.compare.answer();
  assert.equal(a.title, 'ב זול ב-1.00 ₪ ב-1 מתוך 2 מוצרים');
  assert.deepEqual(a.outs, [{ name: 'אורז', why: 'לא נמצא בב' }]);
  assert.deepEqual(a.overview.map((x) => x.text), ['5.00 ₪ לפני משלוח', '4.00 ₪ לפני משלוח']);
});

test('השוואה: לא משנה את השורות, ולא פונה לרשתות', async () => {
  const w = await filled({ א: basics(), ב: basics() }, 'מלח, אורז, קוטג');
  const strip = () => JSON.stringify(w.state.items.map((e) => e.rows)), before = strip(), asked = w.asked.length, { changes } = w;
  w.compare.answer();
  w.compare.table();
  assert.deepEqual([strip() === before, w.asked.length, w.changes], [true, asked, changes]);
});

test('השוואה: בזמן חיפוש אין הכרעה', async () => {
  const w = await filled({ א: basics(), ב: basics() }, 'מלח');
  w.state.items[0].rows.ב.busy = true;
  assert.equal(w.compare.loading('ב'), true);
  assert.equal(w.compare.priceIssue(w.state.items[0].rows.ב), 'בודקים מחיר…');
  assert.equal(w.compare.table().sub, 'עוד מחפש מוצרים…');
});

const old = (w) => { for (const e of w.state.items) for (const r of Object.values(e.rows)) r.checkedAt = 0; };   // כאילו עברו יותר משתי דקות

test('מילוי: רק מה שוודאי נשלח, ומה שמחכה להחלטה נשאר בחוץ', async () => {
  const w = await filled({ א: [...basics(), product('9', 'טונה לחתול', { brand: 'לה קט' })] }, 'מלח, 3 אורז, טונה');
  assert.deepEqual(w.fill.toCheck('א').map((e) => e.item.query), ['טונה']);
  const r = await w.run('א');
  assert.equal(r.kind, 'done');
  assert.deepEqual(Object.fromEntries(w.carts.א), { 1: 1, 2: 3 });
  const s = w.fill.summary('א', r);
  assert.deepEqual(s.out, ['טונה']);
  assert.equal(s.bill.big, 40);
});

test('מילוי: שוב, בלי שינוי, לא שולח דבר פעם שנייה', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז');
  await w.run('א');
  assert.equal(w.sent.length, 2);
  assert.equal((await w.run('א')).kind, 'done');
  assert.equal(w.sent.length, 2);
});

test('מילוי: מחיר שעלה נאמר לפני שמשהו נשלח', async () => {
  const shelf = basics(), w = await filled({ א: shelf }, 'מלח, אורז');
  old(w);
  shelf[0].price = 13;
  const r = await w.run('א');
  assert.equal(r.kind, 'news');
  assert.deepEqual([r.news.before, r.news.after, w.sent.length], [20, 23, 0]);
  assert.equal((await w.run('א')).kind, 'done');   // המשתמש ראה, ולא שואלים שוב
  assert.equal(w.sent.length, 2);
});

test('מילוי: תקלת רשת בבדיקה החוזרת היא לא "אזל"', async () => {
  let broken = false;
  const w = await filled({ א: (q) => { if (broken) throw Sal.site.fail('האתר לא עונה', { kind: 'net' }); return basics().filter(has(q)); } }, 'מלח');
  old(w);
  broken = true;
  const r = await w.run('א');
  assert.equal(r.kind, 'news');
  assert.deepEqual([r.news.missed.length, w.state.items[0].rows.א.pick.code, w.sent.length], [1, '1', 0]);
  w.fill.vouch(r.news);   // המשתמש בחר להמשיך לפי המחיר הקודם
  assert.equal((await w.run('א')).kind, 'done');
  assert.equal(w.sent.length, 1);
});

test('מילוי: בלי חיבור לחשבון שום דבר לא נשלח', async () => {
  const w = await filled({ א: basics() }, 'מלח');
  w.chain('א').needsLogin = true;
  w.loggedIn = false;
  assert.equal((await w.run('א')).kind, 'login');
  assert.equal(w.sent.length, 0);
});

test('מילוי: מוצר שהאתר סירב לו נרשם, והשאר נכנסים', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז, קוטג');
  w.refuse = '2';
  const r = await w.run('א');
  assert.deepEqual([r.good.length, r.failed.map((f) => f.why)], [2, ['האתר סירב']]);
  assert.equal(r.marks.filter((m) => m === 'fail').length, 1);
});

test('מילוי: עצירה באמצע לא ממשיכה לשלוח', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז, קוטג'), r = await w.run('א', 1);
  assert.deepEqual([r.kind, r.begun, w.sent.length], ['stopped', true, 1]);
});

test('מילוי: כמות שהמשתמש שם באתר לא נדרסת בלי שאלה', async () => {
  const w = await filled({ א: basics() }, 'מלח');
  w.carts.א.set('1', 7);
  const r = await w.run('א');
  assert.equal(r.kind, 'check');
  assert.deepEqual([w.carts.א.get('1'), w.sent.length], [7, 0]);
});

test('מילוי: מה שהוסר באתר לא חוזר, ומה שירד מהרשימה נאמר', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז');
  await w.run('א');
  w.carts.א.delete('1');
  const r = await w.run('א');
  assert.deepEqual([r.gone.map((g) => g.r.pick.code), w.sent.length], [['1'], 2]);
  w.list.remove(w.list.byName('אורז'));
  assert.match(w.fill.leftovers()[0].text, /עדיין בסל באתר א, ולא ברשימה: אורז פרסי/);
  w.fill.dismiss();
  assert.deepEqual(w.fill.leftovers(), []);
});

test('מילוי: שתי לחיצות לא ממלאות פעמיים', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז');
  await Promise.all([w.run('א'), w.run('א')]);
  assert.equal(w.sent.length, 2);
});

test('מילוי: האתר לא ענה, אבל המוצר מופיע בסל אחר כך: הוא נכנס', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז');
  w.lost = w.fill.plan('א')[0].r.pick.code;   // הראשון שנשלח. התשובה על השני כבר מראה את שניהם
  const r = await w.run('א');
  assert.deepEqual([r.good.length, r.failed.length], [2, 0]);
});

test('מילוי: האתר לא ענה על המוצר האחרון, אבל הוסיף אותו: הסל נקרא שוב, והוא נחשב', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז'), last = w.fill.plan('א').at(-1).r;
  w.lost = last.pick.code;
  const r = await w.run('א');
  assert.deepEqual([r.good.length, r.failed.length], [2, 0]);
  w.list.remove(w.state.items.find((e) => e.rows.א === last));
  assert.match(w.fill.leftovers()[0].text, /עדיין בסל באתר א/);
});

test('מילוי: האתר לא ענה, וגם הסל לא נקרא: לא טוענים שנכנס, והרישום נשאר', async () => {
  const w = await filled({ א: basics() }, 'מלח, אורז'), last = w.fill.plan('א').at(-1).r;
  Object.assign(w, { lost: last.pick.code, unread: true });
  const r = await w.run('א');
  assert.deepEqual([r.good.length, r.failed.length], [1, 1]);
  assert.deepEqual(Object.keys(w.saved['cart:א']).sort(), ['1', '2']);
  w.list.remove(w.state.items.find((e) => e.rows.א === last));
  assert.match(w.fill.leftovers()[0].text, /כדאי לבדוק שם/);
});

test('מילוי: האתר הכניס כמות אחרת מהמוצר האחרון: הרישום לא נמחק', async () => {
  const w = await filled({ א: basics() }, '5 מלח'), { code } = w.fill.plan('א')[0].r.pick;
  w.limit = { [code]: 2 };
  const r = await w.run('א');
  assert.equal(r.failed.length, 1);
  assert.equal(w.saved['cart:א'][code]?.qty, 2);
});
