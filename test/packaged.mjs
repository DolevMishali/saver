// מודד את כלל ההתאמה למוצרים ארוזים: node test/packaged.mjs [--list]
// שגוי: מוצר שלא ביקשו היה נכנס לסל בלי שאלה. מיותר: מוצר נכון, לבדו או לצד שגויים, שהאפליקציה שואלת עליו.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import './load.mjs';

const { matcher, review, request } = globalThis.Sal;

export function cases() {
  const groups = {}; let group = null, query = null;
  for (const line of readFileSync(new URL('data/packaged.txt', import.meta.url), 'utf8').split(/\r?\n/)) {
    if (!line || line[0] === '#') continue;
    if (line[0] === '=') { group = groups[line.slice(2)] = []; continue; }
    if (line[0] === '?') { query = { q: line.slice(2), right: [], wrong: [] }; group.push(query); continue; }
    const [name, brand, unit, price, aisle] = line.slice(1).split('|');
    const product = { code: name, name, brand, unit, price: +price, aisle: [aisle], shelved: true, description: '', method: 'BY_UNIT', sellBy: ['BY_UNIT'], inStock: true, produce: false, ppu: 0, ppuBase: '' };
    query[line[0] === '+' ? 'right' : 'wrong'].push(product);
  }
  return groups;
}

// מה היה קורה לשורה: שם המוצר שנכנס לבד, או null כשהאפליקציה שואלת. "איזה סוג?" על בקשה כללית לא נספר כאן
function taken(q, products, saved = null) {
  const item = { query: q, count: null, size: null };
  let known = saved && { code: saved.code, name: saved.name, brand: saved.brand, query: q };
  if (known && request.trust(q, known, products) !== 'yes') return null;
  const options = matcher.rank(item, products, { remembered: known?.code });
  const row = { item, options, ...review.decide(options, { known }) };
  return review.certain(row) && row.pick.inStock ? row.pick : null;
}

const bareShelf = (p) => ({ ...p, aisle: [], shelved: false });
export function measure(list) {
  const out = { wrong: [], extra: [], wrongOf: 0, extraOf: 0 };
  for (const shelf of [true, false]) for (const c of list) {
    const right = shelf ? c.right : c.right.map(bareShelf), wrong = shelf ? c.wrong : c.wrong.map(bareShelf), bad = new Set(wrong.map((p) => p.code));
    const gone = right.map((p) => ({ ...p, inStock: false })), at = shelf ? 'עם מדף' : 'בלי מדף';
    const risky = [['לצד הנכון', [...wrong, ...right]], ['הנכון אזל', [...wrong, ...gone]], ...wrong.flatMap((p) => [['לבדו', [p]], ['נשמר בטעות', [p, ...right], p]])];
    if (wrong.length) for (const [how, products, saved] of risky) {
      out.wrongOf++; const p = taken(c.q, products, saved);
      if (p && bad.has(p.code)) out.wrong.push(`${c.q} ← ${p.name} (${how}, ${at})`);
    }
    for (const [how, products] of [['הכול', [...right, ...wrong]], ...right.map((p) => ['לבדו: ' + p.name, [p]])]) {
      out.extraOf++; if (!taken(c.q, products)) out.extra.push(`${c.q} (${how}, ${at})`);
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const [name, list] of Object.entries(cases())) {
  const m = measure(list);
  console.log(`${name}: ${list.length} בקשות. שגוי בלי שאלה ${m.wrong.length} מתוך ${m.wrongOf}. שאלה מיותרת ${m.extra.length} מתוך ${m.extraOf}`);
  if (process.argv.includes('--list')) console.log([...m.wrong.map((x) => '  שגוי: ' + x), ...m.extra.map((x) => '  מיותר: ' + x)].join('\n'));
}
