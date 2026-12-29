// מתמונה לשורות: מקבל מה שהמודלים בטלפון ראו (תיבות ושורות כיתוב, Sight.java) ומחזיר מוצרים לאישור.
// כאן אין חיפוש ואין רשת. מה שלא נקרא היטב מסומן, ומה שלא נקרא בכלל נשאר ריק כדי שהמשתמש יכתוב.
(() => {
  const Sal = globalThis.Sal, { words, stem } = Sal.text, { HARD, SOFT, NAMED, BRANDS, SHAPES } = Sal.labels, { HEADS, MODS, AFTER, ALWAYS } = Sal.words;

  // ---- קריאה סלחנית: אותיות שקורא התוויות מבלבל ביניהן עולות פחות ----
  const TWINS = ['דר', 'החת', 'וזין', 'סםט', 'כב', 'גנ', 'עצ', 'פכ', 'מט', 'רו', 'לי', 'קפ', 'שע', 'o0', 'il1', 'bh', 'ec', 'uv', 'nm', 'rn', 'a4'];
  const near = new Set(TWINS.flatMap((t) => [...t].flatMap((a) => [...t].filter((b) => b !== a).map((b) => a + b))));
  const FINAL = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ' }, plain = (w) => w.toLowerCase().replace(/["'`.-]/g, '').replace(/[םןץףך]/g, (c) => FINAL[c]).replace(/יי/g, 'י').replace(/וו/g, 'ו');
  function distance(a, b, limit) {
    if (a === b) return 0; if (Math.abs(a.length - b.length) > limit) return 9;
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const next = [i]; let least = i;
      for (let j = 1; j <= b.length; j++) { const c = a[i - 1] === b[j - 1] ? 0 : near.has(a[i - 1] + b[j - 1]) ? .5 : 1; next[j] = Math.min(row[j - 1] + c, row[j] + (a[i - 1] === a[i - 2] ? .5 : 1), next[j - 1] + 1); least = Math.min(least, next[j]); }
      if (least > limit) return 9; row = next;
    }
    return row[b.length];
  }
  const allow = (n) => (n <= 3 ? 0 : n === 4 ? .5 : n <= 6 ? 1 : n <= 9 ? 1.5 : 2);

  // ---- אוצר המילים: כל כתיב הוא רצף מילים ----
  const book = [];
  for (const [kind, table] of [['hard', HARD], ['soft', SOFT], ['named', NAMED], ['brand', BRANDS]]) for (const t of table) for (const f of t.forms) { const ws = words(f).map(plain).filter(Boolean); if (ws.length) book.push({ kind, name: t.name, ws, len: ws.join('').length, he: /[\u05D0-\u05EA]/.test(f) }); }
  // מילה שהיא כבר מילה של סופר נקראת כמו שהיא, ולא "מתוקנת" למילה דומה ("פרסי" הוא אורז פרסי, לא פרסיל)
  const real = new Set(book.flatMap((f) => f.ws)), known = (w) => real.has(w) || MODS.has(stem(w)) || HEADS.has(stem(w));
  // שמות סדרה ("Javel" הוא אקונומיקה של סנו). סדרה בשם של מילה רגילה נחשבת רק כשגם החברה כתובה על האריזה.
  const RANGES = new Map(Sal.ranges.LIST.map((e) => [e.name, e]));
  for (const e of Sal.ranges.LIST) if (e.brand) for (const f of e.forms) { const ws = words(f).map(plain).filter(Boolean); book.push({ kind: 'range', name: e.name, ws, len: ws.join('').length, he: /[\u05D0-\u05EA]/.test(f), brand: e.brand, strict: e.strict }); }
  const byLen = [...book].sort((a, b) => b.len - a.len);

  const FINE = /רכיב|מכיל|עלול|אלרג|סימון|תזונ|קלורי|אנרגי|חלבונ|פחמימ|נתרן|רווי|כמות|גבוהה|מתוכנ|כשר|השגחת|בדצ|רבנות|יצרנ|מיוצר|יבואנ|לשמור|אחסונ|תאריכ|ingredient|nutrition/;
  const TASTE = new Set(['בטעמ', 'עמ', 'ללא', 'בתוספת', 'ותוספת', 'בציפוי', 'במילוי', 'במילו', 'בסגנונ', 'מ', 'של', 'לא', 'בלי', 'נטול', 'ומכיל', 'מועשר', 'דל', 'מופחת', 'with', 'flavor', 'flavored', 'free', 'no'].map(plain));
  const DAIRY = /חלב|גבינ|קוטג|יוגורט|שמנת|בולגרית|צפתית|לבנה|לבן|פטה|צהובה|מוצרלה|גאודה|טחון|אשל|מעדן|אקטיביה|קממבר/;
  /** @type {any[][]} */ const OZ = [[/^(?:קג|קילו|קילוגרמ|kg)$/, 'g', 1000], [/^(?:גרמ|גר|ג|g|gr|gram)$/, 'g', 1], [/^(?:ליטר|ל|l|liter|litre)$/, 'ml', 1000], [/^(?:מל|ml)$/, 'ml', 1]];

  function lineOf(l, i) {
    const raw = words(l.t.replace(/(\d)([א-תa-z])/gi, '$1 $2').replace(/([א-תa-z]"?)(\d)/gi, '$1 $2').replace(/(\d),(\d)/g, '$1.$2')), ws = raw.map(plain);
    return { ...l, i, raw, ws, flat: ws.join(' '), fine: FINE.test(ws.join(' ')) };
  }
  // שורה שממשיכה את הקודמת: ממש מתחתיה, באותו גודל בערך
  function below(a, lines) {
    return lines.filter((b) => b !== a && b.y > a.y && b.y - a.y < 1.1 * (a.h + b.h) && Math.abs(b.x - a.x) < .5 * (a.w + b.w) * .8 && b.h < a.h * 2 && a.h < b.h * 2).sort((p, q) => p.y - q.y)[0];
  }
  // חיפוש כתיב אחד ברצף מילים. מחזיר את המקום, המרחק, וכמה מילים תפס
  function spot(form, ws) {
    let best = null; const n = form.ws.length;
    for (let i = 0; i + n <= ws.length; i++) {
      let d = 0; for (let j = 0; j < n && d < 9; j++) { const w = form.ws[j], x = ws[i + j] === w ? 0 : known(ws[i + j]) ? 9 : distance(ws[i + j], w, allow(w.length)); d = x > allow(w.length) ? 9 : d + x; }
      if (d < 9 && (!best || d < best.d)) best = { at: i, n, d };
    }
    if (best) return best;
    // הרווח בין מילים הלך לאיבוד ("אפונתגינה"): מחפשים את הכתיב בתוך מילה ארוכה
    const whole = form.ws.join('');
    if (whole.length >= 4) for (let i = 0; i < ws.length; i++) if (ws[i].length > whole.length) { const p = Math.max(ws[i].indexOf(whole), ws[i].indexOf(whole.replace(/ה$/, 'ת'))); if (p === 0 || (p > 0 && whole.length >= 5)) return { at: i, n: 1, d: .4, inner: true, start: p }; }
    if (n > 1) for (let i = 0; i < ws.length; i++) { const x = known(ws[i]) && ws[i] !== whole ? 9 : distance(ws[i], whole, 1); if (x <= 1) return { at: i, n: 1, d: x }; }
    return null;
  }

  // ---- מוצר אחד: שורות הכיתוב שעליו -> שם, חברה, אחוז וגודל ----
  function readOne(texts) {
    const lines = texts.map(lineOf).filter((l) => l.ws.length && l.c > .35); if (!lines.length) return null;
    const top = Math.max(...lines.filter((l) => l.c > .5).map((l) => l.h), .0001), size = (l) => Math.min(1, l.h / top) ** .6;
    const found = [];
    for (const l of lines) {
      const next = below(l, lines), span = next && next.ws.length ? [...l.ws, ...next.ws] : l.ws, own = l.ws.length;
      for (const f of byLen) {
        const s = spot(f, f.ws.length > 1 ? span : l.ws); if (!s || s.at >= own) continue;
        if (f.len <= 3 && (s.d || l.c < .8 || size(l) < .45)) continue;
        if (!f.he && f.len <= 5 && (s.d || size(l) < .5)) continue;
        if (f.kind === 'brand' && s.d && size(l) < .55) continue;
        if (f.kind === 'range' && s.d > (f.len > 6 ? 1 : .5)) continue;              // שם סדרה או חברה קצר דומה מדי למילים אחרות
        if (f.kind === 'brand' && s.d && f.len <= 5 && (RANGES.has(f.name) || /^(?:ניקול|קרמה|כיף|סיף|רייד|קלגון)$/.test(f.name))) continue;
        const before = l.ws[s.at - 1], w = l.ws[s.at] ?? '';
        let v = size(l) * (.35 + .65 * l.c) * (1 - .22 * s.d) * (1 + .22 * (f.ws.length - 1)) * (1 + .02 * Math.min(f.len, 10));
        const taste = before && TASTE.has(before); if (taste) v *= .3;
        if (l.fine) v *= .12;
        if (f.kind === 'soft') v *= .5; if (f.kind === 'named') v *= 1.15;
        if (s.inner) v *= s.start ? .5 : .9;
        found.push({ f, s, l, v, taste, w });
      }
    }
    // כתיב ארוך בולע את הקצר שבתוכו
    const covers = (a, b) => a !== b && a.l === b.l && a.s.at <= b.s.at && a.s.at + a.s.n >= b.s.at + b.s.n && a.f.len > b.f.len && a.v >= b.v * .7;
    const left = found.filter((b) => !found.some((a) => a.f.kind !== 'brand' && b.f.kind !== 'brand' && covers(a, b)));
    const types = left.filter((x) => x.f.kind !== 'brand' && x.f.kind !== 'range').sort((a, b) => b.v - a.v), brands = left.filter((x) => x.f.kind === 'brand' && !x.l.fine).sort((a, b) => b.v - a.v);
    const line = left.filter((x) => x.f.kind === 'range' && !x.l.fine && x.v > .3 && (!x.f.strict || brands.some((b) => b.f.name === x.f.brand))).sort((a, b) => b.v - a.v)[0], own = line && RANGES.get(line.f.name);
    // גם לקרפור יש "Javel": כשכתובה על האריזה חברה אחרת, הסוג נשאר והחברה היא זו שכתובה
    const other = own && !brands.some((b) => b.f.name === own.brand) ? brands.find((b) => b.v > .3)?.f.name : null, range = own && (other ? { ...own, brand: '', name: other } : own);
    // בלי סוג מוצר ברור, גם חברה וסוג שנקראו חלש עדיפים על שם שאף חנות לא מכירה
    const t = types[0], brand = other ?? range?.brand ?? brands.find((b) => b.v > (t?.v > .22 ? .3 : .12))?.f.name ?? null;

    // מספר בתוך שורה עברית נאמן רק אחרי קריאה חוזרת מילה מילה (n), כי הקורא משמיט שם ספרות
    const digits = (l) => (l.n && l.nc > .55 ? { ...lineOf({ ...l, t: l.n }), c: /[a-z]\d|\d[a-z]*\d*[א-ת]\d/i.test(l.n) ? 0 : l.nc } : /[א-ת]/.test(l.t) ? { ...l, c: l.c * .7 } : l);
    // "500" בשורה אחת ו"גרם" בשורה שלידה
    const near = (l) => /^\d{2,4}$/.test(l.flat) && lines.find((g) => /^(?:גרמ|גר|מל|g|ml)(?: |$)/.test(g.flat) && Math.abs(g.y - l.y) < 1.2 * (g.h + l.h) && Math.abs(g.x - l.x) < .8 * (g.w + l.w)), joined = (l) => { const g = near(l); return g ? { ...lineOf({ ...l, t: l.t + ' ' + g.raw[0] }), c: Math.min(l.c, .3 + g.c) } : l; };
    let percent = null, weight = null;
    for (const l of lines.map((l) => joined(digits(l))).sort((a, b) => b.h - a.h)) {
      const m = /(\d{1,2}(?:\.\d)?)\s*%/.exec(l.t.replace(/,/g, '.')) ?? /%\s*(\d{1,2}(?:\.\d)?)(?!\d)/.exec(l.t.replace(/,/g, '.'));
      if (m && !percent && l.c > .6 && +m[1] <= 45 && (/שומנ/.test(l.flat) || size(l) > .3) && !/סוכר|פרי|חלבונ|קקאו|תוספת/.test(l.flat)) percent = { v: +m[1], c: l.c };
      l.ws.forEach((w, i) => {
        const n = /^\d+(?:\.\d+)?$/.test(w) ? +w : null, u = n && l.ws[i + 1] && OZ.find(([re]) => re.test(l.ws[i + 1])); if (!u) return;
        const value = n * u[2], said = /תכולה|משקל|נקי|נטו/.test(l.flat); if (value < 20 || value > 12000 || /חלבונ|סוכר|שומנ|פחמימ|מנה/.test(l.ws.slice(i + 2, i + 4).join(' ')) || (value === 100 && !said) || /סימון|תזונ|סינונ|מסוננ/.test(l.flat)) return;
        const v = l.c * (said ? 2 : 1) * (.4 + size(l)); if (!weight || v > weight.v) weight = { v, size: { value, unit: u[1] }, c: l.c };
      });
    }
    const pack = weight && weight.c > .7 ? weight.size : null, conf = (x) => x.l.c * (1 - .18 * x.s.d);
    // שם של סדרה או של חברה שמוכרת סוג אחד: הסוג מהטבלה, אלא אם כתוב סוג אחר. כמה סוגים אפשריים: לא מנחשים, והרשימה שואלת
    const known = range ?? RANGES.get(brand), typed = types.find((x) => x.f.kind === 'hard' && x.v > .22 && !x.taste);
    if (known && !typed && (range || brands.some((b) => b.f.name === brand && b.v > .3)) && !(t?.f.kind === 'named' && t.v > .42) && (range || !t || t.v < .42)) {
      const type = known.types.length === 1 ? known.types[0] : null, from = line ?? brands.find((b) => b.f.name === brand);
      return { query: Sal.ranges.named(known, type ?? ''), size: pack, status: type && from.v > .6 && !from.s.d && from.l.c > .85 ? 'sure' : 'check', type, brand, score: +from.v.toFixed(2) };
    }
    if (t && t.v > .22) {
      const name = describe(t, lines), fat = percent && DAIRY.test(name) && !/%/.test(name) ? ` ${percent.v}%` : '';
      const query = [name + fat, brand && !same(brand, name) ? brand : null, other ? null : range?.name].filter(Boolean).join(' '), rival = types.find((x) => x.f.name !== t.f.name && x.f.kind !== 'soft' && !name.includes(x.f.name) && !x.taste && x.l !== t.l);
      // "עגבניות קנור" או סתם "עוף": כנראה הטעם של משהו אחר
      const half = (t.f.kind === 'soft' && brand) || /^(?:עוף|הודו|בשר|דג|דגים)$/.test(query.replace(brand ?? ' ', '').trim());
      const sure = !half && conf(t) > .8 && t.v > .42 && !t.s.inner && !(rival && rival.v > t.v * .8);
      return { query, size: pack, status: sure ? 'sure' : 'check', type: t.f.name, brand, score: +t.v.toFixed(2) };
    }
    // אין מוצר מוכר: הכיתוב הגדול והברור ביותר, תמיד לבדיקה
    const big = lines.filter((l) => !l.fine && l.c > .8 && l.ws.some((w) => /[א-ת]{3,}|[a-z]{4,}/.test(w))).sort((a, b) => b.h * b.c - a.h * a.c)[0];
    const name = big ? Sal.ranges.norm(big.raw.filter((w) => /[א-תa-z]{2,}/i.test(w) && !TASTE.has(plain(w))).slice(0, 3).join(' ')) : '';
    const query = [name, brand && !same(brand, name) ? brand : null].filter(Boolean).join(' ');
    return query ? { query, size: pack, status: 'check', type: null, brand, score: 0 } : null;
  }
  const same = (a, b) => { const x = words(b).map(plain).join(' '); return x.includes(words(a).map(plain).join(' ')); };
  // מצרפים למוצר את התיאור שכתוב לידו: "גבינה" + "צהובה", "קמח" + "מלא", "נקניקיות" + "עוף"
  function describe(t, lines) {
    if (t.f.kind === 'named' || !t.f.he) return t.f.name;
    const l = t.l, out = [t.f.name], known = new Set(words(t.f.name).map(stem)), head = stem(words(t.f.name).at(-1)), next = below(l, lines);
    const rest = [...l.raw.slice(t.s.at + t.s.n), ...(t.s.at + t.s.n >= l.ws.length && next && next.c > .7 && !next.fine ? next.raw : [])];
    for (const w of rest.slice(0, 2)) {
      const s = stem(w); if (known.has(s)) continue;
      if (/^[א-ת'"]{2,}$/.test(w) && (MODS.has(s) || AFTER[head]?.has(s) || (ALWAYS.has(head) && out.length === 1)) && !BRANDS.some((b) => same(b.name, w))) { out.push(w); known.add(s); } else break;
    }
    return out.join(' ');
  }

  // ---- תמונה שלמה ----
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]), over = (a, b) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  const inside = (l, b, pad = .02) => l.x > b[0] - pad && l.x < b[2] + pad && l.y > b[1] - pad && l.y < b[3] + pad;
  const hull = (ls) => [Math.min(...ls.map((l) => l.x - l.w / 2)), Math.min(...ls.map((l) => l.y - l.h / 2)), Math.max(...ls.map((l) => l.x + l.w / 2)), Math.max(...ls.map((l) => l.y + l.h / 2))];
  // seen: { items: [{ k: מספר הסוג, s: ביטחון, b: [x0,y0,x1,y1] }], texts: [{ t, c, x, y, w, h }] }. הכול ביחס לתמונה, 0 עד 1
  // כמה מוצרים זה לצד זה בלי שזוהו אריזות: עמודות כיתוב שרווח נקי מפריד ביניהן, ובכל אחת סוג מוצר אחר וברור
  const soft = new Set(SOFT.map((t) => t.name));
  function columns(texts) {
    const cols = [];
    for (const l of [...texts].sort((a, b) => a.x - a.w / 2 - b.x + b.w / 2)) { const c = cols.at(-1); if (c && l.x - l.w / 2 < c.end + .015) { c.texts.push(l); c.end = Math.max(c.end, l.x + l.w / 2); } else cols.push({ texts: [l], end: l.x + l.w / 2 }); }
    const read = cols.map((c) => ({ ...c, r: readOne(c.texts) })).filter((c) => c.r?.type && c.r.score > .35 && !soft.has(c.r.type));
    // "אמנון" ליד "פילה אמנון" הם אותה אריזה, לא שני מוצרים
    if (read.some((a, i) => read.some((b, j) => i !== j && (a.r.query.includes(b.r.type) || b.r.query.includes(a.r.type))))) return [];
    const best = Math.max(...read.map((c) => c.r.score)); for (const c of read) if (c.r.score < .55 * best) c.r.status = 'check';
    return read;
  }
  // שני כיתובים של אותו סוג, זה מעל זה: אותה אריזה
  const beside = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .3 * Math.min(a[2] - a[0], b[2] - b[0]);
  function scan(seen) {
    const PACK = SHAPES.length - 1, texts = seen.texts.filter((l) => l.t.trim()), good = texts.filter((l) => l.c > .6 && words(l.t).some((w) => w.length > 2));
    let packs = seen.items.filter((d) => d.k === PACK && d.s > .3).sort((a, b) => area(b.b) - area(a.b));
    // תיבה שרובה בתוך תיבה אחרת: אותו מוצר, אלא אם יש בגדולה כמה כאלה (מדף שלם שסומן כתיבה אחת)
    const kids = (p) => packs.filter((q) => q !== p && over(p.b, q.b) > .8 * area(q.b));
    packs = packs.filter((p) => kids(p).filter((q) => area(q.b) > .08 * area(p.b)).length < 2); packs = packs.filter((q, i) => !packs.some((p, j) => j < i && over(p.b, q.b) > .7 * area(q.b)));
    const mine = new Map(packs.map((p) => [p, []])), loose = [];
    for (const l of texts) { const p = packs.filter((q) => inside(l, q.b)).sort((a, b) => area(a.b) - area(b.b))[0]; (p ? mine.get(p) : loose).push(l); }
    // כיתוב שאף תיבה לא מכסה: מקבצים לפי קרבה
    const groups = [];
    for (const l of loose) {
      const near = groups.filter((g) => g.some((m) => Math.abs(m.x - l.x) < .5 * (m.w + l.w) + 1.2 * Math.max(m.h, l.h) && Math.abs(m.y - l.y) < 2.6 * Math.max(m.h, l.h) + .02));
      const g = [l, ...near.flat()]; for (const n of near) groups.splice(groups.indexOf(n), 1); groups.push(g);
    }
    const out = [];
    // תיבה אחת לכל היותר: כנראה מוצר אחד שמחזיקים ביד, וכל הכיתוב שלו
    const alone = packs.length <= 1 && !seen.items.some((d) => d.k !== PACK && d.s > .5), side = alone ? columns(texts) : [];
    if (side.length > 1) for (const g of side) out.push({ ...g.r, box: hull(g.texts), count: 1 });
    else if (alone && texts.length) { const r = readOne(texts); out.push({ ...(r ?? { query: '', size: null, status: 'none' }), box: packs[0]?.b ?? hull(texts), count: 1 }); }
    else {
      for (const p of packs) { const r = readOne(mine.get(p)); if (r || area(p.b) > .015) out.push({ ...(r ?? { query: '', size: null, status: 'none' }), box: p.b, count: 1 }); }
      const free = columns(loose), rest = free.length > 1 ? free : groups.map((texts) => ({ texts, r: readOne(texts) })).filter((g) => g.r?.type && g.r.score > .35 && !soft.has(g.r.type));
      for (const g of rest) if (!out.some((o) => o.type && (o.query.includes(g.r.type) || g.r.query.includes(o.type)) && beside(o.box, hull(g.texts)))) out.push({ ...g.r, box: hull(g.texts), count: 1 });
    }
    // פירות וירקות: רק מה שלא מצויר על אריזה
    const fresh = new Map();
    for (const d of seen.items) {
      if (d.k === PACK || d.s < .4 || packs.some((p) => over(p.b, d.b) > .6 * area(d.b)) || good.some((l) => inside(l, d.b, .01))) continue;
      const f = fresh.get(d.k) ?? { query: SHAPES[d.k], n: 0, s: 0, box: d.b }; f.n++; f.s = Math.max(f.s, d.s); if (area(d.b) > area(f.box)) f.box = d.b; fresh.set(d.k, f);
    }
    for (const f of fresh.values()) out.push({ query: f.query, size: null, status: f.s > .65 ? 'sure' : 'check', type: f.query, brand: null, box: f.box, count: f.n > 1 && f.n <= 12 ? f.n : null, fresh: true });
    // אותו מוצר כמה פעמים: כמות
    const rows = [];
    for (const r of out) { const twin = r.query && rows.find((x) => x.query === r.query && !r.fresh); if (twin) { twin.count = (twin.count ?? 1) + 1; twin.size ??= r.size; if (r.status === 'sure') twin.status = 'sure'; } else rows.push(r); }
    return rows;
  }
  Sal.scan = { scan, readOne, distance, plain };
})();
