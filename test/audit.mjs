// בדיקות רגרסיה לסקירת 28.12.2026 (0.9.7): כל מקרה כאן היה באג מאומת.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../core/text.js'; import '../core/log.js'; import '../chains/page.js'; import '../core/parser.js';
import '../core/request.js'; import '../core/matcher.js'; import '../core/clarify.js'; import '../core/basket.js'; import '../core/review.js';
import '../core/recipe.js';
const Sal = globalThis.Sal, { parse } = Sal.parser, { rank, quantity, packSize } = Sal.matcher;
const P = (code, name, price, unit = '', x = {}) => ({ code, name, price, method: 'BY_UNIT', unit, brand: '', description: '', inStock: true, ppu: price, ppuBase: '1 ליטר', produce: false, ...x });

test('parser: ו׳ בתחילת מילה, פסיק עשרוני, מספרים בעברית, סוגריים', () => {
  assert.deepEqual(parse('חלב, וניל').map(i => i.query), ['חלב', 'וניל']);
  assert.deepEqual(parse('ויסקי, חלב').map(i => i.query), ['ויסקי', 'חלב']);
  assert.equal(parse('1,5 קילו תפוחים')[0].size.value, 1500);
  assert.equal(parse('חלב 1,5 ליטר')[0].size.value, 1500);
  assert.equal(parse('שבע ביצים')[0].count, 7);
  assert.deepEqual(parse('גבינה (צהובה, לבנה)').map(i => i.query), ['גבינה צהובה', 'גבינה לבנה']);
  assert.equal(parse('חלב x0')[0].count, null);
  assert.ok(Number.isFinite(parse('1/0 קילו עגבניות')[0].size?.value ?? 0));
});

test('stem לא מאחד סוכריות עם סוכר', () => {
  assert.notEqual(Sal.text.key('סוכריות'), Sal.text.key('סוכר'));
  assert.notEqual(Sal.text.key('עוגיות'), Sal.text.key('עוגה'));
  assert.equal(Sal.text.key('עגבניות'), Sal.text.key('עגבנייה'));
});

test('matcher: שלילה, מארז, הכי זול לא מייקר, כמות+גודל', () => {
  const hot = rank(parse('חומוס לא חריף')[0], [P('a', 'חומוס חריף', 10), P('b', 'חומוס', 9)]);
  assert.equal(hot[0].code, 'b');
  assert.deepEqual(packSize('6 x 330 מ"ל'), { value: 1980, unit: 'ml' });
  assert.deepEqual(packSize('12 יחידות 50 גרם'), { value: 600, unit: 'g' });
  assert.deepEqual(packSize('1 קילו'), { value: 1000, unit: 'g' });
  const cheap = rank(parse('חלב 3%')[0],
    [P('a', 'חלב 3%', 7, '1 ליטר', { ppu: 7 }), P('b', 'חלב 3%', 13, '2 ליטר', { ppu: 6.5 })], { cheap: true });
  assert.equal(cheap[0].code, 'a');   // זול לליטר אבל יקר בסך הכול
  assert.equal(quantity(parse('2 קולה 1.5 ליטר')[0], P('c', 'קולה', 4, '330 מ"ל')).qty, 9);
  assert.equal(quantity(parse('2 קילו אורז')[0], P('d', 'אורז', 8, '1 קילו')).qty, 2);
});

test('basket/review/log: פיצול, תחליף יקר, ניקוי סודות', () => {
  const row = (price, unit = '1 ליטר') => ({ on: true, qty: 1, method: 'BY_UNIT', item: { query: 'חלב' }, pick: P('x', 'חלב', price, unit) });
  assert.equal(Sal.basket.split([[row(7)], [row(13, '2 ליטר')]], { skip: ['חלב'] }), null);
  assert.equal(Sal.basket.total([{ on: true, qty: 1, method: 'BY_UNIT', pick: P('x', 'חלב', NaN) }]).unpriced, 1);
  const usual = { name: 'לחם אחיד', brand: 'א', unit: '', price: 7, method: 'BY_UNIT' };
  const dear = { ...P('y', 'לחם אחיד', 70), brand: 'ב', sure: true };
  assert.equal(Sal.review.allows('brand+size', usual, dear), false);
  assert.ok(!Sal.log.scrub('otp=123456').includes('123456'));
  assert.ok(!Sal.log.scrub('050.123.4567').includes('050'));
  assert.ok(!Sal.log.scrub('password is hunter2').includes('hunter2'));
  assert.ok(Sal.log.report({ text: 'x'.repeat(50000) }).length <= 9000);
  assert.equal(Sal.recipe.link('(https://user:pass@example.com/r).'), 'https://example.com/r');
  assert.ok(Sal.recipe.ingredients(Array.from({ length: 500 }, (_, i) => `מוצר${i} חלב`)).length <= 100);
});
