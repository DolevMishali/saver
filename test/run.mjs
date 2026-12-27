import assert from 'node:assert/strict';
import '../core/text.js'; import '../core/parser.js'; import '../core/matcher.js';
import '../core/clarify.js'; import '../core/basket.js'; import '../chains/registry.js';
const { parser: { parse }, matcher: { rank, quantity } } = globalThis.Sal;
const q = (t) => parse(t).map((i) => i.query);
const cases = [
  ['אני רוצה פתיתים, ירקות (מלפפון עגבנייה פלפל) וחלב', ['פתיתים', 'מלפפון', 'עגבנייה', 'פלפל', 'חלב']],
  ['פתיתים\nירקות: מלפפון, פלפל אדום\nחלב 3%', ['פתיתים', 'מלפפון', 'פלפל אדום', 'חלב 3%']],
  ['ירקות (פלפל אדום מלפפון ובצל)', ['פלפל אדום', 'מלפפון', 'בצל']],
  ['חלב (תנובה)', ['חלב תנובה']], ['לחם, חמאה וביצים', ['לחם', 'חמאה', 'ביצים']],
  ['קורנפלקס דבש ואגוזים', ['קורנפלקס דבש ואגוזים']], ['ופלים', ['ופלים']], ['- אורז\n• סוכר', ['אורז', 'סוכר']],
  ['חלב, ביצים ולחם אחיד', ['חלב', 'ביצים', 'לחם אחיד']], ['יוגורט, וופל בלגי', ['יוגורט', 'וופל בלגי']]
];
for (const [t, e] of cases) assert.deepEqual(q(t), e, t);
const one = (t) => { const { query, count, size } = parse(t)[0]; return [query, count, size?.value ?? null, size?.unit ?? null]; };
const amounts = [['2 חלב', ['חלב', 2, null, null]], ['חלב 3%', ['חלב 3%', null, null, null]], ['חלב x3', ['חלב', 3, null, null]],
  ['חצי קילו עגבניות', ['עגבניות', null, 500, 'g']], ['קילו וחצי מלפפונים', ['מלפפונים', null, 1500, 'g']], ['1.5 ק״ג תפוחים', ['תפוחים', null, 1500, 'g']],
  ['עגבניות 2 קילו', ['עגבניות', null, 2000, 'g']], ['500גרם פסטה', ['פסטה', null, 500, 'g']], ['6 קולה 1.5 ליטר', ['קולה', 6, 1500, 'ml']],
  ['2 חבילות פתיתים', ['פתיתים', 2, null, null]], ['שלוש פלפל אדום', ['פלפל אדום', 3, null, null]], ['קרטון ביצים', ['ביצים', 1, null, null]], ['קילו בצל', ['בצל', null, 1000, 'g']]];
for (const [t, e] of amounts) assert.deepEqual(one(t), e, t);
const P = (code, name, price, method, unit, x = {}) => ({ code, name, price, method, unit, brand: '', description: '', inStock: true, ppu: price, ppuBase: '1', produce: false, ...x });
const pep = [P('a', 'מארז פלפל מתוק 500 גרם', 14.9, 'BY_UNIT', '', { produce: true }), P('b', 'פלפל אדום', 8.9, 'BY_WEIGHT', '', { produce: true }), P('c', 'פלפל חריף', 10.9, 'BY_WEIGHT', '', { produce: true })];
assert.equal(rank(parse('פלפל')[0], pep)[0].code, 'b');
assert.equal(rank(parse('פלפל חריף')[0], pep)[0].code, 'c');
assert.equal(rank(parse('פלפל')[0], pep, { remembered: 'a' })[0].code, 'a');
assert.equal(rank(parse('עגבנייה')[0], [P('x', 'עגבניות שרי', 9, 'BY_UNIT', ''), P('y', 'עגבניה', 9, 'BY_WEIGHT', '')])[0].code, 'y');
const milk = P('m', 'חלב', 7, 'BY_UNIT', '1 ליטר'), eggs = P('e', 'ביצים L', 14, 'BY_UNIT', '12 יחידות');
assert.equal(quantity(parse('2 ליטר חלב')[0], milk).qty, 2); assert.equal(quantity(parse('12 ביצים')[0], eggs).qty, 1); assert.equal(quantity(parse('2 ביצים')[0], eggs).qty, 2);
assert.deepEqual(quantity(parse('3 פלפל')[0], pep[1]), { qty: 3, method: 'BY_UNIT' }); assert.deepEqual(quantity(parse('חצי קילו פלפל')[0], pep[1]), { qty: .5, method: 'BY_WEIGHT' });
assert.deepEqual(one('חלב 3 אחוז'), ['חלב 3%', null, null, null]);

