// אותו דבר מול אותו דבר: מה הגודל של כל אריזה, האם שני מוצרים ברי השוואה, ואיזה מוצר לבחור בכל רשת כדי שיהיו.
// פונקציות טהורות. panel.js מביא שורות, מחפש מה שחסר, ומציג את הרמה שיצאה.
//   same   אותו ברקוד
//   brand  אותה חברה, אותו סוג ואותו גודל
//   size   אותו סוג ואותו גודל, של חברה אחרת או לא ידועה
//   packs  גדלים שונים: משווים רק מחיר ליחידה
//   other  מוצרים שונים (חום מול לבן, 5% מול 9%)
//   null   אי אפשר לדעת: אין גודל, או שחסר מוצר
(() => {
  const Sal = globalThis.Sal, { words, stem, same: like, key } = Sal.text, { packSize, basic, FILLER } = Sal.matcher;
  const set = (t) => new Set(t.split(' ').filter(Boolean).map(stem));

  // ---- גודל האריזה ----
  // כל רשת כותבת אחרת: "32 גלילים", "32 יחידה", "18.37 מטר (32 יחידות)", "3*40", "שישייה 1.5 ליטר". dims: סך הכול באריזה, לפי מידה.
  /** @type {any[][]} */ const PIECE = [[/^(?:גלילים|גליל|גלי|גל)$/, 'גליל'], [/^(?:קפסולות|קפסולה|קפס)$/, 'קפסולה'], [/^(?:טבליות|טבליה|טבלית)$/, 'טבליה'], [/^(?:מגבונים|מגבון)$/, 'מגבון'], [/^(?:שקיקים|שקיק|תיונים)$/, 'שקיק'], [/^(?:חיתולים|חיתול)$/, 'חיתול'], [/^(?:שקיות|שקית|שק)$/, 'שקית'], [/^(?:יחידות|יחידה|יחי|יח|יחד|ביצים)$/, 'יחידה']];
  const pieceOf = (w) => PIECE.find(([re]) => re.test(w))?.[1] ?? null;
  const PACKS = { 'זוג': 2, 'שלישיה': 3, 'שלישיית': 3, 'רביעיה': 4, 'רביעיית': 4, 'חמישיה': 5, 'חמישיית': 5, 'שישיה': 6, 'שישיית': 6, 'שמיניה': 8, 'שמיניית': 8, 'עשיריה': 10, 'עשיריית': 10, 'תריסר': 12 };
  const tidy = (t) => String(t ?? '').replace(/[\u200e\u200f‎]/g, '').replace(/[״“”]/g, '"').replace(/[׳’‘]/g, "'").replace(/יי/g, 'י').replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
  const NUM = '(\\d+(?:\\.\\d+)?)', ROLLS = /טואלט|סופג|מגבות? ני?יר|מגבות מטבח/;
  const COUNTED = /מגבונ|טבליות|קפסולות|חיתול|שקיות|שקיקים/;
  function read(text, paper) {
    let s = tidy(text); const out = {}; if (!s) return out; if (!paper) s = s.replace(/(\d)\s*ק'?(?=\s|$)/g, '$1 ק"ג').replace(/(\d)\s*ג'?(?=\s|$)/g, '$1 גרם').replace(/(\d)\s*לי?'?(?=\s|$)/g, '$1 ליטר');   // "1ק", "800ג"
    const m = s.match(new RegExp(NUM + `\\s*(?:מטרים|מטר|מ'${paper ? '|מ' : ''})(?![א-ת"'])`)), sheets = s.match(/(\d+)\s*דפ(?:ים|י)?(?![א-ת])/), wash = s.match(/(\d+)\s*(?:כביסות|כביסה|שטיפות)/); if (m) out.m = +m[1]; if (sheets) out.sheets = +sheets[1]; if (wash) out.wash = +wash[1];
    const mass = packSize(s.replace(/\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?\s*(?:ק"ג|קג)/g, ' ')); if (mass?.value)   // "14-20 ק"ג" זה משקל התינוק
      out[mass.unit] = mass.value;
    const times = s.match(/(\d+)\s*[x×*]\s*(\d+)(?!\d|\s*(?:\.\d|ק"ג|קג|גרם|גר|ג(?![א-ת])|ליטר|ל(?![א-ת])|מ"ל|מל|ס"מ|סמ|מ'))(?:\s*([א-ת']+))?/i);
    let n = null, name = null;
    if (times && !mass && +times[1] * +times[2] <= 2000) { n = +times[1] * +times[2]; name = pieceOf(stem2(times[3])); }
    for (const x of s.matchAll(/(\d+)\s*-?\s*([א-ת]+)'?(?![א-ת"])/g)) { const p = pieceOf(stem2(x[2])); if (p && !(times && x.index <= times.index + times[0].length && x.index >= times.index) && !/(?:מידה|שלב|גודל|מספר|מס)\s*$/.test(s.slice(0, x.index)) && +x[1] > 0) { if (n == null || (name === 'יחידה' && p !== 'יחידה')) { n = +x[1]; name = p; } } }
    if (n == null && (paper || !COUNTED.test(s))) for (const w of s.split(/[^א-ת]+/)) if (PACKS[w])   // "מגבונים שישייה": שש חבילות, ולא שישה מגבונים
      { n = PACKS[w]; name = 'יחידה'; }
    if (paper && (n == null || n === 1) && !out.sheets) { const one = [...s.matchAll(/(?<![\d.*x])(\d{1,2})(?![\d.*x%])(?!\s*(?:שכב|מטר|מ'|ס"מ|דפ))/g)].map((x) => +x[1]).filter((v) => v >= 4 && v <= 96); if (one.length === 1) { n = one[0]; name = 'גליל'; } }
    if (n != null) { out.pcs = n; out.piece = paper && (!name || name === 'יחידה') ? 'גליל' : name ?? 'יחידה'; }
    return out;
  }
  const stem2 = (w) => String(w ?? '').replace(/'$/, '');
  const inner = (s) => { const x = tidy(s).match(/\((\d+)\s*יחידות של/); return x ? +x[1] : null; };   // כך מתאם קרפור כותב מארז: "9 ליטר (6 יחידות של 1.5)"
  // השדה של הרשת קודם, ואחריו השם. "about" הוא שם נוסף שהרשת מוסרת ולא מוצג.
  function dims(p) {
    if (!p || p.method === 'BY_WEIGHT' || p.method === 'BY_PACKAGE') return {};
    const texts = [p.unit, p.name, p.about, p.description].filter(Boolean), paper = ROLLS.test(tidy(texts.join(' '))) && !/לח(?:ים|ות)?(?![א-ת])|מגבונ/.test(tidy(texts.join(' '))), out = {};
    for (const t of texts) { const r = read(t, paper); for (const k of ['g', 'ml']) if (out[k] && r[k] > out[k] && /\d\s*[x×*]\s*\d/i.test(t) && Number.isInteger(+(r[k] / out[k]).toFixed(3))) out[k] = r[k];   // בשדה "160 גרם" ובשם "4*160 גרם": האריזה היא כולן
      for (const k in r) { if (k === 'piece') continue; if (out[k] == null || (k === 'pcs' && out.pcs === 1 && r.pcs > 1)) { out[k] = r[k]; if (k === 'pcs') out.piece = r.piece; } else if (k === 'pcs' && r.pcs === out.pcs && out.piece === 'יחידה') out.piece = r.piece; } }
    if (/חיתול|טיטול|פמפרס|האגיס/.test(texts.join(' '))) delete out.g;   // "חיתול 11 ק"ג ומעלה": משקל התינוק
    const many = inner(p.unit); if (many && !out.g && !out.ml) out.pcs = many;
    // "6 יחידות" ליד "1.5 ליטר" בשדות נפרדים: הגודל הוא של אחת, והאריזה היא כולן. כש-packSize כבר קרא "6*1.5" זה כבר הסך הכול
    const text = tidy(texts.join(' | ')), summed = many || /\d\s*(?:x|×|\*)\s*\d|\d\s*יחידות(?:\s+של)?\s*\d/i.test(text), drink = out.ml && out.pcs > 1 && out.pcs <= 24;
    if (drink && !summed && /שיש|רביע|שמינ|מארז|פחיות|בקבוקים|יח/.test(text)) out.ml *= out.pcs;
    // אורך של גליל אחד ולא של כולם
    if (out.m && out.pcs > 1 && out.m <= 80) out.m = +(out.m * out.pcs).toFixed(1); if (out.sheets && out.pcs > 1 && out.sheets <= 500) out.sheets *= out.pcs;
    return out;
  }
  // המידה שלפיה קונים את המוצר הזה, מהחשובה לפחות חשובה. במשקה ובמזון זה הנפח או המשקל, ובנייר, קפסולות וחיתולים המספר.
  function order(...list) {
    const counted = list.some((d) => d.piece && d.piece !== 'יחידה'); return counted ? ['pcs', 'g', 'ml', 'm'] : ['g', 'ml', 'pcs', 'm'];
  }
  const memo = new WeakMap(), sizeOf = (p) => { if (!memo.has(p)) memo.set(p, dims(p)); return memo.get(p); };
  const shared = (list) => order(...list).find((k) => list.every((d) => d[k] > 0)) ?? null;
  const near = (a, b, t = .011) => Math.abs(a - b) <= Math.max(a, b) * t;

  // ---- חברה וסוג ----
  const GENERIC = set('בע"מ בעמ תעשיות תעשית מפעלי מחלבות מאפית מאפיות קבוצת חברת יבוא שיווק מזון מוצרי מוצרים בית של ישראל אינטרנשיונל כללי מותג פרטי לא ידוע ייצור יצור אחזקות סחר ושות מאפה');
  const tokens = (t) => words(tidy(t)).map(stem).filter((w) => w.length >= 2 && !/^\d/.test(w) && !GENERIC.has(w));
  // known: חברות שנראו בתוצאות של הפריט הזה. ככה מזהים חברה שכתובה רק בשם.
  function brandOf(p, known = []) {
    const own = tokens(p.brand); if (own.length) return own;
    const name = words(tidy(`${p.name} ${p.about ?? ''}`)).map(stem); return known.find((b) => b.every((w) => name.includes(w))) ?? [];
  }
  const sameBrand = (a, b) => (a.length && b.length ? a.some((w) => b.some((v) => like(w, v))) : null);
  const brandsIn = (rows) => { const out = []; for (const r of rows) for (const o of [r?.pick, ...(r?.options ?? [])]) { const b = o && tokens(o.brand); if (b?.length && !out.some((x) => x.join() === b.join())) out.push(b); } return out.sort((a, b) => b.length - a.length); };

  // מילים שהופכות את המוצר למוצר אחר. מילה כזו בצד אחד בלבד אומרת שלא משווים.
  const KIND = set('חום חומה כהה דמררה גולדן מלא מלאה כוסמין כוסמת שיפון דורום תופח סוכרלוז ממתיק אורגני אורגנית טבעוני טבעונית סויה שקדים שיבולת עיזים עזים כבשים צאן בופלו נטול ללא מופחת דיאט זירו לייט מעושן מעושנת חריף חריפה קפוא קפואה קפואים מיובש מיובשים כבוש אבקה אבקת טבליות קפסולות נוזל נוזלי נוזלית סטיק תרסיס מילוי רפיל לח לחים מיני בייבי בטעם וניל שוקולד תות בננה מנגו אפרסק לימון תפוז פטל דובדבן אוכמניות אננס קוקוס קרמל אגוז אגוזים בוטנים פיסטוק דבש מנטה גריל פיצה בצל שום פלפל זיתים זעתר שמיר פטריות קינמון ברביקיו חמוץ מתוק חמאה עגבניות חלפיניו ברקת בסמטי יסמין פרסי סושי עגול שמן מים קוסקוס אטריות שוקו מוקה עדין חזק סנסיטיב הלבנה צבעוני שחור קטן גדול XL מגה צנצנת חופש אומגה שלם טחון עצם טואלט כפול');
  const PLAIN = set('ללא'), FIRM = set('אומגה חופש אורגני אורגנית');   // גם כשהמילה היא חלק משם החברה
  const LEVEL = /(?:מידה|שלב|מספר|מס'?|גודל)\s*([\d.]+\+?|[SMLX]{1,3}(?![A-Z]))/i;
  const layers = (t) => (/תלת|3\s*שכב|שלוש שכב/.test(t) ? 3 : /דו[ -]?שכב|2\s*שכב/.test(t) ? 2 : /4\s*שכב|ארבע שכב/.test(t) ? 4 : null);
  function traits(p, query, brand) {
    const text = tidy(p.name), q = words(tidy(query)).map(stem), plain = basic(query)?.plain ?? new Set(), all = words(text.replace(/(\d)\s*(?:אחוזים|אחוז|%)/g, '$1%')).map(stem).map((w) => (!KIND.has(w) && /^[בה]/.test(w) && w.length > 4 && KIND.has(w.slice(1)) ? w.slice(1) : w)), letter = /(?:^|\s)(?:S|M|L|XL)(?=\s|$)/.test(text);   // "בצנצנת"; "גדול L" זו מידה אחת
    return { kind: new Set(all.filter((w) => KIND.has(w) && !PLAIN.has(w) && !(letter && /^(?:גדול|קטן)$/.test(w)) && !plain.has(w) && !q.some((t) => like(t, w)) && (FIRM.has(w) || !brand.some((b) => like(b, w))))), fat: all.filter((w) => /^\d+(?:\.\d+)?%$/.test(w) && w !== '100%'), level: (text.match(LEVEL)?.[1] ?? text.match(/(?:^|[\s\d])(XXL|XL|L|M|S)(?=\s|$)/)?.[1])?.toUpperCase() ?? null, layers: layers(text) };
  }
  const clash = (a, b) => {
    if ([...a.kind].some((w) => ![...b.kind].some((v) => like(w, v))) || [...b.kind].some((w) => ![...a.kind].some((v) => like(w, v)))) return true;
    if (a.fat.length && b.fat.length && !a.fat.some((x) => b.fat.includes(x))) return true;
    return (a.level && b.level && a.level !== b.level) || (a.layers && b.layers && a.layers !== b.layers) || false;
  };

  // ---- שני מוצרים ----
  // מחזיר { tier, times }: times הוא כמה מ-b קונים כדי לקבל כמו a (רק מספר שלם), או null כשזה לא אותו דבר.
  const TIER = { same: 3, brand: 2, size: 1 };
  function relate(a, b, query, known = []) {
    if (a === b || Sal.barcode.same(a, b)) return { tier: 'same', times: 1 };
    const heavy = (p) => p.method !== 'BY_UNIT'; if (heavy(a) !== heavy(b)) return null;
    const x = brandOf(a, known), y = brandOf(b, known); if (clash(traits(a, query, x), traits(b, query, y))) return null;
    const tier = sameBrand(x, y) ? 'brand' : 'size'; if (heavy(a)) return a.method === b.method ? { tier, times: 1 } : null;
    const d = sizeOf(a), e = sizeOf(b), k = shared([d, e]); if (!k) return null;
    if (d.m && e.m && k === 'pcs' && !near(d.m / d.pcs, e.m / e.pcs, .15)) return null;   // 18 גלילי ענק הם לא 18 גלילים רגילים
    const t = d[k] / e[k]; if (near(t, 1)) return { tier, times: 1 };
    // 2 של 500 גרם מול קילו: רק באותה חברה, וכשהמחיר של שתיהן יחד לא רחוק. אחרת מכפילים קנייה בשביל השוואה.
    const n = Math.round(t); return tier === 'brand' && n >= 2 && n <= 4 && near(t, n) && !(b.price * n > a.price * 1.5) ? { tier, times: n } : null;
  }
  // כשאין אותו גודל: כמה רחוקים הגדלים. 30 גלילים ליד 32 ולא ליד 10. null כשזה מוצר אחר או שאין מידה משותפת.
  function apart(a, b, query, known) {
    if (a.method !== b.method || a.method !== 'BY_UNIT' || clash(traits(a, query, brandOf(a, known)), traits(b, query, brandOf(b, known)))) return null;
    const d = sizeOf(a), e = sizeOf(b), k = shared([d, e]); return k ? Math.abs(Math.log2(d[k] / e[k])) : null;
  }

  // ---- שורות של פריט אחד, לפי רשת, כמו שהן עכשיו ----
  const total = (r, k) => (r.method === 'BY_WEIGHT' ? (k === 'g' ? r.qty * 1000 : null) : sizeOf(r.pick)[k] * r.qty);
  // ---- נמכר לפי משקל ----
  // כל רשת מוכרת אחרת: בתפזורת לפי משקל, חבילה שנשקלת בחנות, או יחידות ששוקלים. packGrams: המשקל שכתוב על החבילה, אם כתוב.
  const packGrams = (p) => (p?.method === 'BY_WEIGHT' ? null : sizeOf(p.method === 'BY_UNIT' ? p : { ...p, method: 'BY_UNIT' }).g ?? null);
  // לפי איזה משקל משווים שורה שנשקלת. known: המשקל בכל רשת, או null כשהוא ייקבע רק בחנות. base: משקל אחד שמוסכם על כל מי שיודע, ולפיו מעריכים גם את מי שלא. null כשאין שורה שנשקלת.
  function weights(rows, query = rows.find(Boolean)?.item?.query ?? '') {
    const on = rows.filter((r) => r?.on && r.pick); if (!on.some((r) => r.method === 'BY_WEIGHT' || r.pick.method !== 'BY_UNIT')) return null;
    const known = on.map((r) => (r.method === 'BY_WEIGHT' ? r.qty * 1000 : (packGrams(r.pick) ?? 0) * r.qty) || null), sure = known.filter(Boolean), blind = sure.length < on.length;
    // "2 קיווי": שתי חבילות ברשת אחת ושני פירות באחרת. המשקל של האחת לא אומר כלום על השנייה
    const counted = blind && on.some((r, i) => !known[i] && r.pick.method === 'BY_PACKAGE' && r.item?.count && !r.item.size);
    const agree = sure.length > 0 && sure.every((v) => near(v, sure[0])), mixed = pairsOf(on, query, brandsIn(on)).clash;
    // מחיר סופי ליחידה בלי משקל כתוב: אי אפשר לדעת כמה קונים, ולכן אין מול מה להשוות
    const dark = on.some((r, i) => !known[i] && r.pick.method === 'BY_UNIT');
    return { known, blind, counted, agree, dark, base: agree && !counted && !mixed ? sure[0] : null };
  }
  function level(rows, query = rows.find(Boolean)?.item?.query ?? '') {
    const on = rows.filter((r) => r?.on && r.pick); if (on.length < 2 || on.length < rows.length) return { level: null };
    const [first, ...rest] = on, known = brandsIn(on);
    if (rest.every((r) => Sal.barcode.same(first.pick, r.pick))) return on.every((r) => r.qty === first.qty && r.method === first.method) ? { level: 'same' } : { level: 'packs', why: 'qty' };
    const pairs = pairsOf(on, query, known); if (pairs.clash) return { level: 'other' };
    const w = weights(on, query); if (w) return { level: w.dark ? null : w.base ? pairs.tier : w.counted || !w.known.some(Boolean) ? null : 'packs', weighed: true, ...(w.counted && { why: 'count' }), ...(w.base && { grams: w.base, blind: w.blind }) };
    const ds = on.map((r) => sizeOf(r.pick)), k = shared(ds); if (!k) return { level: ds.some((d) => Object.keys(d).length) ? 'packs' : null, unknown: true };
    const sums = on.map((r) => total(r, k)), rolls = k === 'pcs' && ds.every((d) => d.m) ? ds.map((d) => d.m / d.pcs) : null;
    if (!sums.every((v) => near(v, sums[0])) || (rolls && !rolls.every((v) => near(v, rolls[0], .15)))) return { level: 'packs' };
    return { level: pairs.tier, scaled: !on.every((r) => r.qty === first.qty) };
  }
  function pairsOf(on, query, known) {
    const b = on.map((r) => brandOf(r.pick, known)), t = on.map((r, i) => traits(r.pick, query, b[i])); let tier = 'brand', hit = false;
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { if (Sal.barcode.same(on[i].pick, on[j].pick)) continue; if (clash(t[i], t[j])) hit = true; if (!sameBrand(b[i], b[j])) tier = 'size'; }
    return { tier, clash: hit };
  }
  const fair = (l) => ['same', 'brand', 'size'].includes(l?.level);

  // מחיר ליחידה באותה מידה בכל הרשתות: לגליל, ל-100 גרם, לליטר. כשכולן מוסרות אורך, לפי מטרים. null כשאין מידה משותפת.
  const NAME = { g: '100 גרם', ml: 'ליטר', m: '10 מטר' }, MUL = { g: 100, ml: 1000, m: 10, pcs: 1 };
  function unitPrices(rows) {
    const on = rows.map((r) => (r?.on && r.pick?.price != null ? r.pick : null)), got = on.filter(Boolean); if (got.length < 2) return null;
    const heavy = (p) => p.method !== 'BY_UNIT', ds = got.map((p) => (heavy(p) ? { g: 1000 } : sizeOf(p))), long = ds.every((d) => d.m), k = long ? 'm' : shared(ds); if (!k) return null;
    const pieces = new Set(ds.map((d) => d.piece)), base = k === 'pcs' ? (pieces.size === 1 ? [...pieces][0] : [...pieces].find((x) => x !== 'יחידה') ?? 'יחידה') : NAME[k];
    let i = 0; const list = on.map((p) => (p ? { value: +(p.price / ds[i++][k] * MUL[k]).toFixed(2), base } : null)); return list;
  }
  const PLURAL = { 'גליל': 'גלילים', 'קפסולה': 'קפסולות', 'טבליה': 'טבליות', 'מגבון': 'מגבונים', 'שקיק': 'שקיקים', 'חיתול': 'חיתולים', 'שקית': 'שקיות', 'יחידה': 'יחידות' };
  const big = (v, u) => (v >= 1000 ? `${+(v / 1000).toFixed(2)} ${u === 'g' ? 'ק"ג' : 'ליטר'}` : `${+v.toFixed(1)} ${u === 'g' ? 'גרם' : 'מ"ל'}`);
  function label(p) { const d = sizeOf(p), k = shared([d]); return !k ? '' : k === 'pcs' ? `${d.pcs} ${PLURAL[d.piece] ?? 'יחידות'}` : k === 'm' ? `${d.m} מטר` : big(d[k], k); }

  // ---- בחירה: איזה מוצר לקחת בכל רשת ----
  const SLACK = 16;   // כמה נקודות דירוג מותר לוותר כדי שההשוואה תהיה על אותו דבר
  const { mine, closed, added } = Sal.align;
  function candidates(r) {
    if (!r || closed(r) || !r.pick) return null; if (mine(r)) return r.pick.inStock ? [r.pick] : null;
    const top = r.pick; if (!top.inStock || !(top.sure || r.matched)) return null;
    return r.options.filter((o) => o === top || (o.inStock && o.sure && o.price != null && o.special === top.special && !o.shun && o.liked >= top.liked && top.score - o.score <= SLACK && added(r, o) <= added(r, top) + 1));
  }
  // want: גודל שהמשתמש כתב או בחר ({ value, unit }), והוא קודם לכול. מחזיר לכל רשת { pick, times, tier }, או null כשאין לה מה להתאים.
  function plan(rows, want = null) {
    const query = rows.find(Boolean)?.item?.query ?? '', known = brandsIn(rows), cand = rows.map(candidates); if (cand.filter(Boolean).length < 2) return null;
    const fits = (p) => want && sizeOf(p)[want.unit] && near(sizeOf(p)[want.unit], want.value), held = rows.some((r, i) => cand[i] && mine(r));
    const cheap = cand.map((c) => (c ? Math.min(...c.map((o) => o.price ?? Infinity)) : 0));
    // צנצנת של קילו ב-12.90 ליד שקית של קילו ב-4.90: כשאין סיבה אחרת, לא בוחרים את היקרה
    const lose = (i, o, times) => (mine(rows[i]) ? 0 : rows[i].pick.score - o.score + (o.method !== 'BY_UNIT' ? 0 : Math.min(8, 4 * Math.max(0, (o.price * times) / (cheap[i] || 1) - 1.25))));
    let best = null, any = want && cand.some((c) => c?.some(fits));
    cand.forEach((list, at) => { for (const a of list ?? []) {
      if (any && !fits(a)) continue; if (held && !mine(rows[at])) continue;   // יש בחירה של המשתמש: משווים אליה
      const row = rows.map((r, i) => { if (!cand[i]) return null; if (i === at) return { pick: a, times: 1, tier: 'same', loss: lose(i, a, 1) };
        let top = null; for (const o of cand[i]) { const x = relate(a, o, query, known); if (!x || (x.times > 1 && mine(r))) continue; const loss = lose(i, o, x.times) + (x.times > 1 ? 6 : 0), v = TIER[x.tier] * 100 - (x.times > 1 ? 150 : 0) - loss; if (!top || v > top.v) top = { pick: o, times: x.times, tier: x.tier, loss, v }; }
        if (!top) for (const o of cand[i]) { const far = apart(a, o, query, known); if (far == null) continue; const loss = lose(i, o, 1), v = -40 * far - loss; if (!top || v > top.v) top = { pick: o, times: 1, tier: null, loss, v, far }; } return top; });
      const got = row.filter((x) => x?.tier), close = row.filter((x) => x && !x.tier), v = close.reduce((s, x) => s + 100 - 40 * Math.min(2, x.far) - x.loss, 0) + got.length * 1000 + got.filter((x) => x.times === 1).length * 200 + got.reduce((s, x) => s + TIER[x.tier] * 12 - x.loss, 0);
      if (got.length + close.length > 1 && (!best || v > best.v)) best = { v, row, anchor: a };
    } });
    return best && { row: best.row, anchor: best.anchor, full: best.row.every((x, i) => x?.tier || !cand[i]), anchorBrand: brandOf(best.anchor, known).length > 0, other: best.row.map((x, i) => (x?.tier === 'size' && !mine(rows[i]) ? i : -1)).filter((i) => i >= 0), lacks: best.row.map((x, i) => (!x?.tier && cand[i] ? i : -1)).filter((i) => i >= 0) };
  }
  // הרשתות שבהן אין בתוצאות אריזה בגודל שהמשתמש כתב
  const without = (rows, want) => rows.map((r, i) => (r?.pick && !closed(r) && !mine(r) && !r.options.some((o) => o.inStock && o.sure && near(sizeOf(o)[want.unit] ?? 0, want.value)) ? i : -1)).filter((i) => i >= 0);
  // גדלים שאפשר לבחור מהם כשהרשתות לא מסכימות: מה שיש ביותר מרשת אחת קודם
  function sizes(rows) {
    const all = new Map(); rows.forEach((r, i) => { for (const o of candidates(r) ?? []) { const d = sizeOf(o), k = shared([d]); if (!k || k === 'm') continue; const id = `${+d[k].toFixed(1)}${k}`, x = all.get(id) ?? { id, label: label(o), size: { value: d[k], unit: k, piece: d.piece }, shops: new Set() }; x.shops.add(i); all.set(id, x); } });
    return [...all.values()].sort((a, b) => b.shops.size - a.shops.size || a.size.value - b.size.value);
  }
  // כמה השורה ברת השוואה עכשיו. מי שבחר חברה מסוימת ברשת אחת לא מושווה לחברה אחרת שנבחרה לבד ברשת השנייה.
  function judge(rows, query) {
    const l = /** @type {any} */ (level(rows, query)), own = rows.filter((r) => r && mine(r)).length;
    const anyBrand = l.weighed && Sal.request.fresh(query);   // לפרי ולירק במשקל אין חברה
    return l.level === 'size' && own && own < rows.length && !anyBrand ? { ...l, level: 'brandless' } : l;
  }
  // איך קוראים לחברה כשמחפשים אותה: המילה מהשדה שכתובה גם בשם. כשהשדה הוא היצרן ("קימברלי קלארק") והשם הוא המותג ("לילי"), המילה מהשם.
  function brandText(p, query = '') {
    if (!p) return ''; const b = words(tidy(p.brand)).filter((w) => !GENERIC.has(stem(w)) && !/^\d/.test(w)), name = words(tidy(p.name)), q = words(tidy(query)).map(stem);
    const both = b.filter((w) => name.some((v) => like(stem(v), stem(w)))); if (both.length) return both.slice(0, 2).join(' ');
    const own = name.find((w) => w.length > 2 && /^[א-ת']+$/.test(w) && !KIND.has(stem(w)) && !GENERIC.has(stem(w)) && !FILLER?.has?.(stem(w)) && !q.some((t) => like(t, stem(w))) && !pieceOf(w) && !PACKS[w] && !/שכב|ליטר|גרם/.test(w)); return own ?? b.slice(0, 2).join(' ');
  }
  Sal.like = { PLURAL, brandText, sizeOf, packGrams, weights, relate, level, judge, fair, unitPrices, label, plan, without, sizes, brandOf, brandsIn, tokens, key };
})();
