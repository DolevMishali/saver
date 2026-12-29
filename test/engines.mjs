// כל מנוע לבדו, ב-Node: בלי דפדפן, בלי מסך ובלי panel.js. הרשתות כאן מומצאות, והמוצרים מומצאים.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const file = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
globalThis.Sal = {};
// הקבצים לפי הסדר שבו התוסף טוען אותם, בלי הממשק ובלי המתאמים האמיתיים
for (const f of JSON.parse(file('manifest.json')).content_scripts[0].js.filter((x) => /^(core|engines)\/|^chains\/page/.test(x))) (0, eval)(file(f));
const { Sal } = globalThis, { parse } = Sal.parser;

const product = (code, name, more = {}) => ({ code, name, brand: '', description: '', unit: '', price: 10, method: 'BY_UNIT', sellBy: ['BY_UNIT'], qtyStep: null, inStock: true, barcode: null, ppu: null, ppuBase: null, image: null, produce: false, inCart: null, ...more });
const has = (words) => (p) => words.split(' ').every((w) => p.name.includes(w));
// shelves: { [רשת]: מוצרים, או פונקציה שמקבלת את החיפוש }
function world(shelves, { prefs = {}, saved = {} } = {}) {
  const w = {
    saved: { ...saved }, said: [], rows: [], asked: [], changes: 0,
    state: { items: [], ids: Object.keys(shelves), cur: Object.keys(shelves)[0], cheapest: false, prefs }
  };
  const chains = Object.fromEntries(Object.entries(shelves).map(([id, shelf]) => [id, {
    id, name: id,
    search: async (q) => { w.asked.push([id, q]); return structuredClone(typeof shelf === 'function' ? await shelf(q) : shelf.filter(has(q))); },
    byBarcode: async (b) => structuredClone(typeof shelf === 'function' ? [] : shelf.filter((p) => p.barcode === b))
  }]));
  w.chain = (id) => chains[id];
  w.match = Sal.engines.match({
    chain: w.chain, state: w.state, load: async (k) => w.saved[k], save: (k, v) => { w.saved[k] = structuredClone(v); },
    policyOf: () => null, savePacks: (packs) => { w.state.prefs = { ...w.state.prefs, packs }; },
    changed: () => { w.changes++; }, say: (text, undo) => w.said.push({ text, undo }), onRow: (e, what) => w.rows.push(what)
  });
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
