// כמה מצרכים ממתכונים אמיתיים נקראים נכון, ואיזה מוצר נבחר להם מתוך תוצאות אמיתיות של רמי לוי.
// node test/recipes.mjs [--all]   מדפיס מה לא יצא נכון. recipes.txt ו-recipes-new.txt בודקים גם את הכמות, ו-recipes-third.txt רק את השם.
import { readFileSync } from 'node:fs';
const root = process.env.SAVER ?? '..', load = (f) => import(new URL(root + '/' + f, import.meta.url));
for (const f of ['core/text.js', 'core/log.js', 'core/parser.js', 'core/request.js', 'core/matcher.js', 'core/clarify.js', 'core/recipe.js']) await load(f);
const Sal = globalThis.Sal, read = (f) => readFileSync(new URL('data/' + f, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
export function lines(file = process.env.RECIPES ?? 'recipes.txt') { let site = ''; const out = []; for (const l of read(file)) { if (l[0] === '@') site = l.slice(2); else { const [raw, want] = l.split(' => '); out.push({ site, raw, want }); } } return out; }
const flat = (t) => t.split(' + ').map((x) => x.trim());
export function check({ raw, want }) {
  const got = Sal.recipe.ingredients([raw]).map((i) => i.line);
  if (want === '-') return { got, ok: !got.length };
  const parts = flat(want).map((p) => p.split(' | ')); return { got, ok: got.length === parts.length && parts.every((p, i) => p.includes(got[i])) };
}
// רק השם, בלי הכמות: מה שקובע איזה מוצר יחפשו
const bare = (t) => t.replace(/[׳’]/g, "'").replace(/^[\d.]+ (?:(?:גרם|ק"ג|קילו|מ"ל|ליטר|יחידות) )?/, '').trim();
export function named({ raw, want }) {
  const got = Sal.recipe.ingredients([raw]).map((i) => bare(i.query)), parts = flat(want).map((p) => p.split(' | ').map(bare));
  return { got, ok: got.length ? got.length === parts.length && parts.every((p, i) => p.includes(got[i])) : parts[0].includes('-') };
}
export const store = (() => { const out = {}; let q = null, n = 0; for (const l of read('ramilevy-2026-12-28.txt')) { if (l[0] === '?') out[q = l.slice(2)] = []; else { const [name, brand, unit, price] = l.split('|'); out[q].push({ code: String(++n), name, brand, unit, price: +price, method: 'BY_UNIT', description: '', inStock: true, ppu: 0, ppuBase: '', produce: false }); } } return out; })();
if (process.argv[1]?.endsWith('recipes.mjs')) {
  let good = 0, total = 0;
  for (const f of ['recipes.txt', 'recipes-new.txt', 'recipes-third.txt']) {
    const res = lines(f).map((x) => ({ ...x, ...named(x) })), real = res.filter((r) => r.want !== '-'), junk = res.filter((r) => r.want === '-');
    for (const r of res) if (!r.ok || process.argv.includes('--all')) console.log(r.ok ? 'V' : 'X', r.raw, '=>', r.got.join(' + ') || '-', r.ok ? '' : `| צריך: ${r.want}`);
    good += real.filter((r) => r.ok).length; total += real.length;
    console.log(`${f}: ${new Set(res.map((r) => r.site)).size} מתכונים, השם נכון ב-${real.filter((r) => r.ok).length} מתוך ${real.length} מצרכים. ${junk.filter((r) => r.ok).length} מתוך ${junk.length} שורות שאינן מצרך סוננו.`);
  }
  console.log(`ביחד: ${good} מתוך ${total}`);
}