// שאלות חידוד: רק לפריט כללי
const { ask, recall, remember } = globalThis.Sal.clarify;
for (const t of ['חלב', '2 חלב', 'שמנת', 'ביצים', '12 ביצים', 'גבינה']) assert.ok(ask(parse(t)[0].query), t);
for (const t of ['חלב 3%', 'שוקולד חלב', 'חלב סויה', 'שמנת מתוקה', 'ביצים L', 'גבינה צהובה', 'לחם']) assert.equal(ask(parse(t)[0].query), null, t);

// זיכרון: פורמט ישן וחדש
assert.equal(recall({}, 'חלב'), null);
assert.deepEqual(recall({ [globalThis.Sal.text.key('חלב')]: 'P_1' }, 'חלב'), { code: 'P_1', query: 'חלב' });
assert.deepEqual(recall(remember({}, 'חלב', 'P_2', 'חלב 3%'), 'חלב'), { code: 'P_2', query: 'חלב 3%' });
assert.deepEqual(recall(remember({}, 'ביצים', null, 'ביצים L'), 'ביצה'), { code: null, query: 'ביצים L' });

// קפיצת כמות ושיטות מכירה
const { step } = globalThis.Sal.matcher, two = ['BY_WEIGHT', 'BY_UNIT'];
const kg = (x) => P('k', 'מלפפון', 5, 'BY_WEIGHT', '', x), u = (x) => P('u', 'פלפל', 5, 'BY_UNIT', '', x);
assert.equal(quantity(parse('700 גרם מלפפון')[0], kg({ qtyStep: .5, sellBy: two })).qty, 1);
assert.equal(quantity(parse('חצי קילו מלפפון')[0], kg({ qtyStep: .1, sellBy: two })).qty, .5);
assert.equal(quantity(parse('700 גרם מלפפון')[0], kg({ qtyStep: null, sellBy: two })).qty, .7);
assert.equal(quantity(parse('3 מלפפון')[0], kg({ qtyStep: .5, sellBy: two })).qty, 3);
assert.equal(quantity(parse('3 מלפפון')[0], kg({ sellBy: ['BY_WEIGHT'] })).method, 'BY_WEIGHT');
assert.equal(quantity(parse('5 פלפל')[0], u({ qtyStep: 2, sellBy: ['BY_UNIT'] })).qty, 6);
assert.deepEqual([step(kg({}), 'BY_WEIGHT'), step(kg({ qtyStep: .1 }), 'BY_WEIGHT'), step(kg({ qtyStep: .1 }), 'BY_UNIT')], [.5, .1, 1]);

// סכומים והשוואה
const { total, compare } = globalThis.Sal.basket;
const row = (pick, qty, method = pick?.method, on = true) => ({ pick, qty, method, on });
const pack = P('p', 'עוף', 40, 'BY_PACKAGE', '');
assert.deepEqual(total([row(milk, 2), row(kg({}), 1.5), row(pack, 1), row(kg({}), 3, 'BY_UNIT'), row(eggs, 1, 'BY_UNIT', false), row(null, 1, null, false)]),
  { sum: 21.5, count: 4, unpriced: 2, missing: 1 });
assert.equal(compare([{ id: 'a', name: 'a', rows: [row(milk, 1)] }])[0].diff, null);
assert.deepEqual(compare([{ id: 'a', name: 'a', rows: [row(milk, 1)] }, { id: 'b', name: 'b', rows: [row(milk, 2)] }, { id: 'c', name: 'c', rows: [row(null, 1, null, false)] }]).map((b) => b.diff), [0, 7, null]);
assert.equal(globalThis.Sal.registry.length, 6); assert.ok(globalThis.Sal.registry.every((c) => !c.ready));
console.log('ok');
