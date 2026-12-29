import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cases as packaged, measure } from './packaged.mjs';
import '../core/text.js'; import '../core/log.js'; import '../core/trace.js'; import '../chains/page.js'; import '../core/parser.js'; import '../core/ranges.js'; import '../core/request.js'; import '../core/matcher.js'; import '../core/barcode.js';
import '../core/clarify.js'; import '../core/basket.js'; import '../core/review.js'; import '../core/ledger.js'; import '../core/align.js'; import '../core/like.js'; import '../core/words.js'; import '../core/speech.js'; import '../core/recorder.js'; import '../core/live.js'; import '../core/labels.js'; import '../core/scan.js'; import '../core/version.js'; import '../core/art.js'; import '../chains/registry.js'; import '../core/recipe.js';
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
// מוצר זכור שאזל: תחליף ודאי במלאי מנצח, תחליף חלש לא, וכשכולם אזלו הזכור נשאר ראשון
const milkOos = P('m1', 'חלב 3% תנובה', 7.2, 'BY_UNIT', '1 ליטר', { inStock: false });
assert.equal(rank(parse('חלב 3%')[0], [milkOos, P('m2', 'חלב 3% טרה', 7.4, 'BY_UNIT', '1 ליטר')], { remembered: 'm1' })[0].code, 'm2');
assert.equal(rank(parse('חלב 3%')[0], [milkOos, P('m3', 'משקה חלב שקדים', 11.9, 'BY_UNIT', '1 ליטר')], { remembered: 'm1' })[0].code, 'm1');
assert.equal(rank(parse('חלב 3%')[0], [P('m2', 'חלב 3% טרה', 7.4, 'BY_UNIT', '1 ליטר', { inStock: false }), milkOos], { remembered: 'm1' })[0].code, 'm1');
assert.equal(rank(parse('חלב 3%')[0], [{ ...milkOos, inStock: true }, P('m2', 'חלב 3% טרה', 6.9, 'BY_UNIT', '1 ליטר')], { remembered: 'm1' })[0].code, 'm1');
assert.equal(rank(parse('חלב 3%')[0], [P('m1', 'חלב 3% בקרטון', 7.2, 'BY_UNIT', '1 ליטר', { inStock: false }), P('m4', 'חלב 3% בקרטון גדול', 13.4, 'BY_UNIT', '2 ליטר'), P('m2', 'חלב 3% טרה', 7.4, 'BY_UNIT', '1 ליטר')], { remembered: 'm1' })[0].code, 'm2');
assert.equal(rank(parse('עגבנייה')[0], [P('x', 'עגבניות שרי', 9, 'BY_UNIT', ''), P('y', 'עגבניה', 9, 'BY_WEIGHT', '')])[0].code, 'y');
// "הכי זול": לא קופץ לגרסה מיוחדת שלא ביקשו, לא מחליף בשביל פער זניח, ומסמן כשכן החליף
const cheapMilk = (code, name, ppu) => P(code, name, ppu, 'BY_UNIT', '1 ליטר', { ppu, ppuBase: 'ליטר' });
assert.equal(rank(parse('חלב 3%')[0], [cheapMilk('a', 'חלב 3% תנובה', 7), cheapMilk('b', 'חלב 3% אורגני', 5)], { cheap: true })[0].code, 'a');
assert.equal(rank(parse('חלב 3%')[0], [cheapMilk('a', 'חלב 3% תנובה', 7), cheapMilk('b', 'חלב 3% טרה', 6.9)], { cheap: true })[0].code, 'a');
const cheapPick = rank(parse('חלב 3%')[0], [cheapMilk('a', 'חלב 3% תנובה', 7), cheapMilk('b', 'חלב 3% טרה', 6)], { cheap: true })[0];
assert.equal(cheapPick.code, 'b'); assert.deepEqual(cheapPick.cheaper, { than: 'חלב 3% תנובה', pct: 14 });
assert.equal(rank(parse('חלב 3% אורגני')[0], [cheapMilk('a', 'חלב 3% אורגני תנובה', 8), cheapMilk('b', 'חלב 3% אורגני טרה', 7)], { cheap: true })[0].code, 'b'); // ביקשו אורגני: מותר
assert.equal(rank(parse('חלב 3%')[0], [cheapMilk('a', 'חלב 3% תנובה', 7), cheapMilk('b', 'חלב 3% טרה', 6)], { cheap: true, remembered: 'a' })[0].code, 'a'); // זכור לא מוחלף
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
assert.deepEqual([step(kg({ produce: true }), 'BY_WEIGHT'), step(kg({ produce: true, qtyStep: .1 }), 'BY_WEIGHT'), step(kg({ qtyStep: .1 }), 'BY_WEIGHT'), step(kg({ qtyStep: .1 }), 'BY_UNIT')], [.5, .5, .1, 1]);

// גבינה במשקל: לא קילו ב-86 ש"ח. נתונים אמיתיים משופרסל
const { portions, packPrice } = globalThis.Sal.matcher;
const loose = P('w', 'גבינה צהובה 15% נעם', 86, 'BY_WEIGHT', 'מחיר לפי משקל', { qtyStep: .1, sellBy: two }), sliced = P('v', 'פרוסות גבינה צהובה 15%', 21.9, 'BY_UNIT', '200 גרם');
const cheese = parse('גבינה צהובה 15 אחוז')[0];
assert.equal(rank(cheese, [loose, sliced])[0].code, 'v');
assert.equal(quantity(cheese, loose).qty, .2);
assert.equal(quantity(parse('300 גרם גבינה צהובה')[0], loose).qty, .3);
assert.equal(quantity(parse('חזה עוף')[0], P('c', 'חזה עוף טרי', 39.9, 'BY_WEIGHT', '')).qty, 1);
assert.equal(quantity(parse('מלפפון')[0], kg({ produce: true })).qty, 1);
assert.deepEqual([portions(loose), portions(kg({ qtyStep: .5 }))], [[.1, .2, .3, .5, 1], [.5, 1]]);
assert.deepEqual([packPrice(P('k', 'נעם פרוס', 86, 'BY_PACKAGE', 'כ- 200 גרם')), packPrice(P('k', 'עוף', 40, 'BY_PACKAGE', '')), packPrice(milk)], [17.2, null, null]);
assert.equal(globalThis.Sal.clarify.alias('גמבות'), 'פלפל אדום'); assert.equal(globalThis.Sal.clarify.alias('במבה'), null);

// סכומים והשוואה
const { total } = globalThis.Sal.basket;
const row = (pick, qty, method = pick?.method, on = true) => ({ pick, qty, method, on });
const pack = P('p', 'עוף', 40, 'BY_PACKAGE', '');
assert.deepEqual(total([row(milk, 2), row(kg({}), 1.5), row(pack, 1), row(kg({}), 3, 'BY_UNIT'), row(eggs, 1, 'BY_UNIT', false), row(null, 1, null, false)]),
  { sum: 21.5, count: 4, unpriced: 2, missing: 1 });
// פיצול בין רשתות: כל פריט איפה שזול, חיסכון מול הסל השלם הזול
const { split } = globalThis.Sal.basket, pricedRow = (price) => row(P('x', 'מוצר', price, 'BY_UNIT', ''), 1);
assert.deepEqual(split([[pricedRow(10), pricedRow(20)], [pricedRow(14), pricedRow(12)]]),
  { sum: 22, saving: 4, parts: [{ count: 1, sum: 10 }, { count: 1, sum: 12 }] });
assert.equal(split([[pricedRow(10), pricedRow(20)], [pricedRow(14), pricedRow(22)]]), null); // הכול זול באותה רשת
assert.equal(split([[pricedRow(10)]]), null);
assert.equal(split([[pricedRow(10), row(null, 1, null, false)], [pricedRow(14), row(null, 1, null, false)]]), null); // פריט בלי מחיר
assert.equal(split([[pricedRow(10), pricedRow(20)], [pricedRow(14), row(pack, 1)]]), null); // סל שני לא שלם
// הכלל האחד: מוצר נכנס לסכום שמשווים רק כשיש לו מחיר והוא בר השוואה בכל הרשתות. אחרת הוא יוצא בכולן, מכל סיבה
{
  const { rankQuotes } = globalThis.Sal.basket, yes = () => true, shops = (...l) => l.map((rows, i) => ({ id: 'abc'[i], name: 'אבג'[i], rows })), part = (l, fair = yes) => { const { part: p, gap, whole } = rankQuotes(shops(...l), fair); return { at: p.at.map(Number).join(''), sums: p.sums, win: p.win, gap: p.gap, whole, all: gap }; };
  const none = row(null, 1, null, false), gone = row(P('x', 'מוצר', 9, 'BY_UNIT', '', { inStock: false }), 1), unsure = { ...pricedRow(9), on: false }, free = pricedRow(null);
  for (const bad of [none, gone, unsure, free, undefined, row(pack, 1)]) {   // לא נמצא, אזל, לא נבחר, בלי מחיר, עוד מחפשים, משקל לא ידוע
    assert.deepEqual(part([[pricedRow(10), pricedRow(20), pricedRow(5)], [pricedRow(14), bad, pricedRow(5)]]), { at: '101', sums: [15, 19], win: 0, gap: 4, whole: false, all: null });
    assert.deepEqual(part([[pricedRow(10), bad, pricedRow(5)], [pricedRow(14), pricedRow(20), pricedRow(5)]]), { at: '101', sums: [15, 19], win: 0, gap: 4, whole: false, all: null });
    assert.deepEqual(part([[pricedRow(10), pricedRow(20)], [pricedRow(9), pricedRow(20)], [pricedRow(14), bad]]), { at: '10', sums: [10, 9, 14], win: 1, gap: 1, whole: false, all: null });   // שלוש רשתות
  }
  assert.deepEqual(part([[pricedRow(7), pricedRow(8)], [pricedRow(14), pricedRow(9)]], ([a]) => a.pick.price !== 7), { at: '01', sums: [8, 9], win: 0, gap: 1, whole: false, all: null });   // לא אותו מוצר
  assert.deepEqual(part([[pricedRow(10)], [pricedRow(10)]]), { at: '1', sums: [10, 10], win: -1, gap: 0, whole: true, all: 0 }); assert.deepEqual(part([[none], [pricedRow(1)]]).at, '0'); assert.equal(part([[pricedRow(10)]]).win, -1);
}
// נשקל בחנות: לפי איך כל רשת מוכרת, בלי שום שם של מוצר בכלל עצמו. כל שורה: מוצר, רשת א, רשת ב, ומה שיוצא
{
  const { rankQuotes } = globalThis.Sal.basket, L = globalThis.Sal.like, near = (x) => x && (x.about ? 'כ-' + x.sum : x.sum);
  const sale = { loose: (n, price, kg) => ({ ...row(P(n, n, price, 'BY_WEIGHT', ''), kg) }), pack: (n, price, unit = '', qty = 1) => row(P(n, n, price, 'BY_PACKAGE', unit), qty), unit: (n, price, unit = '') => row(P(n, n, price, 'BY_UNIT', unit), 1), each: (n, price, qty) => row(P(n, n, price, 'BY_WEIGHT', ''), qty, 'BY_UNIT'), none: () => row(null, 1, null, false) };
  const make = (n, [kind, ...a], item) => ({ ...sale[kind](n, ...a), item: { query: n, ...item } });
  const check = (n, a, b, want, item) => { for (const flip of [false, true]) { const rows = (flip ? [b, a] : [a, b]).map((x) => make(n, x, item)), q = rankQuotes([{ name: 'א', rows: [rows[0]] }, { name: 'ב', rows: [rows[1]] }], (r) => L.fair(L.level(r))), got = q.quotes.map((x) => near(x.costs[0])); assert.deepEqual([...(flip ? got.reverse() : got), q.part.at[0]], want, `${n} ${flip ? 'הפוך' : ''}`); } };
  const OUT = false, IN = true;
  check('קיווי', ['pack', 19.9, 'כ 10 יחידות'], ['loose', 9.9, 1], ['כ-19.9', 9.9, IN]);          // משקל לא כתוב: לפי הרשת השנייה
  check('חזה עוף', ['loose', 40, .5], ['pack', 45], [20, 'כ-22.5', IN]);
  check('פילה סלמון', ['pack', 99, 'כ- 500 גרם'], ['loose', 89, .5], ['כ-49.5', 44.5, IN]);        // המשקל שכתוב קודם
  check('פילה סלמון', ['pack', 99, 'כ- 500 גרם'], ['pack', 89], ['כ-49.5', 'כ-44.5', IN]);
  check('פסטרמה', ['pack', 70, 'כ- 200 גרם'], ['unit', 15.9, '200 גרם'], ['כ-14', 15.9, IN]);      // מול מחיר ליחידה
  check('פסטרמה', ['pack', 70], ['unit', 15.9, '200 גרם'], ['כ-14', 15.9, IN]);
  check('עגבנייה', ['each', 7, 3], ['loose', 6, .6], ['כ-4.2', 3.6, IN], { count: 3 });             // שלוש יחידות, ששוקלים
  // מה שאי אפשר להשוות: יוצא בשתי הרשתות, וסכום של רשת אחת לא נשאר לבד
  check('חזה עוף', ['pack', 45, 'כ- 800 גרם'], ['loose', 40, 1], ['כ-36', 40, OUT]);               // משקל שונה
  check('גבינה צהובה', ['pack', 55], ['pack', 60], [null, null, OUT]);                               // לא ידוע באף רשת
  check('גבינה צהובה', ['pack', 55], ['unit', 12.9], [null, 12.9, OUT]);
  check('פסטרמה', ['loose', 70, .2], ['unit', 15.9], [14, 15.9, OUT]);
  check('קיווי', ['pack', 19.9, '', 2], ['loose', 9.9, .4], [null, 3.96, OUT], { count: 2 });
  for (const kind of [['loose', 40, 1], ['pack', 40], ['pack', 40, 'כ- 500 גרם'], ['unit', 20, '500 גרם']]) { const [a, , out] = (() => { const rows = [make('דג', kind), make('דג', ['none'])], q = rankQuotes([{ rows: [rows[0]] }, { rows: [rows[1]] }], () => true); return [q.quotes[0].costs[0], 0, q.part.at[0]]; })(); assert.equal(out, false); assert.ok(kind.length === 2 ? a === null : a.sum > 0); }
  // מוצרים שלא נראו כשהכלל נכתב. שמות, מחירים ומשקלים של רמי לוי מהאתר ב-29.12.2026, ושופרסל מומצאת
  check('מנות סלמון פרמיום', ['pack', 109.9, 'כ-500 גרם'], ['pack', 119, 'כ- 500 גרם'], ['כ-54.95', 'כ-59.5', IN]);
  check('פילה סלמון קפוא', ['pack', 81.4, 'כ-1.5 ק"ג'], ['loose', 85, 1], ['כ-122.1', 85, OUT]);
  check('פילה סלמון קפוא', ['pack', 81.4, 'כ-1.5 ק"ג'], ['pack', 85], ['כ-122.1', 'כ-127.5', IN]);
  check('רביעייה מנות פילה סלמון קפוא', ['loose', 91.6, 1], ['pack', 99], [91.6, 'כ-99', IN]);
  check('חזה עוף טרי ארוז מהדרין', ['loose', 39.9, 1], ['pack', 42.9], [39.9, 'כ-42.9', IN]);
  check('טחון עוף 500 גרם', ['unit', 16.2], ['pack', 35], [16.2, 'כ-17.5', IN]);
  check('גבינה צהובה חצי קשה', ['unit', 17.9, '400 גרם'], ['pack', 50, 'כ- 400 גרם'], [17.9, 'כ-20', IN]);
  check('גבינה צהובה חצי קשה', ['unit', 17.9, '400 גרם'], ['loose', 50, .2], [17.9, 10, OUT]);
  check('פסטרמה בדבש', ['unit', 12.9, '120 גרם'], ['pack', 89], [12.9, 'כ-10.68', IN]);
  check('פסטרמה בדבש', ['unit', 12.9, '120 גרם'], ['loose', 89, .2], [12.9, 17.8, OUT]);
  assert.equal(L.level([make('פילה סלמון', ['pack', 99]), { ...make('סלמון מעושן', ['unit', 19.9, '100 גרם']), item: { query: 'סלמון' } }], 'סלמון').level, 'other');
  check('כבד עוף טרי', ['loose', 26.9, 1], ['none'], [26.9, null, OUT]);
  // ההכרעה נשענת על המשקל המשוער, או לא
  const list = (a, b) => rankQuotes([{ rows: [make('קיווי', a), make('לחם', ['unit', 5, '750 גרם'])] }, { rows: [make('קיווי', b), make('לחם', ['unit', 6, '750 גרם'])] }], () => true).part;
  assert.deepEqual([list(['pack', 20], ['loose', 10, 1]).steady, list(['pack', 10], ['loose', 20, 1]).steady], [false, true]);
}
// שקיפות בהשוואה: מה נבחר בכל רשת, ומחיר מנורמל כשאריזות שונות
const { perUnit, variants } = globalThis.Sal.basket;
assert.deepEqual(perUnit(P('a', 'חלב', 7, 'BY_UNIT', '1 ליטר')), { value: 7, base: 'ליטר' });
assert.deepEqual(perUnit(P('a', 'חלב', 13, 'BY_UNIT', '2 ליטר')), { value: 6.5, base: 'ליטר' });
assert.deepEqual(perUnit(P('a', 'גבינה', 18, 'BY_UNIT', '200 גרם')), { value: 9, base: '100 גרם' });
assert.deepEqual(perUnit(P('a', 'עגבנייה', 6.9, 'BY_WEIGHT', '')), { value: .69, base: '100 גרם' }); // מחיר לק"ג
assert.equal(perUnit(P('a', 'ביצים', 14, 'BY_UNIT', '12 יחידות')), null); // לפי יחידה משווים ב-core/like.js
assert.equal(perUnit(P('a', 'חלב', null, 'BY_UNIT', '1 ליטר')), null);
assert.equal(variants([row(P('a', 'חלב 3%', 7, 'BY_UNIT', '1 ליטר'), 1), row(P('b', 'חלב 3%', 7.5, 'BY_UNIT', '1000 מ"ל'), 1)]), null); // אותו מוצר, אותה אריזה
assert.deepEqual(variants([row(P('a', 'חלב 3% תנובה', 7, 'BY_UNIT', '1 ליטר'), 1), row(P('b', 'חלב 3% טרה', 13, 'BY_UNIT', '2 ליטר'), 1)]),
  [{ name: 'חלב 3% תנובה', unit: '1 ליטר', per: { value: 7, base: 'ליטר' } }, { name: 'חלב 3% טרה', unit: '2 ליטר', per: { value: 6.5, base: 'ליטר' } }]);
assert.equal(variants([row(milk, 1), row(null, 1, null, false)]), null); // בחירה אחת בלבד
assert.deepEqual(variants([row(P('a', 'לחם אחיד', 7, 'BY_UNIT', '750 גרם'), 1), row(null, 1, null, false), row(P('c', 'לחם מלא', 13, 'BY_UNIT', '700 גרם'), 1)]).map((v) => v?.name ?? null),
  ['לחם אחיד', null, 'לחם מלא']); // רשת בלי בחירה נשארת null במקומה
assert.equal(globalThis.Sal.registry.length, 6); assert.ok(globalThis.Sal.registry.every((c) => !c.ready));
// מתכונים: שורות אמיתיות מאתרי מתכונים
const { ingredients, link } = globalThis.Sal.recipe, ing = (...l) => ingredients(l).map((i) => i.line);
assert.deepEqual(ing('2 כוסות שעועית לבנה מבושלת (מופשרת משקית קפואה)', '2 בצלים בינוניים קצוצים', '4 עגבניות גדולות מגורדות', '5 שיני שום קצוצות', 'גזר חתוך לפרוסות (לא חובה)', '2 כפות גדושות רסק עגבניות', '4-5 כוסות מים רותחים- לפי הסמיכות הרצויה'),
  ['שעועית לבנה מבושלת', '2 בצל', '4 עגבניות', 'שום', 'גזר', 'רסק עגבניות']);
assert.deepEqual(ing('תבנית עגולה 20', 'תחתית הבצק:', 'כוס ושליש קמח לבן', 'רבע כוס שמן', 'חלמון ביצה (הצהוב)', '3-6 כפות מים קרים', 'חצי בצל בינוני קצוץ', 'חצי סלסלת פטריות טריות קצוצות', 'חצי כף קמח לבן'),
  ['קמח לבן', 'שמן', 'ביצים', 'בצל', 'פטריות']);
assert.deepEqual(ing('3-4 כפות שמן זית, חצי כפית מלח, קמצוץ פלפל שחור', '1 ק"ג שניצל עוף טרי פרוס דק', '4 ביצים L', '1/2 לימון בינוני', 'בצל, קצוץ דק', '500 גרם פסטה', '250מ"ל שמנת מתוקה', 'חמאה או מרגרינה'),
  ['שמן זית', 'מלח', 'פלפל שחור', '1 ק"ג שניצל עוף', '4 ביצים L', 'לימון', 'בצל', '500 גרם פסטה', '250 מ"ל שמנת מתוקה', 'חמאה']);
assert.deepEqual(ing('2 כפות עלי פטרוזיליה קצוצים', '3 תפוחי אדמה', '2 חלמונים', '*ניתן להוסיף גם פפריקה חריפה', 'מיץ מ-1 לימון'), ['פטרוזיליה', '3 תפוח אדמה', 'ביצים', 'לימון']);
assert.deepEqual(ingredients(['כפית מלח', '2 בצלים']).map((i) => i.home), [true, false]);
assert.equal(link('תראו https://a.co.il/x?y=1 טעים'), 'https://a.co.il/x?y=1'); assert.equal(link('2 בצלים'), null);
// פלפל לבדו הוא הירק, ופלפל שחור הוא התבלין
const spice = [P('s', 'פלפל שחור טחון 50גר שקית', 7, 'BY_UNIT', '50 גרם'), P('r', 'פלפל אדום', 5.9, 'BY_WEIGHT', '', { produce: true })];
assert.equal(rank(parse('פלפל')[0], spice)[0].code, 'r'); assert.equal(rank(parse('פלפל שחור')[0], spice)[0].code, 's');
assert.equal(quantity(parse('3 מלפפון')[0], kg({ sellBy: ['BY_WEIGHT'], qtyStep: .5 })).qty, 1);
// גדלי אריזה שונים בין רשתות: אין "הזול ביותר"
const sized = (q, unit) => ({ item: { query: q }, pick: P('x', q, 7, 'BY_UNIT', unit), on: true, qty: 1, method: 'BY_UNIT' });
const { uneven } = globalThis.Sal.basket;
assert.deepEqual(uneven([[sized('חלב', '1 ליטר')], [sized('חלב', '2 ליטר')]]), ['חלב']);
assert.deepEqual(uneven([[sized('חלב', '1 ליטר')], [sized('חלב', '1000 מ"ל')]]), []);
assert.deepEqual(uneven([[sized('חלב', '1 ליטר')]]), []);
// 300 גרם במשקל מול אריזה של 200 גרם: לא אותה כמות
const bulk = (qty) => ({ item: { query: 'גבינה' }, pick: kg({}), on: true, qty, method: 'BY_WEIGHT' });
assert.deepEqual(uneven([[bulk(.3)], [sized('גבינה', '200 גרם')]]), ['גבינה']);
assert.deepEqual(uneven([[bulk(.2)], [sized('גבינה', '200 גרם')]]), []);
// ציורים: "שמנת" היא לא "שמן", ולכל מוצר יש ציור ורקע
const { art } = globalThis.Sal;
assert.notEqual(art('שמן זית').svg, art('שמנת מתוקה').svg); assert.equal(art('רסק עגבניות').svg, art('רסק').svg);
assert.match(art('משהו אחר').bg, /^#[0-9a-f]{6}$/);
// ביצים: יחידות, לא תבניות
const dozen = P('e', 'ביצים L', 14, 'BY_UNIT', '12 יחידות'), eggsOf = (t, more) => quantity({ ...parse(t)[0], ...more }, dozen).qty;
assert.deepEqual([eggsOf('6 ביצים'), eggsOf('18 ביצים'), eggsOf('2 ביצים'), eggsOf('2 ביצים', { units: true }), eggsOf('13 ביצים', { units: true })], [1, 2, 2, 1, 2]);

// ---- 0.8.0: העדפות, מדיניות תחליף, וסיבות לכרטיסיות ----
const R = globalThis.Sal.review, U1 = (code, name, price, x = {}) => P(code, name, price, 'BY_UNIT', '1 ליטר', { ppuBase: 'ליטר', ...x });
const first = (text, list, opts) => rank(parse(text)[0], list, opts)[0];
// העדפה משנה את הדירוג, אבל רק בין מוצרים שמתאימים לבקשה
const milks = [U1('a', 'חלב 3% בקרטון', 7), U1('b', 'חלב 3% אורגני', 9), U1('c', 'חלב 3% מהדרין', 7.5), U1('d', 'חלב 3% בקבוק', 8, { brand: 'תנובה' })];
assert.equal(first('חלב 3%', milks).code, 'c');   // "מהדרין" הוא מילת מילוי בדירוג הרגיל
assert.equal(first('חלב 3%', milks, { prefs: { organic: true } }).code, 'b');
assert.equal(first('חלב 3%', milks, { prefs: { mehadrin: true } }).code, 'c');
assert.equal(first('חלב 3%', milks, { prefs: { brands: 'אסם, תנובה' } }).code, 'd');
assert.equal(first('חלב 3%', milks, { prefs: { brands: 'אסם' } }).code, 'c');
assert.equal(first('חלב 3%', [U1('a', 'חלב 3%', 7), U1('w', 'משקה אורגני', 5)], { prefs: { organic: true } }).code, 'a');   // לא מתאים לבקשה
assert.equal(first('לחם', [P('a', 'לחם אחיד', 7, 'BY_UNIT', ''), P('b', 'לחם מלא', 12, 'BY_UNIT', '')], { prefs: { whole: true } }).code, 'b');
assert.equal(first('חלב', [U1('a', 'חלב 3%', 7), U1('b', 'חלב מלא', 7)], { prefs: { whole: true } }).code, 'a');   // חלב מלא אינו דגן מלא
// "הכי זול" לא דורס העדפה, והמוצר הזכור לא מוחלף בגללה
assert.equal(first('חלב 3%', [U1('a', 'חלב 3% אורגני', 9), U1('b', 'חלב 3%', 6)], { cheap: true, prefs: { organic: true } }).code, 'a');
assert.equal(first('חלב 3%', milks, { remembered: 'a', prefs: { organic: true } }).code, 'a');
// הימנעות: לא נבחר לבד, אלא אם ביקשו אותו במפורש
const humus = [P('h', 'חומוס חריף', 9, 'BY_UNIT', '400 גרם'), P('n', 'חומוס עם צנובר', 11, 'BY_UNIT', '400 גרם')];
assert.equal(first('חומוס', humus, { prefs: { nohot: true } }).code, 'n');
assert.equal(first('חומוס', [humus[0]], { prefs: { nohot: true } }).sure, false);
assert.equal(first('חומוס חריף', humus, { prefs: { nohot: true } }).code, 'h'); assert.equal(first('חומוס חריף', humus, { prefs: { nohot: true } }).sure, true);
assert.equal(first('חומוס', humus, { prefs: { avoid: 'צנובר' } }).code, 'h');

// מדיניות תחליף: לחיצות על הצ'יפים
assert.deepEqual([R.toggle(null, 'brand'), R.toggle('brand', 'size'), R.toggle('brand+size', 'brand'), R.toggle('brand', 'only'), R.toggle('skip', 'skip'), R.toggle('only', 'ask')], ['brand', 'brand+size', 'size', 'only', null, null]);
// הרגיל אזל: מה המדיניות מרשה
const Y = (code, name, brand, unit, price, x = {}) => P(code, name, price, 'BY_UNIT', unit, { brand, ppuBase: 'ליטר', ...x });
const usual = Y('u', 'חלב 3% תנובה', 'תנובה', '1 ליטר', 7, { inStock: false }), other = Y('o', 'חלב 3% טרה', 'טרה', '1 ליטר', 7.4), large = Y('l', 'חלב 3% תנובה', 'תנובה', '2 ליטר', 13.5), low = Y('w', 'חלב 1% טרה', 'טרה', '1 ליטר', 7);
const known = { code: 'u', query: 'חלב 3%' }, pickOf = (policy, list, k = known, text = 'חלב 3%') => { const d = R.decide(rank(parse(text)[0], list, { remembered: k.code }), { known: k, policy }); return [d.pick?.code ?? null, d.granted, d.skip, d.only]; };
assert.deepEqual(pickOf(null, [usual, other, large]), ['o', false, null, false]);          // ברירת המחדל: מציעים ושואלים
assert.deepEqual(pickOf('brand', [usual, large, other]), ['o', true, null, false]);
assert.deepEqual(pickOf('size', [usual, other, large]), ['l', true, null, false]);
assert.deepEqual(pickOf('brand', [usual, large]), ['l', false, null, false]);              // רק אריזה אחרת: לא מה שהותר, ולכן שואלים
assert.deepEqual(pickOf('only', [usual, other]), ['u', false, null, true]);
assert.deepEqual(pickOf('skip', [usual, other]), ['u', false, 'policy', false]);
assert.deepEqual(pickOf('skip', [other]), [null, false, 'policy', false]);
assert.deepEqual(pickOf('brand', [{ ...usual, inStock: true }, other]), ['u', false, null, false]);   // יש במלאי: המדיניות לא חלה
assert.deepEqual(pickOf('brand', [usual, low], known, 'חלב'), ['w', false, null, false]);  // אחוז שומן אחר הוא לא אותו מוצר
assert.equal(R.allows('brand', usual, { ...other, price: 12, sure: true }), false);        // יקר בהרבה: שואלים
assert.equal(R.allows('brand', usual, { ...other, sure: true }), true); assert.equal(R.allows('brand', usual, { ...other, sure: false }), false);
assert.equal(R.allows('brand', usual, { ...other, name: 'חלב 3% טרה נטול לקטוז', sure: true }), false);
assert.equal(R.allows('brand', Y('y', 'יוגורט תות', '', '200 גרם', 4), Y('z', 'יוגורט וניל', '', '200 גרם', 4, { sure: true })), false);   // טעם אחר
// הרגיל נעלם מהתוצאות: הפרטים שנשמרו מספיקים כדי להחליט. זיכרון מגרסה קודמת בלי פרטים: שואלים.
const kept = recall(remember({}, 'חלב 3%', 'u', 'חלב 3%', usual), 'חלב 3%');
assert.deepEqual(kept, { code: 'u', query: 'חלב 3%', name: 'חלב 3% תנובה', brand: 'תנובה', unit: '1 ליטר', method: 'BY_UNIT', price: 7 });
assert.deepEqual(pickOf('brand', [other], kept), ['o', true, null, false]); assert.deepEqual(pickOf('brand', [other], known), ['o', false, null, false]);

// סיבות: שורה כמו שהממשק בונה, ורק חריגים מקבלים כרטיס
const line = (text, list, { policy = null, mem = null, ...more } = {}) => { const item = parse(text)[0], options = rank(item, list, { remembered: mem?.code }), d = R.decide(options, { known: mem, policy }); const r = { item, search: item.query, options, ...d, paid: mem?.price ?? null, ...(d.pick ? quantity(item, d.pick) : {}), ...more }; r.on = R.certain(r) && r.pick.inStock && !r.skip; return r; };
const S0 = { shop: 'שופרסל' }, kinds = (r, info = S0) => R.reasons(r, info).map((x) => x.kind);
assert.deepEqual(kinds(line('חלב 3%', [other])), []);                                       // ברור: אין כרטיס
assert.deepEqual(kinds(line('חלב', [other])), ['kind']); assert.deepEqual(kinds(line('חלב', [other], { mem: { code: 'o', query: 'חלב' } })), []);
assert.deepEqual(kinds(line('מיץ תפוחים', [P('j', 'מיץ ענבים', 9, 'BY_UNIT', '1 ליטר')])), ['match']);
assert.deepEqual(kinds(line('גבינה צהובה 15%', [loose])), ['amount']); assert.deepEqual(kinds(line('300 גרם גבינה צהובה 15%', [loose])), []);
assert.deepEqual(kinds(line('חלב 3%', [])), ['missing']); assert.deepEqual(kinds(line('חלב 3%', [usual])), ['out']);
assert.deepEqual(kinds(line('חלב 3%', [usual, other], { mem: known })), ['substitute']);
assert.deepEqual(kinds(line('חלב 3%', [usual, other], { mem: known, policy: 'brand' })), []); assert.deepEqual(kinds(line('חלב 3%', [usual, other], { mem: known, policy: 'skip' })), []);
assert.equal(line('חלב 3%', [usual, other], { mem: known, policy: 'skip' }).on, false);
assert.match(R.reasons(line('חלב 3%', [usual, other], { mem: known, policy: 'only' }), { shop: 'שופרסל', others: [{ name: 'רמי לוי', row: line('חלב 3%', [other]) }] })[0].text, /וביקשתם רק אותו.*רמי לוי/);
assert.deepEqual(kinds({ ...line('חלב 3%', [other]), twin: { item: { query: 'חלב' } } }), ['twin']);
assert.deepEqual(kinds({ item: parse('חלב')[0], options: [], pick: null, error: 'החיפוש נכשל (403)' }), ['error']);
// שתי אריזות שמתאימות באותה מידה
const rice = (code, unit, price) => P(code, 'אורז לבן', price, 'BY_UNIT', unit);
assert.deepEqual(kinds(line('אורז לבן', [rice('r1', '1 ק"ג', 9), rice('r5', '5 ק"ג', 39)])), ['close']); assert.deepEqual(kinds(line('5 קילו אורז לבן', [rice('r1', '1 ק"ג', 9), rice('r5', '5 ק"ג', 39)])), []);
// הכי זול, כמות, משקל ומחיר
const cheapRow = line('חלב 3%', [other]); cheapRow.pick = { ...cheapRow.pick, cheaper: { than: 'חלב 3% תנובה', pct: 14 } };
assert.deepEqual(kinds(cheapRow), ['cheaper']); assert.deepEqual(kinds({ ...cheapRow, chosen: true }), []);
assert.deepEqual(kinds(line('40 חלב 3%', [other])), ['qty']); assert.deepEqual(kinds(line('6 חלב 3%', [other])), []); assert.deepEqual(kinds({ ...line('40 חלב 3%', [other]), touched: true }), []);
assert.deepEqual(kinds(line('500 גרם פסטה', [P('p', 'פסטה', 5, 'BY_UNIT', '350 גרם')])), ['kind', 'qty']); assert.deepEqual(kinds(line('500 גרם פסטה', [P('p', 'פסטה', 5, 'BY_UNIT', '500 גרם')])), ['kind']);
assert.deepEqual(kinds(line('חזה עוף', [P('c', 'חזה עוף', 40, 'BY_PACKAGE', '')])), ['weigh']);
const dear = line('חלב 3%', [Y('x', 'חלב 3%', '', '1 ליטר', 16)]);
assert.deepEqual(kinds(dear, { shop: 'שופרסל', others: [{ name: 'רמי לוי', row: line('חלב 3%', [other]) }] }), ['price']);
assert.deepEqual(kinds(line('חלב 3%', [{ ...other, price: 12 }], { mem: { code: 'o', query: 'חלב 3%', price: 7.4 } })), ['price']); assert.deepEqual(kinds(line('חלב 3%', [other], { mem: { code: 'o', query: 'חלב 3%', price: 7 } })), []);
assert.deepEqual(kinds(line('חלב 3%', [{ ...other, inCart: 3 }])), ['cart']); assert.deepEqual(kinds(line('3 חלב 3%', [{ ...other, inCart: 3 }])), []);
// אישור תקף רק למה שהוצג: כמות אחרת, סיבה חדשה או מחיר שקפץ מחזירים את השאלה
const asked = line('חלב', [other]); R.approve(asked, R.reasons(asked, S0)); assert.equal(R.pending(asked, S0).length, 0);
asked.pick.inCart = 3; assert.deepEqual(R.pending(asked, S0).map((x) => x.kind), ['cart']); asked.pick.inCart = null;
asked.qty = 2; assert.equal(R.pending(asked, S0).length, 1);
// מספר הגרסה וסדר הקבצים זהים בכל מקום שמרכיב את הממשק
const file = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), manifest = JSON.parse(file('manifest.json'));
assert.equal(manifest.version, globalThis.Sal.version); assert.ok(file('android/app/build.gradle').includes(`versionName '${globalThis.Sal.version}'`));
assert.ok(+(file('android/app/build.gradle').match(/versionCode (\d+)/)?.[1] ?? 0) > 1104, 'versionCode חייב להיות מספר מפורש, גבוה מ-1104 שכבר מותקנת בטלפון');
for (const [name, text] of [['manifest.json', JSON.stringify(manifest.content_scripts[0].js)], ['app.html', file('app.html')], ['build-assets', file('android/build-assets.mjs')], ['demo', file('demo/build.mjs')]]) {
  const at = ['core/text.js', 'core/log.js', 'core/trace.js', 'core/ranges.js', 'core/request.js', 'core/matcher.js', 'core/clarify.js', 'core/basket.js', 'core/line.js', 'core/review.js', 'core/words.js', 'core/speech.js', 'core/recorder.js', 'core/live.js', 'core/version.js', 'chains/registry.js', 'chains/page.js', 'engines/match.js', 'engines/list.js', 'engines/compare.js', 'engines/fill.js', 'ui/style.js', 'ui/dom.js', 'ui/review.js', 'ui/settings.js', 'ui/voice.js', 'ui/report.js', 'ui/compare.js', 'ui/login.js', 'ui/recipe.js', 'ui/news.js', 'ui/fill.js', 'panel.js'].map((f) => text.lastIndexOf(f));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), name);
}
// ---- 0.9.0: הקלטה ----
const V = globalThis.Sal.speech, { asText } = globalThis.Sal.parser, said = (r) => (!r.item ? `<${r.said}>` : [r.item.count, r.item.size && r.item.size.value + r.item.size.unit, r.item.query].filter(Boolean).join(' '));
for (const l of file('test/spoken.txt').split('\n').filter((x) => x && !x.startsWith('#'))) {
  const [t, want] = l.replace(/^\? /, '').split('=>').map((x) => x.trim()), all = V.split(t), rows = V.kept(all), got = rows.map(said).join(' + ');
  if (l.startsWith('? ')) assert.ok(got === want || all.some((r) => r.why.length || r.whose || r.out === 'maybe'), `לא מסומן: ${t}\n${got}`); else assert.equal(got, want, t);
  for (const r of rows) if (r.item) assert.deepEqual({ ...parse(asText(r.item))[0], ...(r.item.count === 1 && { count: 1 }) }, r.item, `נקרא אחרת בעריכה: ${asText(r.item)}`);   // מה שמוצג לעריכה נקרא בחזרה לאותו פריט
  const flat = (list) => V.kept(list).filter((r) => r.item).map((r) => said({ item: { ...r.item, count: r.item.count === 1 ? null : r.item.count } }));
  assert.deepEqual(flat(V.split(rows.filter((r) => r.item).map((r) => asText(r.item)).join(', '))), flat(rows), t);   // אותה רשימה עם פסיקים
}
// הפסקה באמצע מוצר, מחיקת המשפט האחרון, ומילים שהמשתמש כבר קונה
for (const l of file('test/mixed.txt').split('\n').filter((x) => x && !x.startsWith('#'))) {   // רשימה בתוך שיחה: רק מוצרים נכנסים, ואף מוצר לא נעלם
  const [t, want] = l.replace(/^\? /, '').split('=>').map((x) => x.trim()), all = t.split(' / ').reduce((rows, text, seg) => V.extend(rows, { text, seg }), []), got = V.kept(all).filter((r) => r.item).map(said).join(' + ');
  if (!l.startsWith('? ')) assert.equal(got, want, t); else for (const w of want.split(' + ')) assert.ok(all.some((r) => r.item && r.out !== 'talk' && r.item.query.split(' ').some((x) => w.split(' ').includes(x))), `נעלם: ${w} | ${t}`);
}
const talk = (...parts) => parts.reduce((rows, text, seg) => V.extend(rows, { text, seg }), []), spoken = (...p) => talk(...p).map(said);
assert.deepEqual(spoken('חלב', 'שתי חבילות', 'פסטה וגבינה', 'צהובה', '28 אחוז', 'לחם'), ['חלב', '2 פסטה', 'גבינה צהובה 28%', 'לחם']);
assert.deepEqual(spoken('מיץ', 'תפוזים', 'שום'), ['מיץ תפוזים', 'שום']); assert.deepEqual(spoken('לחם', 'שום'), ['לחם', 'שום']); assert.deepEqual(spoken('לחם שום'), ['לחם שום']);
assert.deepEqual(V.dropLast(talk('חלב ולחם', 'במבה וביסלי')).rows.map(said), ['חלב', 'לחם']); assert.deepEqual(V.dropLast(talk('חצי קילו', 'עגבניות')).rows.map(said), ['<חצי קילו>']);
assert.equal(V.split('חלב פלוניקס')[0].extra, 'פלוניקס'); assert.equal(V.split('חלב פלוניקס')[0].item.query, 'חלב'); assert.equal(V.split('פלוניקס')[0].out, 'maybe');
assert.deepEqual(V.kept(talk('להגיד לו', 'אני מקרר ככה', 'מה עוד צריך')), []); assert.deepEqual(V.dropLast(talk('חלב שתיים', 'לא בעצם שלוש')).rows.map(said), ['2 חלב']); assert.deepEqual(V.kept(V.dropLast(talk('חלב', 'תוריד את החלב')).rows).map(said), ['חלב']); assert.equal(V.split('חלב פלוניקס לחם', { known: V.vocabulary(['פלוניקס']) }).map(said).join(), 'חלב,פלוניקס,לחם');
assert.ok(V.extend([], { text: 'חלב', seg: 1, unclear: true })[0].why.length); assert.deepEqual(['', '   ', 'אה', 'זהו תודה'].flatMap((x) => V.split(x)), []);
assert.deepEqual(V.split('two milk, bread and 1.5 kg tomatoes', { lang: 'en-US' }).map(said), ['2 milk', 'bread', '1500g tomatoes']);
assert.deepEqual(V.split('\u202bחלב\u202c 😀 יוגורט 0% תות').map(said), ['חלב', 'יוגורט 0% תות']); assert.equal(V.split('constructor toString')[0].out, 'maybe');   // סימני כיוון, אימוג'י, ומילים שהן גם שמות של JavaScript
// הלולאה מול שירות הדיבור, עם שעון מדומה
function studio() {
  const s = { t: 0, jobs: [], log: [], got: [], turns: [] }, tick = (ms) => { const end = s.t + ms; for (;;) { const j = s.jobs.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; s.jobs.splice(s.jobs.indexOf(j), 1); s.t = Math.max(s.t, j.at); j.f(); } s.t = end; };
  const engine = { start(lang, onDevice, cb) { const x = { cb, stopped: 0, cancelled: 0 }; s.turns.push(x); return { stop() { x.stopped++; }, cancel() { x.cancelled++; } }; } };
  s.rec = globalThis.Sal.recorder(engine, { lang: 'he-IL', onDevice: false, onstate: (x, why) => s.log.push(why ? `${x}:${why}` : x), onpartial: () => {}, onsegment: (x) => s.got.push([x.text, !!x.cut, !!x.unclear]), now: () => s.t, later: (f, ms) => { const j = { f, at: s.t + ms }; s.jobs.push(j); return j; }, clear: (j) => { const i = s.jobs.indexOf(j); if (i >= 0) s.jobs.splice(i, 1); } });
  return Object.assign(s, { tick, send: (type, x = {}) => s.turns.at(-1).cb({ type, ...x }), err: (code) => s.turns.at(-1).cb({ type: 'error', code }) });
}
{ // הפסקות קצרות ממשיכות, ו-45 שניות של שקט עוצרות
  const s = studio(); s.rec.start(); s.send('ready'); s.send('final', { text: 'חלב', confidence: .9 }); s.tick(50); assert.equal(s.turns.length, 2);
  for (let i = 0; i < 20 && s.rec.state !== 'paused'; i++) { s.tick(5000); s.err('no-speech'); s.tick(50); }
  assert.equal(s.log.at(-1), 'paused:quiet'); assert.ok(s.t > 45000 && s.t < 52000); assert.equal(s.jobs.length, 0); assert.deepEqual(s.got, [['חלב', false, false]]);
}
{ // עצירה מחכה לסוף המשפט, ואם אין תשובה המילים נשמרות ומסומנות
  const s = studio(); s.rec.start(); s.send('ready'); s.send('partial', { text: 'שתי חבילות' }); s.rec.stop(); assert.equal(s.turns[0].stopped, 1); s.send('final', { text: 'שתי חבילות קפה', confidence: .3 }); assert.equal(s.log.at(-1), 'paused'); assert.deepEqual(s.got, [['שתי חבילות קפה', false, true]]);
  const u = studio(); u.rec.start(); u.send('partial', { text: 'לחם' }); u.rec.stop(); u.tick(3000); assert.deepEqual(u.got, [['לחם', true, false]]); assert.equal(u.turns[0].cancelled, 1); u.turns[0].cb({ type: 'final', text: 'לחמניה' }); assert.equal(u.got.length, 1); assert.equal(u.turns.length, 1);
}
{ // תקלה חולפת: מנסים שוב, אבל לא בלי סוף
  const s = studio(); s.rec.start(); s.err('busy'); s.tick(400); s.err('client'); s.tick(700); s.err('gone'); assert.equal(s.log.at(-1), 'paused:failed'); assert.equal(s.turns.length, 3);
  const q = studio(); q.rec.start(); for (let i = 0; i < 3; i++) { q.err('no-match'); q.tick(300 * (i + 1)); } assert.equal(q.log.at(-1), 'paused:failed');   // נכשל מיד שוב ושוב
  for (const code of ['network', 'language', 'service-permission', 'audio', 'too-many', 'server']) { const n = studio(); n.rec.start(); n.err(code); n.tick(5000); assert.equal(n.log.at(-1), `paused:${code}`); assert.equal(n.turns.length, 1); }
}
{ // סגירה משתיקה הכול, ודילוג על מה שנאמר עכשיו מתחיל סיבוב חדש
  const s = studio(); s.rec.start(); s.send('ready'); s.send('partial', { text: 'קולה' }); s.rec.skip(); assert.equal(s.turns[0].cancelled, 1); assert.equal(s.turns.length, 2); s.send('partial', { text: 'סודה' }); s.rec.close(); s.tick(9000); s.send('final', { text: 'סודה' }); assert.deepEqual(s.got, []); assert.equal(s.turns.length, 2);
}
// ---- מוצרים מתמונה: מה שהמודלים קראו -> שורות לאישור ----
const { scan, readOne } = globalThis.Sal.scan, ink = (t, y, h = .05, x = .5, c = .96) => ({ t, c, x, y, w: .3, h }), read1 = (...l) => { const r = readOne(l); return r && [r.query, r.size?.value ?? null, r.status].join('|'); };
for (const [lines, want] of [
  [[ink('תנובה', .2, .06), ink('גבינה לבנה', .35, .07), ink('5% שומן', .5), { ...ink('0 גרם', .7, .03), n: '250 גרם', nc: .9 }], 'גבינה לבנה 5% תנובה|250|sure'],
  [[ink('יוגורט', .3, .07), ink('עם תות 1.5% שומן', .4, .04)], 'יוגורט 1.5%||sure'],            // הטעם הוא לא המוצר
  [[ink('עוגיות', .3, .07), ink('בטעם שוקולד', .4, .05)], 'עוגיות||sure'],
  [[ink('סוגת', .1, .09), ink('אורז', .3, .07), ink('פרסי', .4, .07), { ...ink('ק"ג', .8, .03), n: '1 ק"ג', nc: .9 }], 'אורז פרסי סוגת|1000|sure'],   // "פרסי" לא "מתוקן" לפרסיל
  [[ink('אפונתגינה', .5, .05), ink('וגזר', .6, .05)], 'אפונה||check'],                          // הרווח הלך לאיבוד
  [[ink('רוטב', .4, .07), ink('קיסר', .5, .07), ink('Hellmann\'s', .2, .08)], 'רוטב קיסר הלמנס||sure'],
  [[ink('ביסלי', .3, .1), ink('אסם', .1, .05), ink('בטעם גריל', .5, .04)], 'ביסלי אסם||sure'],
  [[ink('רכיבים: סוכר, קמח חיטה, חלב', .5, .03), ink('ערכים תזונתיים ל-100 גרם', .6, .03)], null],
  [[ink('נקניקיות', .3, .07), ink('20 גרם חלבון', .5, .05)], 'נקניקיות||sure'],                 // לא גודל האריזה
  [[ink('לחמית', .3, .1), ink('190', .7, .08), ink('גרם', .72, .05)], 'לחמית|190|sure'], [[ink('טונה', .3, .1), { ...ink('8 גרם', .7, .04), n: 'לאחר סינון: 98 גרם', nc: 1 }], 'טונה||sure'],
  [[ink('פלוניקס', .3, .09)], 'פלוניקס||check'], [[ink('טחיגה', .3, .08, .5, .7)], 'טחינה||check'], [[], null]
]) assert.equal(read1(...lines), want, lines.map((l) => l.t).join(' / '));
{
  const at = (i) => [.02 + .32 * i, .2, .32 + .32 * i, .8], pack = (i, s = .9) => ({ k: 26, s, b: at(i) }), on = (i, t, y = .4) => ink(t, y, .06, .17 + .32 * i), rows = (o) => scan({ items: [], texts: [], ...o }).map((r) => `${r.count > 1 ? r.count + ' ' : ''}${r.query || '-'}:${r.status}`);
  assert.deepEqual(rows({ items: [pack(0), pack(1), pack(2)], texts: [on(0, 'חומוס'), on(1, 'טחינה'), on(2, 'חומוס')] }), ['2 חומוס:sure', 'טחינה:sure']);   // כפול: כמות
  assert.deepEqual(rows({ items: [pack(0), pack(1)], texts: [on(0, 'קפה')] }), ['קפה:sure', '-:none']);                                    // אריזה שלא נקראה נשארת לכתיבה
  assert.deepEqual(rows({ texts: [on(0, 'חומוס'), on(1, 'טחינה'), on(2, 'קפה')] }), ['חומוס:sure', 'טחינה:sure', 'קפה:sure']);            // בלי אריזות מזוהות: עמודות כיתוב
  assert.deepEqual(rows({ texts: [on(0, 'פילה אמנון'), on(1, 'אמנון')] }).length, 1);                                                      // אותה אריזה, לא שני מוצרים
  assert.deepEqual(rows({ items: [0, 1, 2].map((i) => ({ k: 1, s: .8, b: at(i) })) }), ['3 בננות:sure']);
  assert.deepEqual(rows({ items: [pack(0), { k: 14, s: .9, b: [.1, .3, .3, .6] }], texts: [on(0, 'יוגורט')] }), ['יוגורט:sure']);              // תות מצויר על היוגורט
  assert.deepEqual(rows({ items: [{ k: 2, s: .5, b: at(1) }] }), ['תפוזים:check']); assert.deepEqual(rows({}), []);
  assert.deepEqual(rows({ items: [pack(0), pack(1), { k: 26, s: .7, b: [0, .15, .7, .85] }], texts: [on(0, 'חלב'), on(1, 'שוקו')] }), ['חלב:sure', 'שוקו:sure']);   // תיבה אחת מסביב לשתיים
}
// ---- 0.9.2: יומן תקלות ----
const L = globalThis.Sal.log, site = globalThis.Sal.site;
{ // סודות לא נכנסים, בשום שדה ובשום דרך: בהודעה, בציטוט מדף, בשדה לא מוכר, במידע שהגיע מהדף
  const secrets = ['9f8e7d6c-5b4a-3928-1706-aabbccddeeff', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abcDEF123', 'hunter2!', 'dolev@example.com', '050-123-4567', '0501234567', '4580 1234 1234 1234', '4580123412341234', 'AbCdEfGhIjKlMnOpQrStUvWxYzAb', 'דולב כהן, רחוב הדקל 7'];
  const [csrf, jwt, pass, mail, phone, phone2, card, card2, token, page] = secrets;
  const texts = [`CSRFToken: ${csrf}`, `_csrf="${csrf}" failed`, `Authorization: Bearer ${jwt}`, `bearer ${token}`, `password=${pass}`, `סיסמה: ${pass}`, `Cookie: JSESSIONID=${csrf}; a=1`, `https://u:${encodeURIComponent('hunter2!')}@www.shufersal.co.il/online/he?token=${token}&m=${mail}#${jwt}`, `user ${mail} call ${phone} or ${phone2}`, `card ${card} ${card2}`,
    `Unexpected token '<', "<div>${page}</div>" is not valid JSON`, `<b>${page}</b>`, jwt, token];
  for (const t of texts) for (const error of [t, new Error(t), site.fail(t, { kind: 'http', status: 403, token, cookie: `a=${csrf}`, page: `<b>${page}</b>`, type: `text/html; ${token}`, account: mail, card: 4580123412341234, phone: 501234567 })])
    L.fault('login', { store: 'shufersal', error, password: pass, csrf, html: page, headers: { a: token }, list: [token], site: `x.co.il/${token}`, where: [`at f (https://x/${token}:1:2)`], kind: `x ${pass}` });
  L.step('login', { kind: 'start', password: pass, token, url: `https://x/?${token}`, card: 4580123412341234 });
  const all = JSON.stringify([L.faults, L.steps]) + L.report({ items: true, speech: true });
  for (const s of [...secrets, 'hunter2', 'הדקל']) assert.ok(!all.includes(s), `דלף ליומן: ${s}`);
  assert.ok(all.includes('403')); L.clear();
}
for (const t of ['האתר עדכן לכמות 2.5 במקום 3', 'פג תוקף החיבור. רעננו את הדף ונסו שוב', 'החיפוש נכשל (403)', "Cannot read properties of null (reading 'items')", 'window.$nuxt is undefined']) assert.equal(L.scrub(t), t);   // מה שצריך כדי לתקן נשאר
{ // איחוד, מוצרים, גיל, גודל, צעדים, ודיווח שזהה למה שמוצג
  let t = new Date(2026, 11, 28, 17, 0).getTime(); L.clock = () => t; L.step('fill', { kind: 'start', store: 'ramilevy', count: 2 });
  const id = L.fault('search', { store: 'ramilevy', item: 'חלב 3%', error: site.fail('החיפוש נכשל (403)', { kind: 'http', status: 403, page: 'bot' }) }); t += 6e4;
  assert.equal(L.fault('search', { store: 'ramilevy', item: { q: '5 ק"ג אורז 2 ק"ג' }, error: site.fail('החיפוש נכשל (403)', { kind: 'http', status: 403, page: 'bot' }) }), id);
  assert.equal(L.faults.length, 1); assert.equal(L.faults[0].n, 2); assert.deepEqual(L.faults[0].items.map((x) => x.q), ['חלב 3%', '5 ק"ג אורז 2 ק"ג']);
  L.fault('search', { store: 'shufersal', item: 'חלב 3%', kind: 'shape', quiet: true }); assert.equal(L.count, 1); assert.equal(L.faults.length, 2);
  L.hear({ said: ['חלב ותגיד לו שאני בא'], rows: ['חלב', 'תגיד לו שאני בא [talk]'] });
  const base = L.report({ text: 'לא מצא כלום', about: id }), bare = L.report({ about: id, items: false }), full = L.report({ list: ['2 חלב', 'לחם'], speech: true });
  assert.ok(base.includes('מה קרה: לא מצא כלום') && base.includes('1. 17:01 חיפוש, רמי לוי: החיפוש נכשל (403). דף שבודק אם זה רובוט (2 פעמים)') && base.includes('status=403') && base.includes('חלב 3%') && base.includes('17:00 מילוי הסל רמי לוי: התחלה, count=2'), base);
  assert.ok(!bare.includes('חלב') && !bare.includes('אורז') && bare.includes('השמות לא צורפו')); for (const x of [base, bare]) assert.ok(!x.includes('תגיד לו') && !x.includes('הרשימה (')); assert.ok(full.includes('- 2 חלב') && full.includes('תגיד לו'));
  for (let i = 0; i < 300; i++) { t += 7e5; L.fault('fill', { kind: 'qty', asked: i, got: i + 1, items: Array.from({ length: 20 }, (_, k) => ({ q: `מוצר ארוך מאוד מספר ${i}-${k}` })) }); L.step('fill', { kind: 'end' }); }
  assert.ok(L.faults.length <= 60 && JSON.stringify(L.faults).length <= 60000); assert.ok(L.report({ about: L.faults[0].id }).length < 9000); assert.equal(L.faults[0].more, 8); assert.equal(L.heard.length, 0);
  t += 15 * 864e5; assert.equal(L.faults.length, 0);
  // אחסון: מה שהיה שמור נשאר לפני החדש, אחסון תקול לא מפיל, ומחיקה מוחקת גם מהמכשיר
  const disk = {}, store = { get: async (k) => disk[k], set: async (k, v) => { disk[k] = structuredClone(v); }, del: async (k) => { delete disk[k]; } };
  L.clear(); L.fault('screen', { kind: 'script', error: 'a' }); disk.log = { v: 1, faults: [{ id: 'old', t: t - 9e5, step: 'fill', kind: 'qty' }], steps: [{ t: t - 9e5, step: 'fill', kind: 'start' }], heard: 'שבור' };
  await L.open(store); assert.deepEqual(L.faults.map((f) => f.kind), ['script', 'qty']); L.fault('app', { kind: 'crash', name: 'NullPointerException', where: ['MainActivity.shop:141', 'https://x/secret'], at: t - 8e5 });
  assert.deepEqual(L.faults.map((f) => f.kind), ['script', 'crash', 'qty']); assert.equal(L.faults[1].trail.length, 1); assert.deepEqual(L.faults[1].where, ['MainActivity.shop 141']); L.flush(); assert.equal(disk.log.faults.length, 3);
  const { undo } = L.clear(); assert.equal(disk.log, undefined); assert.equal(L.faults.length, 0); undo(); assert.equal(disk.log.faults.length, 3); L.clear();
  await L.open({ get: async () => { throw new Error('x'); }, set: () => { throw new Error('x'); } }); L.fault('fill', null); L.fault('!!', { item: { q: '' }, error: { message: 5 } }); L.step(null, 7); L.flush(); assert.equal(L.faults.length, 2); L.clear(); L.clock = Date.now;
}
assert.deepEqual([['', ''], ['<iframe src="/_Incapsula_Resource">', ''], ['<p>Access Denied</p>', ''], ['<p>שלום</p>', '/online/he/login'], [`<p>captcha</p>${'x'.repeat(50000)}`, '']].map((x) => site.look(...x)), ['blank', 'bot', 'denied', 'login', 'other']);
// כל catch כותב ליומן, או מסביר בהערה למה לא
for (const f of ['panel.js', 'chains/native.js', 'chains/remote.js', 'chains/shufersal.js', 'chains/ramilevy.js', 'core/recorder.js', 'core/live.js', 'ui/voice.js', 'ui/photo.js', 'ui/settings.js', 'ui/report.js', 'ui/compare.js', 'ui/login.js', 'ui/recipe.js', 'ui/news.js', 'ui/fill.js', 'engines/match.js', 'engines/list.js', 'engines/compare.js', 'engines/fill.js']) assert.ok(!/catch\s*(?:\(\w+\))?\s*\{\s*\}/.test(file(f)), f);
// ---- 0.11.0: ברקוד ----
const B = globalThis.Sal.barcode, A = globalThis.Sal.align;
for (const [value, want] of [[7290004127329, '7290004127329'], ['07290004127329', '7290004127329'], ['012345678905', '0012345678905'], ['96385074', '0000096385074'],
  [26804, null], ['1750018', null], ['7290004127328', null], ['2012345678900', null], ['', null], [null, null], ['SP_TOMATOES', null], ['0000000000000', null]]) assert.equal(B.norm(value), want, String(value));
for (const [code, want] of [['P_4127329', '7290004127329'], ['P_42435', '7290000042435'], ['P_7290107932080', '7290107932080'], ['P_46', null], ['P_1043', null], ['X1', null], [undefined, null]]) assert.equal(B.shufersal(code), want, String(code));
{
  const milk = '7290004127329', p = (name, barcode, unit = '1 ליטר', more = {}) => ({ code: name + unit, name, brand: '', description: '', unit, price: 7, method: 'BY_UNIT', sellBy: ['BY_UNIT'], inStock: true, ppu: 7, ppuBase: 'ליטר', barcode, ...more });
  assert.equal(B.same(p('חלב תנובה 3%', milk), p('חלב טרי 3% קרטון', milk, '1000 מ"ל')), true);
  assert.equal(B.same(p('חלב תנובה 3%', milk), p('סבון כלים', milk, '750 מ"ל')), false);                 // ברקוד שגוי באחד האתרים
  assert.equal(B.same(p('חלב', null), p('חלב', null)), false);
  // שורה כמו שהממשק בונה
  const row = (text, list, more = {}) => { const item = parse(text)[0], options = rank(item, list); return { item, options, pick: options[0] ?? null, on: true, ...(options[0] ? quantity(item, options[0]) : {}), ...more }; };
  const t = p('חלב תנובה 3%', milk), t2 = p('חלב 3% תנובה בקרטון', milk), y = p('חלב טרה 3%', '7290000066318');
  assert.equal(B.verdict([row('חלב 3%', [t]), row('חלב 3%', [t2])]), 'same'); assert.equal(B.verdict([row('חלב 3%', [t]), row('חלב 3%', [y])]), 'other');
  assert.equal(B.verdict([row('חלב 3%', [t]), row('חלב 3%', [{ ...y, barcode: null }])]), null); assert.equal(B.verdict([row('חלב 3%', [t])]), null);
  // מוצר שיש בכל הרשתות קודם, ורק כשהוא קרוב לטוב ביותר
  const [r1, r2] = [row('חלב 3%', [y, t]), row('חלב 3%', [t2])]; assert.equal(A.targets([r1, r2])[0], milk); assert.equal(A.takes(r1, A.has(r1, milk), false), true);
  const sugar = row('סוכר', [p('סוכר לבן', null, '1 ק"ג'), p('סוכר גולדן קלאסי חום', milk, '1 ק"ג')]); assert.equal(A.takes(sugar, A.has(sugar, milk), false), false);   // לא נסחפים לגרסה אחרת
  // בחירה של המשתמש, מוצר זכור וכמות ששונתה לא זזים. משווים אליהם, או לא נוגעים.
  for (const k of ['chosen', 'learned', 'touched']) { const kept = row('חלב 3%', [y, t], { [k]: true }); assert.equal(A.takes(kept, t, true), false, k); assert.deepEqual(A.targets([kept, r2]), [y.barcode]); assert.deepEqual(A.targets([kept, { ...r2, [k]: true }]), []); }
  assert.deepEqual(A.targets([row('חלב 3%', [{ ...y, barcode: null }], { chosen: true }), r2]), []);
  for (const k of ['skip', 'only', 'substitute', 'busy']) assert.equal(A.takes({ ...r1, [k]: 'x' }, t, true), false, k);   // מדיניות התחליף קודמת לברקוד
  assert.equal(A.takes(r1, { ...t, inStock: false }, true), false); assert.equal(A.takes(row('חלב 3%', []), { ...t, sure: true }, false), true);
  // ההשוואה: אותו ברקוד הוא אותו מוצר גם בשם וביחידות אחרות, ומוצר של יצרן אחר נאמר גם כשהשם זהה
  const { uneven, variants } = globalThis.Sal.basket, u1 = row('ביצים', [p('ביצים L', milk, '12 יחידות')]), u2 = row('ביצים', [p('ביצים גדולות', milk, 'מארז')]);
  assert.equal(variants([u1, u2]), null); assert.deepEqual(uneven([[u1], [u2]]), []); assert.deepEqual(uneven([[u1], [{ ...u2, qty: 2 }]]), ['ביצים']);
  assert.deepEqual(variants([row('סוכר', [p('סוכר', milk, '1 ק"ג', { brand: 'סוגת' })]), row('סוכר', [p('סוכר', '7290000066318', '1 ק"ג', { brand: 'אחר' })])]).map((v) => v.name), ['סוכר, סוגת', 'סוכר, אחר']);
  const kept = recall(remember({}, 'חלב', 'c', 'חלב', { ...t, code: 'c' }), 'חלב'); assert.equal(kept.barcode, milk); assert.equal(recall({ חלב: { code: 'c', query: 'חלב' } }, 'חלב').barcode, undefined);   // זיכרון מגרסה קודמת
}
// ---- Self Point: התשובות כאן בנויות לפי המבנה שהאתר מחזיר, בלי שום פרט אישי ----
{
  const GS = 'https://cdn.example/gs1-products/1540/{{size}}/7290004127329-1023950/7290004127329/x.{{extension||\'jpg\'}}', PLAIN = 'https://cdn.example/product-images/global/1/2/{{size}}.{{extension||\'jpg\'}}';
  const item = (id, he, price, more = {}) => ({ id, names: { 1: { short: he, long: he } }, brand: { names: { 1: 'תנובה' } }, image: { url: PLAIN }, weight: 250, numberOfItems: 1, unitOfMeasure: { names: { 1: 'גרם' } }, isWeighable: false, unitResolution: 1, family: { categories: [{ names: { 1: 'מוצרי חלב' } }] }, branch: { regularPrice: price, isActive: true, isVisible: true, isOutOfStock: false }, ...more });
  const PRODUCTS = [item(1, "קוטג' 5% - מחיר בפיקוח ממשלתי", 5.9, { image: { url: GS } }), item(2, 'עגבניה', 11.9, { isWeighable: true, unitResolution: .5, weight: 0, family: { categories: [{ names: { 1: 'ירקות ופירות' } }] } }), item(3, 'מים 2 ליטר שישייה', 15.3, { weight: 2, numberOfItems: 6, quantityLimit: 6, unitOfMeasure: { names: { 1: 'ליטר' } } }), item(4, 'ביצים L', 21.8, { weight: 18, unitOfMeasure: { names: { 1: "יח'" } } }), item(5, 'יוגורט', 4, { branch: { regularPrice: 4, isActive: true, isVisible: true, isOutOfStock: true } })];
  const page = (files) => (g, names, values) => new Function(...names, `const globalThis=${'g'};${files.map(file).join('\n')}\nreturn globalThis.Sal;`)(...values);
  function site({ frontend = null, seen = [3003], refuse = null, drop = false, cap = null, gone = false } = {}) {
    const box = new Map(frontend ? [['frontend', JSON.stringify(frontend)]] : []), calls = [], carts = new Map(), timers = [];
    const reply = (status, body) => ({ ok: status < 300, status, url: '', headers: new Map(), text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
    if (frontend?.serverCartId && !gone) carts.set(String(frontend.serverCartId), [{ retailerProductId: 4, quantity: 2 }]);
    const fetch = async (url, o = {}) => {
      const u = new URL(url, 'https://shop.example'), [, branch, what, id] = u.pathname.match(/branches\/(\d+)\/(\w+)(?:\/(\w+))?/); calls.push({ method: o.method ?? 'GET', branch, what, id, query: Object.fromEntries(u.searchParams), headers: o.headers, body: o.body && JSON.parse(o.body) });
      if (refuse) return reply(refuse, '<title>Just a moment</title><script src="/cdn-cgi/challenge-platform/x"></script>');
      if (what === 'products') { const code = JSON.parse(u.searchParams.get('filters')).must.term.barcode, q = u.searchParams.get('query'); return reply(200, { total: 1, products: code ? (code === '7290004127329' ? [PRODUCTS[0]] : code === '7290000066318' ? [PRODUCTS[3]] : []) : PRODUCTS.filter((p) => p.names[1].long.includes(q)) }); }
      if (!id) { carts.set('77', []); return reply(201, { cart: { id: 77, lines: [] } }); }
      const lines = carts.get(id); if (!lines) return reply(404, '{}');
      for (const l of calls.at(-1).body?.lines ?? []) { if (drop) continue; const old = lines.find((x) => x.retailerProductId === l.retailerProductId), quantity = Math.min(l.quantity, cap ?? 1e9); if (old) old.quantity = quantity; else lines.push({ ...l, quantity }); }
      return reply(200, { cart: { id: +id, lines } });
    };
    const g = {}, notes = [], Sal = page(['chains/page.js', 'core/barcode.js', 'chains/selfpoint.js'])(g, ['g', 'fetch', 'performance', 'localStorage', 'setTimeout'],
      [g, fetch, { getEntriesByType: () => seen.map((b) => ({ name: `https://shop.example/v2/retailers/1540/branches/${b}/x` })) }, { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, (f, ms) => { timers.push(ms); f(); }]);
    Sal.note = (n) => notes.push(n); return { shop: Sal.selfpoint.make('carrefour'), calls, carts, timers, notes, front: () => JSON.parse(box.get('frontend') ?? 'null') };
  }
  const { shop, calls, front } = site(), [cottage] = await shop.search("קוטג'"), [tomato] = await shop.search('עגבניה'), [water] = await shop.search('מים'), [eggs] = await shop.search('ביצים'), [yogurt] = await shop.search('יוגורט');
  assert.deepEqual([cottage.code, cottage.name, cottage.price, cottage.unit, cottage.barcode, cottage.method, cottage.ppu, cottage.image], ['1', "קוטג' 5%", 5.9, '250 גרם', '7290004127329', 'BY_UNIT', 2.36, 'https://cdn.example/gs1-products/1540/medium/7290004127329-1023950/7290004127329/x.jpg']);
  assert.deepEqual([tomato.method, tomato.sellBy, tomato.qtyStep, tomato.produce, tomato.barcode, tomato.unit], ['BY_WEIGHT', ['BY_WEIGHT'], .5, true, null, '']);
  assert.deepEqual([water.unit, globalThis.Sal.matcher.packSize(water.unit), eggs.unit, eggs.barcode, yogurt.inStock], ['12 ליטר (6 יחידות של 2)', { value: 12000, unit: 'ml' }, '18 יחידות', null, false]);
  assert.ok(calls.every((c) => c.what === 'products' && c.branch === '3003' && c.query.appId === '4')); assert.deepEqual(JSON.parse(calls[0].query.filters).must.term, { 'branch.isActive': true, 'branch.isVisible': true });
  assert.deepEqual((await shop.byBarcode('7290000066318')).map((p) => [p.code, p.barcode]), [['4', '7290000066318']]); assert.deepEqual(await shop.byBarcode('7290000042435'), []);
  // סל: נפתח פעם אחת, נשמר איפה שהדף קורא אותו, והכמות היא סופית
  await shop.add('1', 'BY_UNIT', 2); await shop.add('1', 'BY_UNIT', 3); await shop.add('2', 'BY_WEIGHT', 1.5);
  const sent = calls.filter((c) => c.what === 'carts'); assert.deepEqual(sent.map((c) => [c.id ?? 'new', c.method, c.headers['X-HTTP-Method-Override'] ?? null, c.body.lines]), [['new', 'POST', null, []], ['77', 'POST', 'PATCH', [{ quantity: 2, soldBy: null, retailerProductId: 1, type: 1 }]], ['77', 'POST', 'PATCH', [{ quantity: 3, soldBy: null, retailerProductId: 1, type: 1 }]], ['77', 'POST', 'PATCH', [{ quantity: 1.5, soldBy: 'Weight', retailerProductId: 2, type: 1 }]]]);
  assert.equal(front().serverCartId, 77); assert.equal((await shop.search("קוטג'"))[0].inCart, 3);
  await assert.rejects(shop.add('3', 'BY_UNIT', 7), /מגבילה את המוצר הזה ל-6/);
  assert.equal(await shop.showCart(), false); assert.equal(front().cartClosed, '0');
  { const s = site({ frontend: { serverCartId: 55, lang: 'he' }, seen: [3003, 2222] }); assert.equal((await s.shop.search('ביצים'))[0].inCart, 2); assert.equal(s.calls.at(-1).branch, '2222'); await s.shop.add('1', 'BY_UNIT', 1); assert.deepEqual(s.front(), { serverCartId: 55, lang: 'he' }); assert.deepEqual(s.carts.get('55').map((l) => l.quantity), [2, 1]); }   // הסל שכבר יש באתר נשאר, ומה שבו נשאר
  { const s = site({ frontend: { serverCartId: 55 }, gone: true }); await s.shop.add('1', 'BY_UNIT', 1); assert.equal(s.front().serverCartId, 77); }                             // סל ישן שנמחק
  { const s = site({ drop: true }); await assert.rejects(s.shop.add('1', 'BY_UNIT', 1), /לא הוסיף/); } { const s = site({ cap: 2 }); await assert.rejects(s.shop.add('1', 'BY_UNIT', 5), /עדכן לכמות 2 במקום 5/); }
  { const s = site({ refuse: 403 }); await assert.rejects(s.shop.search('חלב'), (e) => /חסם את האפליקציה \(403\)/.test(e.message) && e.info.page === 'bot'); assert.deepEqual([s.calls.length, s.timers], [2, [6000]]); }   // מחכים פעם אחת, ועוצרים
  // רשת בניסיון: מסומנת, ומוכרת גם לאנדרואיד וגם לרישום הרשתות
  const { SHOPS } = page(['chains/page.js', 'core/barcode.js', 'chains/selfpoint.js'])({}, ['g', 'performance', 'localStorage'], [{}, {}, {}]).selfpoint, java = file('android/app/src/main/java/io/github/dolevmishali/saver/MainActivity.java');
  for (const s of Object.values(SHOPS)) { assert.ok(java.includes(`"${s.id}", "${s.origin}/"`), s.id); assert.equal(globalThis.Sal.registry.find((c) => c.id === s.id)?.trial, true); }
  assert.ok(!globalThis.Sal.registry.some((c) => c.id === 'osherad'));   // אין לה אתר קניות
}

// ---- מתכונים אמיתיים: כל שורה מוצאת את השם הנכון, והמוצר הפשוט נבחר מתוך תוצאות אמיתיות של רמי לוי ----
{
  const { lines, check, named, store } = await import('./recipes.mjs'), M = globalThis.Sal.matcher, C = globalThis.Sal.clarify;
  for (const f of ['recipes.txt', 'recipes-new.txt']) for (const l of lines(f)) { const r = check(l); assert.ok(r.ok, `${l.raw} => ${r.got.join(' + ') || '-'}, צריך ${l.want}`); }
  for (const l of lines('recipes-third.txt')) { const r = named(l); assert.ok(r.ok, `${l.raw} => ${r.got.join(' + ') || '-'}, צריך ${l.want}`); }
  const ask = async (t) => (store[t] ?? []).map((x) => ({ ...x })), best = async (raw, extra = [], units = true) => {
    const line = units ? globalThis.Sal.recipe.ingredients([raw])[0].line : raw, item = { ...parse(line)[0], ...(units && { units }) }, name = M.ordinary(item.query), search = C.alias(name) ?? name, i = { ...item, query: search };
    return (await M.widen({ item: i, search, options: rank(i, [...extra, ...await ask(search)]), ask })).options[0];
  };
  // השמות מהצילום של דולב, בראש התוצאות: מוצר אחר שמתחיל באותה מילה לא מנצח את הפשוט
  const sour = P('s1', 'מלח לימון 100גר שקית רמילוי', 3.9, 'BY_UNIT', '100 גרם', { brand: 'רמי לוי' }), vanilla = P('s2', 'סוכר וניל עשירייה רמילוי', 4.9, 'BY_UNIT', '100 גרם', { brand: 'רמי לוי' });
  for (const [raw, want, extra] of [['כוס וחצי קמח רגיל', /^קמח חיטה לבן/], ['חצי כפית מלח', /^מלח שולחן/, [sour]], ['3 כפות סוכר', /^סוכר לבן/, [vanilla]], ['כוס-כוס ורבע חלב', /^חלב טרי 3%/], ['3 כפות (45 גרם) חמאה מומסת', /^(?!.*מלוחה)/], ['ביצה, טרופה', /^ביצים 12/], ['כפית ושלושת רבעי אבקת אפייה', /^אבקת אפייה/], ['100 גרם חמאה ללא מלח', /ללא מלח/]]) { const p = await best(raw, extra); assert.match(p.name, want, raw); assert.equal(p.sure, true, raw); }
  // מילים שמשנות את המוצר לא הולכות לאיבוד, גם ברשימה רגילה
  for (const [raw, want] of [['סוכר חום', /חום/], ['קמח מלא', /מלא/], ['קמח תופח', /תופח/], ['חמאה מלוחה', /מלוחה/], ['מלח גס', /גס/]]) { store[raw] ??= store[raw.split(' ')[0]]; for (const units of [true, false]) assert.match((await best(raw, [], units)).name, want, raw); }
  assert.match((await best('קמח רגיל', [], false)).name, /^קמח חיטה לבן/); assert.equal(M.ordinary('רגיל'), 'רגיל');
  assert.equal(rank(parse('מלח לימון')[0], [P('a', 'מלח שולחן', 1.8, 'BY_UNIT', ''), sour])[0].code, 's1'); assert.equal(rank(parse('מלח')[0], [sour])[0].sure, false);   // ביקשו אותו: הוא נבחר. לא ביקשו: שואלים
}
// ---- הסכום: מוצרים, משלוח וסך לתשלום ----
{
  const { bill, differences, split, rankQuotes } = globalThis.Sal.basket, R = (price, qty = 1, code = 'c' + price) => ({ on: true, qty, method: 'BY_UNIT', item: {}, pick: P(code, code, price, 'BY_UNIT', '1 ליטר', { barcode: '7290000000008' }) });
  assert.deepEqual((({ products, delivery, total, big }) => [products, delivery, total, big])(bill({ sum: 76.3, delivery: 35.9 })), [76.3, 35.9, 112.2, 112.2]);   // הסל של דולב
  assert.match(bill({ sum: 76.3 }).label, /לפני משלוח/); assert.equal(bill({ sum: 76.3 }).total, null); assert.equal(bill({ sum: 1, delivery: 2, site: { products: 80, delivery: 30, total: 110 } }).big, 110);
  const site = { products: 14, items: [{ code: 'a', name: 'א', qty: 1, price: 6 }, { code: 'z', name: 'ישן', qty: 1, price: 10 }] }, d = differences([R(5, 2, 'a')], site); assert.deepEqual([d.extra, d.prices.length, d.qty.length, d.saved], [['ישן'], 1, 1, 2]);
  assert.equal(rankQuotes([{ name: 'א', rows: [R(10)], delivery: 40 }, { name: 'ב', rows: [R(12)], delivery: 30 }]).full[0].name, 'ב');   // המשלוח הופך את הסדר
  assert.deepEqual(rankQuotes([{ name: 'א', rows: [R(10)], delivery: 40 }, { name: 'ב', rows: [R(12)] }]).unknown, ['ב']);
  const two = [[R(10), R(80)], [R(60), R(20)]]; assert.equal(split(two).saving, 50); assert.equal(split(two, { deliveries: [30, 30] }).saving, 20); assert.equal(split(two, { deliveries: [60, 60] }), null); assert.equal(split(two, { deliveries: [1, 1], minimums: [50, null] }), null);
}
// ---- שמות סדרה ושמות לועזיים (core/ranges.js) ----
{
  const C = globalThis.Sal.clarify, M = globalThis.Sal.matcher, FULL = "אקונומיקה סנו ג'אבל", said = (t) => globalThis.Sal.speech.split(t).map((x) => x.item.query);
  for (const q of ['javel', 'JAVEL', 'Sano Javel', "ג'אבל", 'ג׳אבל', "סנו ז'אוול", "ז'אבל", "אקונומיקה ז'אוול"]) assert.equal(C.alias(q), FULL, q);
  assert.equal(C.alias(FULL), null); assert.equal(C.alias('אקונומיקה סנו'), null); assert.equal(C.alias('סופט'), null); assert.equal(C.alias('קרפור javel'), "אקונומיקה קרפור ג'אבל");   // גם לקרפור יש כזאת
  for (const q of ['חלב 3%', 'שוקולד מילקה אוראו', 'קמח', 'נייר טואלט לילי', 'במבה', 'סושי']) assert.equal(C.alias(q), null, q);
  assert.equal(C.alias('head & shoulders'), 'שמפו הד אנד שולדרס'); assert.equal(C.alias('nivea'), 'ניוואה'); assert.equal(C.alias('סנו מקסימה'), null);
  assert.deepEqual(C.ask('sano maxima').options.map((o) => o.query), ["ג'ל כביסה סנו מקסימה", 'אבקת כביסה סנו מקסימה', 'מרכך כביסה סנו מקסימה']); assert.equal(C.ask('מרכך כביסה מקסימה'), null); assert.equal(C.ask('סנו'), null);   // לא מנחשים סוג
  // כך רמי לוי וקרפור כותבות את אותו מוצר (נבדק באתרים, 29.12.2026)
  const rl = P('r1', 'סנו JAVEL אקונומיקה בריח לימון', 16.9, 'BY_UNIT', '4 ליטר', { brand: 'סנו' }), cf = P('c1', 'אקונומיקה סמיכה מבושמת', 16.9, 'BY_UNIT', '4 ליטר', { brand: "סנו ז'אוול" }), blue = P('b', 'סנו אקונומיקה כחולה', 11, 'BY_UNIT', '4 ליטר', { brand: 'סנו' }), item = parse(FULL)[0];
  for (const p of [rl, cf]) { const top = rank(item, [blue, p])[0]; assert.equal(top.code, p.code); assert.equal(top.sure, true); } assert.equal(rank(item, [blue])[0].sure, false);
  assert.equal(rank(parse('נוזל כלים סנו ספארק')[0], [P('s', 'נוזל לניקוי כלים לימון', 10, 'BY_UNIT', '700 מ"ל', { brand: 'ספארק' })])[0].sure, true);   // בקרפור "ספארק" בלי "סנו"
  // אין תוצאה: כתיב עברי, חברה וסוג, ואז הסוג. מה שנמצא כך לא נבחר בלי אישור
  const shop = (books) => async (q) => (books[q] ?? []).map((x) => ({ ...x })), wide = (q, books) => M.widen({ item: { query: q }, search: q, options: [], ask: shop(books) });
  let w = await wide('javel', { 'אקונומיקה סנו': [blue] }); assert.equal(w.search, 'אקונומיקה סנו'); assert.equal(w.options[0].sure, false); assert.deepEqual(w.tried, ['javel', FULL, 'אקונומיקה סנו']);
  w = await wide('bonjur', { 'בונגור': [], "בונג'ור": [P('x', "בונג'ור", 5)] }); assert.equal(w.search, "בונג'ור"); assert.equal(w.options[0].sure, false);
  w = await wide('xyloo סנו', { 'סנו': [blue] }); assert.equal(w.search, 'סנו'); assert.equal(w.options[0].sure, false);
  w = await wide('בלהבלה', {}); assert.deepEqual([w.search, w.options.length, w.tried], ['בלהבלה', 0, ['בלהבלה']]);
  // בהקלטה זה מוצר אחד
  assert.deepEqual(said("אקונומיקה סנו ג'אבל וחלב"), [FULL, 'חלב']); assert.deepEqual(said("סנו ז'אוול ושתי חבילות פסטה"), ["סנו ז'אוול", 'פסטה']); assert.deepEqual(said('סנו מקסימה וביצים'), ['סנו מקסימה', 'ביצים']);
  // ועל האריזה: "Javel" הגדול לבדו, עם החברה, ועם חברה אחרת
  const pack = (...l) => { const r = readOne(l); return r && [r.query, r.status]; };
  assert.deepEqual(pack(ink('JAVEL', .4, .12)), [FULL, 'sure']); assert.deepEqual(pack(ink('JAVEL', .4, .12), ink('סנו', .2, .08), ink('בריח לימון', .6, .04)), [FULL, 'sure']);
  assert.equal(pack(ink('EXPERT', .3, .1), ink('CARREFOUR', .2, .09), ink('JAVEL', .4, .08))[0], 'אקונומיקה קרפור'); assert.deepEqual(pack(ink('MAXIMA', .4, .12), ink('סנו', .2, .08)), ['סנו מקסימה', 'check']);
  assert.equal(pack(ink('MAXIMA', .4, .12), ink('סנו', .2, .08), ink('מרכך כביסה', .6, .06))[0], 'מרכך כביסה סנו מקסימה'); assert.equal(pack(ink('SOFT', .4, .12), ink('עוגיות', .6, .06))[0], 'עוגיות');
}
// אותו דבר מול אותו דבר (core/like.js): גודל, חברה, ומה משווים
{
  const { like: L, matcher: M, align: A, review: V, basket: B } = globalThis.Sal, size = (name, unit = '', about = '') => L.label({ name, unit, about, method: 'BY_UNIT' });
  for (const [out, ...p] of [['32 גלילים', 'נייר טואלט דו שכבתי', '32 יחידה'], ['32 גלילים', 'נייר טואלט בגוון פסטל', '32 גלילים של 18.37 מטר'], ['24 גלילים', 'נייר טואלט כפול, 24 גלילים', '440 מטר'], ['9 גלילים', 'נייר טואלט 3 שכבות 9 גל'], ['120 יחידות', 'נייר טואלט לח 40*3'], ['9 ליטר', 'קולה שישייה 1.5 ליטר', '1.5 ליטר'], ['640 גרם', 'טונה בשמן 4*160 גרם', '160 גרם'],
    ['50 יחידות', 'שקיות אשפה 50 יח\' 52*60 ס"מ'], ['28 יחידות', 'חיתולי פמפרס מידה 4 9-14 ק"ג 28 יח'], ['', 'מגבונים לחים שישייה'], ['', 'ספריי ניקוי'], ['1 ק"ג', 'סוכר לבן 1ק'], ['10 קפסולות', 'אספרסו 10 קפסולות', '10 קפסולות']]) assert.equal(size(...p), out, p.join(' '));
  let n = 0; const p = (name, brand, unit, price, more = {}) => ({ code: `c${++n}`, name, brand, unit, price, method: 'BY_UNIT', inStock: true, sure: true, score: 100, special: 0, liked: 0, barcode: null, ...more });
  const r = (q, options, more = {}) => ({ on: true, item: { query: q }, options, pick: options[0], qty: 1, method: options[0].method, ...more }), of = (q, ...rows) => L.level(rows.map((x) => r(q, [x]))).level;
  assert.equal(of('סוכר', p('סוכר לבן', 'סוגת', '1 ק"ג', 4.9), p('סוכר סוגת לבן', 'סוגת', '1000 גרם', 5)), 'brand'); assert.equal(of('סוכר', p('סוכר לבן', 'סוגת', '1 ק"ג', 4.9), p('סוכר לבן', 'רמי לוי', '1 ק"ג', 4)), 'size');
  assert.equal(of('סוכר', p('סוכר לבן', 'סוגת', '1 ק"ג', 4.9), p('סוכר חום', 'סוגת', '1 ק"ג', 16)), 'other'); assert.equal(of('סוכר', p('סוכר לבן', 'סוגת', '1 ק"ג', 4.9), p('סוכר לבן בצנצנת', 'סוגת', '1 ק"ג', 12.9)), 'other');
  assert.equal(of('נייר טואלט', p('נייר טואלט', 'לילי', '24 גלילים', 30), p('נייר טואלט', 'סנו', '38 גלילים', 44)), 'packs'); assert.equal(of('נייר טואלט', p('נייר טואלט', 'לילי', '18 גלילים של 18 מטר', 30), p('נייר טואלט מגה', 'לילי', '18 גלילים של 26 מטר', 36)) === 'brand', false);
  assert.equal(of('ספריי', p('ספריי ניקוי', 'סנו', '', 9), p('ספריי ניקוי', 'סנו', '', 8)), null); assert.equal(of('ספריי', p('ספריי ניקוי', 'סנו', '', 9), p('ספריי ניקוי', 'סנו', '750 מ"ל', 8)), 'packs'); assert.ok(!L.fair({ level: null }) && !L.fair({ level: 'packs' }) && !L.fair({ level: 'other' }));
  assert.equal(of("קוטג' 5%", p("קוטג' 5%", 'תנובה', '250 גרם', 6), p("קוטג' 9%", 'תנובה', '250 גרם', 6)), 'other'); assert.equal(of('חיתולים', p('חיתולים מידה 4', 'האגיס', '50 יחידות', 40), p('חיתולים מידה 5', 'האגיס', '50 יחידות', 40)), 'other');
  assert.deepEqual(L.unitPrices([r('נ', [p('נייר טואלט', 'א', '24 גלילים', 30)]), r('נ', [p('נייר טואלט', 'ב', '38 גלילים', 38)])]).map((x) => [x.value, x.base]), [[1.25, 'גליל'], [1, 'גליל']]);
  // בחירה: כל רשת מציעה קודם משהו אחר, ובכולן יש אותו דבר
  const bag = (s) => p('סוכר לבן', 'סוגת', '1 ק"ג', 4.9, { score: s }), rows = [r('סוכר', [bag(100)]), r('סוכר', [p('סוכר לבן', 'רמי לוי', '1 ק"ג', 4.5), bag(95)]), r('סוכר', [p('סוכר לבן בצנצנת', 'סוגת', '1 ק"ג', 12.9), bag(96)])], plan = L.plan(rows);
  assert.ok(plan.full); assert.deepEqual(plan.row.map((x) => [x.pick.brand, x.pick.price]), [['סוגת', 4.9], ['סוגת', 4.9], ['סוגת', 4.9]]);
  const mine = L.plan([r('סוכר', [p('סוכר לבן', 'רמי לוי', '1 ק"ג', 4.5)], { chosen: true }), rows[0]]); assert.equal(mine.row[0].pick.brand, 'רמי לוי'); assert.equal(mine.row[1].tier, 'size');   // בחירה של המשתמש לא זזה
  assert.equal(L.plan([r('פסטה', [p('פסטה', 'ברילה', '1 ק"ג', 9)]), r('פסטה', [p('פסטה', 'ברילה', '500 גרם', 5)])]).row[1].times, 2);
  // שמות וגדלים כמו שנראו באתרים: 30 גלילים מול 32, ולא מול 10, ובלי להכפיל קנייה רק כדי להשוות
  const wc = L.plan([r('נייר טואלט', [p('נייר טואלט 30 גלילים', '', '', 32.9), p("נייר טואלט 16 יח'", '', '', 35.4)]), r('נייר טואלט', [p('נייר טואלט הוסטס', 'הוסטס', '10 גלילים', 25.9), p('נייר טואלט 2 שכבות', 'קרפור', '32 גלילים', 31.9)])]); assert.deepEqual(wc.row.map((x) => [x.pick.price, x.times]), [[32.9, 1], [31.9, 1]]); assert.equal(wc.full, false);
  assert.equal(of('נייר טואלט', p('נייר טואלט 24 גלילים', '', '', 30), p('נייר טואלט כפול 24 גלילים', '', '', 48)), 'other');
  const [w] = parse('נייר טואלט 24 גלילים'); assert.deepEqual([w.query, w.size.value, w.size.unit], ['נייר טואלט', 24, 'pcs']);
  const roll = (n) => p('נייר טואלט', 'לילי', `${n} גלילים`, n), pick = L.plan([r('נייר טואלט', [roll(32), roll(24)]), r('נייר טואלט', [roll(24), roll(32)])], w.size); assert.deepEqual(pick.row.map((x) => x.pick.price), [24, 24]); assert.deepEqual(L.without([r('נ', [roll(32)]), r('נ', [roll(24)])], w.size), [0]);
  // מה שנמצא רק בשם פשוט יותר מחכה לאישור: לא מותאם לרשת אחרת, לא "כן" בשורה, ולא בהכרזה
  const found = await M.widen({ item: { query: 'Javel' }, search: 'Javel', options: [], ask: async (q) => (q === 'אקונומיקה סנו' ? [P('j', 'אקונומיקה סנו', 12, 'BY_UNIT', '4 ליטר')] : []) }); assert.ok(found.options.length && !found.options[0].sure);
  const loose = () => ({ ...r('Javel', found.options), on: false }); assert.equal(V.certain(loose()), false); assert.deepEqual(A.targets([loose(), loose()]), []); assert.equal(L.plan([loose(), loose()]), null); assert.equal(L.level([loose(), loose()]).level, null); assert.equal(B.rankQuotes([{ rows: [loose()] }, { rows: [loose()] }]).gap, null);
}
// כלל ההתאמה (core/request.js): חיפוש, בחירה שנשמרה, יחיד ורבים, ותוצאות אמיתיות של רמי לוי
{
  const { request: R, matcher: M, clarify: C, review: V } = globalThis.Sal; R.reset(); let n = 0;
  const p = (name, x = {}) => ({ code: `r${++n}`, name, brand: '', unit: '', description: '', price: 5, method: 'BY_UNIT', inStock: true, produce: false, shelved: true, ...x }), kg = (name, x = {}) => p(name, { method: 'BY_WEIGHT', produce: true, ...x });
  // מה נחשב בקשה לתוצרת טרייה, גם עם תיאור ליד השם
  for (const q of ['קיווי', 'אגסים', 'בננות אורגניות', 'תפוחים ירוקים', 'עגבניות שרי', 'מלפפונים בייבי', 'אשכוליות אדומות', 'צנוניות', 'תפוחי אדמה', 'תפוחי עץ', 'פלפל חריף']) assert.equal(R.fresh(q), 'name', q);
  for (const q of ['פלפל שחור', 'מיץ תפוזים', 'רסק עגבניות', 'תירס', 'חומוס', 'גרעיני דלעת', 'שום כתוש', 'ריבת תות', 'סלט חצילים', 'דניאלה תות בננה', 'מלפפון במלח', 'חלב', 'תה נענע']) assert.equal(R.fresh(q), null, q);
  // המדף של הרשת קובע, ואחריו השם
  for (const [want, q, x] of [[true, 'קיווי', kg('קיווי')], [false, 'קיווי', p('קיווי להגנת נעלי ספורט', { brand: 'קיווי' })], [false, 'קיווי', p('משקה קיווי')], [true, 'פטריות', p('פטריות מלך היער', { produce: true, brand: 'חוות תקוע' })], [false, 'פטריות', p('פטריות שמפיניון שלמות', { brand: 'ויליגר' })],
    [null, 'אננס', p('אננס', { brand: 'דל מונטה', unit: '565 גרם' })], [true, 'אננס', p('אננס', { shelved: false })], [false, 'סלק', p('סלק מבושל בוואקום', { produce: true })], [false, 'שום', kg('שומר')], [false, 'תפוחים', kg('תפוח אדמה')], [true, 'תפוחי עץ', kg('תפוח פינק ליידי')], [true, 'חלב', p('כל דבר')]]) assert.equal(R.suits(q, x), want, `${q}: ${x.name}`);
  // בחירה שנשמרה עוברת את אותו כלל. מוצר מסוג אחר לא נבחר לבד גם כשהמשתמש בחר בו פעם, אלא אם אישר שזה מה שהוא מתכוון (kept)
  const drink = { ...p('משקה קיווי'), query: 'קיווי' }; assert.equal(R.trust('קיווי', drink), 'no'); assert.equal(R.trust('קיווי', { ...drink, own: true }), 'ask'); assert.equal(R.trust('קיווי', { ...drink, own: true, kept: true }), 'yes'); assert.equal(R.trust('חלב', drink), 'ask'); assert.equal(R.trust('קיווי', { code: drink.code, query: 'קיווי' }, [drink]), 'no'); assert.equal(R.trust('קיווי', { code: 'x', query: 'קיווי' }, [drink]), 'yes');
  assert.deepEqual(M.rank({ query: 'קיווי' }, [drink], { remembered: drink.code }), []); assert.equal(M.rank({ query: 'קיווי' }, [drink, kg('קיווי')], { remembered: drink.code, own: drink.code })[0].code, drink.code);
  const mem = C.remember({}, 'קיווי', drink.code, 'קיווי', drink, true); assert.equal(C.recall(mem, 'קיווי').own, true); assert.equal(C.recall(C.remember(mem, 'קיווי', drink.code, 'קיווי', drink), 'קיווי').own, true); assert.equal(C.recall(C.remember(mem, 'קיווי', 'other', 'קיווי', drink), 'קיווי').own, undefined);
  // האם מה שנבחר הוא עדיין אותו סוג. aisle: המדף שהרשת מוסרת, ואפשר שלא תמסור
  const at = (name, aisle, brand = '', unit = '') => p(name, { aisle: aisle ? [aisle] : [], brand, unit });
  const kinds = (q, peer, list) => { for (const [want, x] of list) assert.equal(R.kind(q, x, { peers: peer ? [peer] : [] }), want, `${q} ← ${x.name}`); };
  kinds('חלב', at('חלב 3% קרטון', 'חלב'), [['other', at('מטרנה גולד בד"צ שלב 2 700 גר', 'מזון תינוקות', 'מטרנה')], ['other', at('מטרנה גולד שלב 2', '', 'מטרנה')], ['same', at('חלב טרי 1% בקבוק 2 ליטר', 'חלב', 'טרה')], ['same', at('טרה חלב מועשר', 'חלב', 'טרה')], ['ask', at('מעדן חלב וניל', 'חלב')], ['ask', at('משקה סויה', 'חלב')], ['other', at('שוקולד חלב', 'חטיפים', 'עלית')], ['ask', at('חלב גוף', 'פארם')]]);
  kinds("קוטג' 5%", at("קוטג' 5%", 'גבינות'), [['same', at("גבינת קוטג' 5%", 'גבינות', 'טרה')], ['ask', at("קוטג' 9%", 'גבינות')], ['ask', at('גבינה לבנה 5%', 'גבינות')], ['other', at('לחם אחיד', 'לחמים')]]);
  kinds('עגבניות', null, [['same', { ...kg('עגבניה שרי') }], ['other', at('רסק עגבניות')], ['other', at('לחם אחיד')]]);
  kinds('אקונומיקה', at('אקונומיקה סמיכה', 'ניקיון'), [['ask', at("סנו ג'אבל", 'ניקיון', 'סנו')], ['same', at('אקונומיקה סנו', 'ניקיון', 'סנו')], ['other', at('סבון כלים', 'כלים')]]);
  assert.equal(R.kind('javel', at("אקונומיקה סנו ג'אבל", 'ניקיון', 'סנו')), 'same'); assert.equal(R.kind('קפה', at('קפסולות לוואצה', 'קפה'), { also: ['קפסולות קפה'], peers: [at('קפה שחור', 'קפה')] }), 'ask');
  assert.deepEqual(['מטרנה גולד בד"צ שלב 2 700 גר', 'חלב טרי 3% 1 ליטר', 'מארז טונה 4*160 גרם', '500 גרם', 'שניצל עוף'].map((name) => R.title({ name })), ['מטרנה גולד בד"צ שלב 2', 'חלב טרי 3%', 'מארז טונה', '500 גרם', 'שניצל עוף']);
  const baby = { ...at('מטרנה גולד שלב 2', '', 'מטרנה'), query: 'חלב', own: true }; assert.equal(R.trust('חלב', baby), 'no'); assert.equal(R.trust('חלב', { ...baby, kept: true }), 'yes'); assert.equal(R.trust('חלב', { ...at('משקה סויה', 'חלב'), code: 's', query: 'חלב', own: true }, [at('חלב 3%', 'חלב'), { ...at('משקה סויה', 'חלב'), code: 's' }]), 'ask'); assert.equal(R.trust('חלב', { code: 'z', query: 'חלב' }), 'yes');
  assert.equal(C.recall(C.remember({}, 'חלב', 'c', 'חלב', { ...baby, kept: true }, true), 'חלב').kept, true);
  // פרי שלא כתוב בקוד מזוהה לפי המדף, ואז מוצר אחר באותו שם לא נבחר לבד אלא יורד לסוף
  assert.equal(R.fresh('פיטאיה'), null); const candied = p('פיטאיה מסוכרת'), dragon = kg('פיטאיה'), list = M.rank({ query: 'פיטאיות' }, [candied, dragon]); assert.equal(R.fresh('פיטאיה'), 'shelf'); assert.deepEqual(list.map((o) => [o.name, o.sure]), [['פיטאיה', true], ['פיטאיה מסוכרת', false]]);
  assert.equal(R.trust('פיטאיה', candied), 'ask'); const row = { item: { query: 'פיטאיה' }, options: list, pick: list[0], doubt: candied.name }; assert.equal(V.certain(row), false); assert.equal(V.asks(row), 'match'); assert.equal(V.certain({ ...row, chosen: true }), true);
  assert.equal(R.saw('תירס', [kg('תירס')]), false); assert.equal(R.saw('חלב', [kg('חלב')]), false); R.reset(); assert.equal(R.fresh('פיטאיה'), null);
  // כתיב אחר של אותה מילה. השמות והמדפים מהאתר של רמי לוי, 29.12.2026
  const green = (name, x = {}) => p(name, { produce: true, shelved: true, ...x }), spice = p('תבלין פטרוזיליה בשקית 20גר', { brand: 'תבליני מימון', shelved: true });
  for (const [q, list, want] of [['פטרוזיליה', [green('פטרוזליה מהדרין רמי לוי'), spice, green('פטרוזליה שדות בעמק', { brand: 'שדות בעמק' })], 'פטרוזליה מהדרין רמי לוי'], ['פטרוזליה', [spice, green('פטרוזיליה')], 'פטרוזיליה'], ['אבוקדו', [green('אבקדו')], 'אבקדו'], ["ג'ינג'ר", [p('גינגר ורוד 190גרם', { shelved: true }), green('גינגר תפזורת')], 'גינגר תפזורת'], ['שמפיניון', [green('שמפניון')], 'שמפניון']]) {
    const top = M.rank({ query: q }, list)[0]; assert.equal(top?.sure ? top.name : null, want, q);
  }
  assert.equal(R.fresh('פטרוזליה'), 'name'); assert.equal(M.rank({ query: 'פטרוזיליה' }, [spice]).some((o) => o.sure), false); assert.equal(R.forms("ג'ינג'ר")[0], 'גינגר');
  // מילים שונות שנראות דומות לא מתאחדות
  const { stem, same } = globalThis.Sal.text; for (const [a, b] of [['מטבוחה', 'מטבח'], ['קרוטונים', 'קרטונים'], ['שמן', 'שומן'], ['ספרייט', 'ספורט'], ['פרגית', 'פריגת'], ["ג'לטין", 'גלוטן'], ['ממתיק', 'ממתקים'], ['שמיר', 'שומר'], ['מלח', 'מלוח']]) assert.equal(same(stem(a), stem(b)), false, `${a}, ${b}`);
  assert.equal(M.rank({ query: 'שומר' }, [green('שמיר')]).some((o) => o.sure), false);
  // מוצר ארוז: ייעוד שלא ביקשו, או מה שביקשו כתוב רק כייעוד
  for (const [want, q, name] of [[null, 'טונה', 'טונה לחתול'], [true, 'טונה', 'טונה בשמן זית'], [null, 'שמן', 'שמן גוף'], [null, 'מרק עוף', 'עוף למרק'], [null, 'שוקולד חלב', 'חלב שוקולד'], [true, 'שוקולד חלב', 'שוקולד פרה חלב'], [true, 'סבון', 'סבון ידיים'], [null, 'סבון', 'סבון כלים'], [true, 'סבון כלים', 'סבון כלים לימון'],
    [true, 'חטיף לכלב', 'חטיף לכלב'], [true, 'מגבונים', 'מגבונים לתינוק'], [true, 'גלידה', 'גלידת וניל']]) assert.equal(R.suits(q, p(name)), want, `${q}: ${name}`);
  const old = (q, name, more = {}) => R.trust(q, { code: name, name, brand: '', query: q, ...more });
  assert.equal(old('יין אדום', 'חומץ יין אדום'), 'ask'); assert.equal(old('מרכך כביסה', 'מרכך שיער'), 'ask'); assert.equal(old('טונה', 'טונה בשמן זית'), 'yes');
  for (const more of [{ own: true }, { own: true, kept: true }]) assert.equal(old('טונה', 'טונה לחתול', more), 'yes');   // מה שהמשתמש בחר במפורש לא נשאל שוב
  // המדידה כולה: מוצר שגוי בלי שאלה, ושאלות מיותרות. "חומץ" ו"חלבה" נשאלו גם לפני הכלל
  for (const list of Object.values(packaged())) { const m = measure(list); assert.deepEqual(m.wrong, []); assert.deepEqual(m.extra.filter((x) => !/^(?:חומץ|חלבה) /.test(x)), []); }
  // יחיד ורבים
  for (const [q, want] of [['אגסים', 'אגס'], ['קישואים', 'קישוא'], ['לימונים', 'לימון'], ['שזיפים', 'שזיף'], ['בטטות', 'בטטה'], ['עגבניות', 'עגבניה'], ['אגס', 'אגסים'], ['בננות אורגניות', 'בננה אורגנית'], ['תפוחי אדמה', 'תפוח אדמה'], ['תפוחי עץ', 'תפוח'], ['פיתות', 'פיתה'], ['קרקרים', 'קרקר']]) assert.equal(R.forms(q)[0], want, q);
  assert.deepEqual(R.forms('חלב 3%'), []); assert.deepEqual(R.forms('מים'), []); assert.equal(R.plainly('בננות אורגניות'), 'בננה'); assert.equal(R.plainly('בננות'), null); assert.equal(R.plainly('פסטה אורגנית'), null);
  // מה שהאתר של רמי לוי החזיר באמת. המדף לא נרשם, ולכן בודקים גם בלי מדף וגם כשהרשת אומרת שמה שלא נשקל הוא ממדף אחר
  const real = {}; let q = null; for (const l of file('test/data/ramilevy-2026-12-29.txt').split('\n').filter((l) => l && l[0] !== '#')) if (l[0] === '?') real[q = l.slice(2)] = []; else { const [name, brand, unit, price, k] = l.split('|'); real[q].push({ name, brand, unit, price: +price, k: !!k }); }
  for (const shelved of [false, true]) for (const [ask, want] of Object.entries({ קיווי: 'קיווי', אגס: 'אגס', קישוא: 'קישוא ירוק', רימון: 'רימון אדום', תירס: 'תירס טרי', אגסים: null, אפרסקים: null, קישואים: null, תותים: null, תות: null, 'בננות אורגניות': null, פטריות: null })) {
    const top = M.rank({ query: ask }, real[ask].map((x) => p(x.name, { ...x, method: x.k ? 'BY_WEIGHT' : 'BY_UNIT', produce: x.k, shelved: x.k || shelved })))[0]; assert.equal(top?.sure ? top.name : null, want, `${ask}, ${shelved}`);
  }
  R.reset();
}
// הדיווח מסביר תוצאה לא נכונה: מה כל רשת החזירה, מה נבחר ולמה, ומה היה בסכום (core/trace.js)
{
  const { trace: T, log: L } = globalThis.Sal, kiwi = P('P_46', 'קיווי ארוז', 19.9, 'BY_PACKAGE', 'כ 10 יחידות', { brand: 'קטיף', sure: true, score: 88, clues: { weightIncrement: 100 } }), loose = P('77', 'קיווי', 9.9, 'BY_WEIGHT', '', { sure: true, score: 90 }), polish = P('78', 'קיווי להגנת נעלי ספורט', 16.1, 'BY_UNIT', '200 מ"ל', { barcode: '7290000000008' });
  const x = { ask: 'קיווי', why: 'המשקל לא ידוע בשופרסל', rows: [{ name: 'שופרסל', row: { ...row(kiwi, 1), search: 'קיווי', got: [{ q: 'קיווי', n: 23, first: [kiwi, polish] }], options: [kiwi, loose] }, cost: null }, { name: 'רמי לוי', row: { ...row(loose, 1), learned: true, got: [], options: [loose] }, cost: { sum: 9.9, about: false } }] };
  const t = T.item(x).join('\n'); for (const re of [/לא בסכום המושווה, המשקל לא ידוע בשופרסל/, /שופרסל: "קיווי ארוז", קטיף, כ 10 יחידות, 19\.9 לק"ג, חבילה שנשקלת בחנות, קוד P_46\. כמות 1, סכום לא ידוע/, /נבחר כי: ראשון בדירוג, מתאים לבקשה/, /weightIncrement=100/, /"קיווי" 23 תוצאות/, /אפשרויות: "קיווי", 9\.9 לק"ג, לפי משקל/, /נפסלו: "קיווי להגנת נעלי ספורט"/, /רמי לוי: .*כמות 1 ק"ג, סכום 9\.9/, /הרגיל מהפעם הקודמת/]) assert.match(t, re);
  // ארוך מדי: מה שבסכום מתקצר קודם, מה שיצא ממנו נשאר מפורט, ומה שנחתך נאמר
  const many = T.compare({ title: 'רמי לוי זול', count: 40, total: 41, shops: [{ name: 'שופרסל', sum: 100, part: 90, count: 40, delivery: 35.9 }], lines: [...Array.from({ length: 40 }, (_, i) => ({ ...x, ask: `מוצר ${i}`, why: '' })), x] }); assert.ok(many.join('\n').length <= 5200); assert.match(many.slice(0, 8).join('\n'), /קיווי: לא בסכום המושווה/); assert.match(many.join('\n'), /\(קוצר: \d+ שורות/);
  const sold = T.fill({ shop: 'שופרסל', good: [row(kiwi, 1), row(milk, 2)], failed: ['לחם: האתר לא הוסיף'], sum: 14, unpriced: 1, delivery: 35.9, site: { products: 40, delivery: 35.9, total: 75.9, items: [{ code: 'P_46', name: 'קיווי ארוז', qty: 1, price: 19.9, weighed: true }, { code: milk.code, name: milk.name, qty: 1, price: milk.price }, { code: 'z', name: 'ישן', qty: 1, price: 10 }] } }).join('\n');
  for (const re of [/חישבנו: מוצרים 14 \(בלי 1 שנשקלים\), משלוח 35\.9/, /בסל באתר: מוצרים 40, משלוח 35\.9, סך הכול 75\.9, 3 שורות/, /רק באתר: "ישן"/, /באתר: כמות 1, מחיר 19\.9, נשקל/, /לא נכנסו: לחם: האתר לא הוסיף/]) assert.match(sold, re); assert.match(T.fill({ shop: 'שופרסל', good: [], sum: 0, error: 'האתר לא ענה' }).join(), /לא נקרא, האתר לא ענה/);
  // מוצר עם תוכן של דף, מייל או מספר ארוך: מנוקה כמו כל טקסט ביומן
  assert.doesNotMatch(T.product(P('a', '<script>x</script> a@b.co 0501234567', 1, 'BY_UNIT', '')), /script|a@b|0501234567/);
  const full = L.report({ text: 'הקיווי לא בסכום', focus: T.item(x) }); assert.ok(full.indexOf('קיווי ארוז') < full.indexOf('תקלות ביומן')); assert.doesNotMatch(L.report({ text: 'x' }), /קיווי ארוז/); assert.ok(L.report({ text: 'ארוך '.repeat(500), focus: many, list: Array.from({ length: 900 }, () => 'חלב') }).length <= 9000); assert.match(L.report({ text: 'ארוך '.repeat(500), focus: many, list: Array.from({ length: 900 }, () => 'חלב') }), /נחתך כאן/);
  L.mark('compare', ['א']); L.mark('compare', ['ב']); L.mark('fill', ['ג']); assert.deepEqual(L.marks.map((m) => m.lines[0]), ['ג', 'ב']); const { undo } = L.clear(); assert.equal(L.marks.length, 0); undo(); assert.equal(L.marks.length, 2); L.clear();
}
// מה השתנה בין החיפוש למילוי (changes ב-core/review.js)
{
  const { noted, changes } = globalThis.Sal.review, base = (price, x = {}) => ({ code: 'a', name: 'קפה', price, method: 'BY_UNIT', inStock: true, branch: '331', ...x }), on = (pick, x = {}) => ({ on: true, pick, qty: 2, method: pick.method, ...x });
  const was = noted(on(base(60))), after = (row, missed = false) => changes([{ was, row, missed }]);
  assert.equal(after(on(base(60))).any, false);
  const small = after(on(base(60.01))); assert.equal(small.any, true); assert.deepEqual([small.before, small.after], [120, 120.02]);   // גם אגורה
  assert.deepEqual(after(on(base(65.9))).lines, [{ kind: 'price', name: 'קפה', text: '60.00 ₪, ועכשיו 65.90 ₪' }]);
  const gone = after({ on: false, pick: base(60, { inStock: false }), qty: 2, method: 'BY_UNIT' }); assert.equal(gone.open, 1); assert.equal(gone.after, 0);
  assert.equal(after({ on: false, pick: null, skip: 'policy' }).open, 0);
  const swap = after(on(base(50, { code: 'b', name: 'קפה אחר' }))); assert.equal(swap.lines[0].kind, 'swap'); assert.equal(swap.open, 0); assert.match(swap.lines[0].text, /קפה אחר/);
  assert.deepEqual(after(on(base(60, { branch: '412' }))).branch, { from: '331', to: '412' }); assert.equal(after(on(base(60, { branch: undefined }))).branch, null);
  const silent = after(on(base(60)), true); assert.deepEqual(silent.missed, ['קפה']); assert.equal(silent.lines.length, 0); assert.equal(silent.after, 120);   // תקלה היא לא "אזל"
}
// הרישום של מה שהכנסנו לסל (core/ledger.js)
{
  const G = globalThis.Sal.ledger, H = 36e5, T = 1e12, row = (code, qty = 1, x = {}) => ({ pick: { code, name: code }, method: 'BY_UNIT', qty, item: { query: code }, search: code, ...x }), cart = (o) => new Map(Object.entries(o)), none = new Set();
  const put = (b, r, had = null, at = T) => { G.begin(b, r, had, at); G.done(b, r.pick.code); return b; };
  // הוחלף: נשאר. ברשימה: לא. הוסר באתר: לא מזהירים עליו
  const b = put(put({}, row('A')), row('B', 2)); const now = Date.now; Date.now = () => T + H;
  try {
    assert.deepEqual(G.left(b, new Set(['B'])).map((x) => [x.code, x.qty, x.known]), [['A', 1, false]]); G.see(b, cart({ A: 1, B: 2, C: 9 }), T + H); assert.deepEqual(G.left(b, none).map((x) => [x.code, x.known]), [['A', true], ['B', true]]);
    assert.equal(b.C, undefined); assert.equal(G.inside(b, row('B', 2), true), true); assert.equal(G.inside(b, row('B', 3), true), false); assert.equal(G.inside(b, row('C', 9), true), false);
    G.see(b, cart({ B: 2 }), T + H); assert.equal(G.removed(b, row('A')), true); assert.equal(G.removed(b, row('A', 2)), false); assert.deepEqual(G.left(b, none).map((x) => x.code), ['B']);
    G.see(b, cart({ A: 1, B: 2 }), T + H); assert.equal(b.A, undefined, 'חזר לסל בלעדינו: של המשתמש');
    assert.deepEqual([G.see(b, cart({ Z: 1 }), T + H).fresh, b], [true, {}], 'סל חדש');
    // נסגר לפני שהאתר אישר: לפי הסל עצמו
    const c = {}; G.begin(c, row('A', 2), null, T); G.begin(c, row('B', 2), 5, T); assert.equal(G.inside(c, row('A', 2)), false); G.see(c, cart({ A: 2, B: 5 }), T); assert.equal(c.A.sure, true); assert.equal(c.B, undefined, 'נשאר 5 של המשתמש');
    const d = {}; G.begin(d, row('A'), null, T)(); assert.deepEqual(d, {}); put(d, row('A')); G.begin(d, row('A', 3), null, T)(); assert.equal(d.A.qty, 1);   // האתר סירב
    put(d, row('A', 3), 3); assert.equal(d.A.had, null, 'מה שהיה לפנינו נקבע בפעם הראשונה');
    // בלי קריאה סומכים שלוש שעות, ואחר כך שותקים
    Date.now = () => T + 4 * H; const e = put({}, row('A')); assert.equal(G.inside(e, row('A')), false); assert.equal(G.inside(e, row('A'), true), true); assert.deepEqual(G.left(e, none), []); G.see(e, cart({ A: 1 }), T + 4 * H); assert.equal(G.left(e, none).length, 1); G.unread(e); assert.equal(G.left(e, none).length, 0);
    G.see(e, cart({ A: 1 }), T + 24 * 15 * H); assert.deepEqual(e, {});
  } finally { Date.now = now; }
}
console.log('ok');
