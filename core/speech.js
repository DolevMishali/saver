// דיבור -> שורות. זיהוי הדיבור מחזיר טקסט רצוף, בדרך כלל בלי פסיקים:
// "חלב שתי חבילות פסטה חצי קילו עגבניות וביצים" -> ארבעה פריטים, כל אחד עם הכמות שלו.
// שורה: { said, item, why, cuts, open }. item הוא אותו מבנה של core/parser.js, או null כשנאמרה רק כמות.
// why ריק אומר שהפירוק ברור. אחרת השורה מסומנת, והמשתמש מתקן לפני שמשהו מחופש.
(() => {
  const Sal = globalThis.Sal, { clean, stem } = Sal.text, { parse, unitOf, isContainer } = Sal.parser, W = Sal.words;
  const UNITS = { __proto__: null, 'אחד': 1, 'אחת': 1, 'שני': 2, 'שתי': 2, 'שניים': 2, 'שנים': 2, 'שתיים': 2, 'שתים': 2, 'זוג': 2, 'שלוש': 3, 'שלושה': 3, 'שלושת': 3, 'ארבע': 4, 'ארבעה': 4, 'חמש': 5, 'חמישה': 5, 'חמשה': 5, 'שש': 6, 'שישה': 6, 'ששה': 6, 'שבע': 7, 'שבעה': 7, 'שמונה': 8, 'תשע': 9, 'תשעה': 9, 'עשר': 10, 'עשרה': 10, 'תריסר': 12 };
  const TENS = { __proto__: null, 'עשרים': 20, 'שלושים': 30, 'ארבעים': 40, 'חמישים': 50, 'שישים': 60, 'שבעים': 70, 'שמונים': 80, 'תשעים': 90 };
  const PART = { __proto__: null, 'חצי': .5, 'רבע': .25 };
  const PLACE = /^(?:שני|שתי|שלושת|זוג)$/;   // "שתי חלות": הצורה הזו באה תמיד לפני המוצר
  const PACK = [[/^שישי(?:יה|ה|ות|יות|ית|יית)$/, 'שישיית'], [/^רביעי(?:יה|ה|ות|יות|ית|יית)$/, 'רביעיית'], [/^שמיני(?:יה|יות|יית)$/, 'שמיניית']];
  const PERCENT = /^(?:אחוז|אחוזים|%)$/, INDEX = /^\d+(?:\.\d+)?%$/;
  // מילים שאומרים בין מוצר למוצר, ואין להן מקום ברשימה
  const FILLER = ['היי', 'הי', 'שלום', 'אהלן','אני (?:גם )?(?:צריך|צריכה|רוצה)(?: גם)?(?: לקנות)?', 'אנחנו (?:צריכים|רוצים)(?: גם)?(?: לקנות)?', '(?:צריך|צריכה|צריכים)(?: גם)?(?: לקנות)?', 'לקנות', 'ת?(?:וסיף|וסיפי|רשום|רשמי|ביא|ביאי)(?: (?:לי|לנו|גם|בבקשה|שם))*', 'חסר(?:ה|ים|ות)?(?: (?:לי|לנו|גם|בבית))*', 'נגמר(?:ה|ו)?(?: (?:לי|לנו|גם|ה))*',
    'אחר כך', 'אחרי זה', 'ואז', 'ו?גם', 'ו?עוד', 'מה עוד', 'זה הכל', 'זה הכול', 'זהו', 'תודה(?: רבה)?', 'בבקשה', 'יאללה', 'רגע', 'שנייה', 'אה+', 'א+מ+', 'הממ+', 'אוקיי?', 'פסיק', 'נקודה', 'שורה חדשה'];
  const FILL = new RegExp(`(^|\\s|\\|)(?:${FILLER.join('|')})(?=\\s|\\||$)`, 'g'), SOFT = /^(?:כמה|קצת|של|אז|טוב|כן|יש|בערך|איזה|איזו)$/;

  function normal(text) {
    let s = clean(String(text ?? '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]|\p{Extended_Pictographic}/gu, '')).replace(/½/g, ' חצי ').replace(/¼/g, ' רבע ').replace(/(\d),(\d)/g, '$1.$2').replace(/([\u05D0-\u05EA])[-–־]([\u05D0-\u05EA])/g, '$1 $2').replace(/(\d)\s*%/g, '$1% ')
      .replace(/(\d)(?=(?:ק"ג|קג|גרם|גר|ליטר|מ"ל|מל)(?:\s|$))/g, '$1 ').replace(/[,;،!?:\n]|\.(?!\d)/g, ' | ').replace(/[()[\]*•]/g, ' ').replace(/\s+/g, ' ');
    for (let was; was !== s;) { was = s; s = s.replace(FILL, '$1|'); }
    return s.split('|').map((x) => x.trim()).filter(Boolean);
  }
  const own = (w) => { const k = stem(w); return W.HEADS.has(k) || W.MODS.has(k) || W.byFirst.has(k); };   // מילה מוכרת כמו שהיא, גם אם היא מתחילה ב-ו'
  const bare = (w) => (/^ו[\u05D0-\u05EA\d]/.test(w) && w.length > 2 && !own(w) ? w.slice(1) : w);

  // מספר שמתחיל ב-i: { value, next, place }
  function number(ts, i) {
    let w = bare(ts[i] ?? ''), v = null, n = i + 1;
    if (/^\d+(?:\.\d+)?$/.test(w)) v = +w;
    else if (/^\d+\/\d+$/.test(w)) { const [a, b] = w.split('/'); v = a / b; }
    else if (w in PART) return { value: PART[w], next: n, part: true };
    else if (/^שלוש(?:ת|ה)$/.test(w) && ts[n] === 'רבעי') return { value: .75, next: n + 1, part: true };
    else {
      const small = (k) => { const x = bare(ts[k] ?? ''); return x in UNITS ? UNITS[x] : null; };
      v = 0; let any = false;
      if (w === 'מאה') { v = 100; any = true; } else if (w === 'מאתיים') { v = 200; any = true; } else if (w === 'אלף') { v = 1000; any = true; } else if (small(i) && ts[n] === 'מאות') { v = small(i) * 100; n++; any = true; }
      if (any) w = bare(ts[n] ?? '');
      if (w in TENS) { v += TENS[w]; if (any) n++; any = true; if (/^ו/.test(ts[n] ?? '') && small(n) && small(n) < 10) { v += small(n); n++; } }
      else if (!any && w in UNITS) { v = UNITS[w]; any = true; if (v < 10 && /^(?:עשרה|עשר)$/.test(ts[n] ?? '')) { v += 10; n++; } }
      if (!any) return null;
    }
    if (ts[n] === 'וחצי' && !unitOf(ts[n + 1] ?? '') ) { v += .5; n++; } else if (ts[n] === 'וחצי' && unitOf(ts[n + 1] ?? '')) { v += .5; n++; }
    return { value: v, next: n, place: PLACE.test(w) };
  }
  // כמות שמתחילה ב-i: { count, size, next, place } או { percent, next }
  function amount(ts, i) {
    const n = number(ts, i), j = n ? n.next : i, w = n ? ts[j] ?? '' : bare(ts[j] ?? '');
    if (!n && INDEX.test(ts[i] ?? '')) return { percent: ts[i], next: i + 1 };
    if (PERCENT.test(w)) return n ? { percent: `${n.value}%`, next: j + 1 } : { percent: `${number(ts, j + 1)?.value === 1 ? 1 : 1}%`, next: number(ts, j + 1)?.value === 1 ? j + 2 : j + 1 };
    const pack = PACK.find(([re]) => re.test(w))?.[1];
    if (pack) return { count: n?.value > 1 ? n.value : null, size: null, pack, next: j + 1, place: /ית$/.test(w) };
    const u = unitOf(w);
    if (u) {
      let value = (n ? n.value : 1) * u.mul, next = j + 1;
      const more = { 'וחצי': .5, 'ורבע': .25 }[ts[next]];
      if (more && !unitOf(ts[next + 1] ?? '')) { value += more * u.mul; next++; }
      return { count: null, size: { value: +value.toFixed(3), unit: u.unit }, next };
    }
    if (isContainer(w) && !phrase(ts, j) && (n || /ת$|^(?:בקבוק|קרטון|שקית|פחית|גביע|מיכל|כיכר|צרור|ראש|מארז|צנצנת)$/.test(w))) return { count: n && n.value >= 1 ? Math.round(n.value) : 1, size: null, next: j + 1, place: !n && /ת$|י$/.test(w), holder: true };
    if (n && !n.part && Number.isInteger(n.value) && n.value > 0) return { count: n.value, size: null, next: j, place: n.place };
    return null;
  }
  function phrase(ts, i, known = null) {   // צירוף קבוע שמתחיל ב-i: כמה מילים, או 0
    const first = stem(bare(ts[i] ?? ''));
    for (const map of [known, W.byFirst]) for (const p of map?.get(first) ?? []) if (p.every((x, k) => !k || x === stem(ts[i + k] ?? ''))) return p.length;
    return 0;
  }
  // מוצר שמתחיל ב-i: { words, next, odd (מילים לא מוכרות), cuts, more (צבע נוסף של אותו מוצר), open }
  function product(ts, i, known) {
    const size = phrase(ts, i, known), out = [bare(ts[i]), ...ts.slice(i + 1, i + Math.max(1, size))], first = stem(out[0]);
    const odd = !size && !W.HEADS.has(first) && !W.ALWAYS.has(first) && !W.AFTER[first] ? [out[0]] : [], cuts = [];
    let j = i + out.length, link = false, more = null;
    for (; j < ts.length; j++) {
      const raw = ts[j], k = stem(raw), last = stem(out.at(-1)), q = amount(ts, j);
      if (q?.percent) { out.push(q.percent); j = q.next - 1; link = false; continue; }
      if (link) { out.push(q?.count && !q.holder ? String(q.count) : raw); if (q?.count && !q.holder) j = q.next - 1; link = false; continue; }
      if (q) break;
      const base = /^[במל]/.test(out.at(-1)) ? stem(out.at(-1).slice(1)) : last, bound = out.length === 1 && W.ALWAYS.has(last);   // "בשמן זית"
      const after = W.AFTER[last]?.has(k) || W.AFTER[base]?.has(k) || (out.length > 1 && out.slice(1).every((w) => INDEX.test(w) || W.MODS.has(stem(w))) && W.AFTER[first]?.has(k));
      if (bound && bare(raw) === raw) { const p = phrase(ts, j, known); out.push(...ts.slice(j, j + Math.max(1, p))); j += Math.max(1, p) - 1; continue; }
      if (W.LINKS.has(k)) { out.push(raw); link = true; continue; }
      if (after && !(phrase(ts, j, known) > 1 && !W.AFTER[last]?.has(k))) { out.push(raw); continue; }
      if (phrase(ts, j, known) > 1) break;
      if (W.MODS.has(k)) { out.push(raw); continue; }
      const rest = bare(raw);
      if (rest !== raw) {
        if (W.COLORS.has(stem(rest)) && W.COLORS.has(last)) more = [...out.slice(0, -1), rest];   // "פלפל אדום וירוק"
        if (more) j++;
        break;
      }
      if (W.HEADS.has(k) || W.ALWAYS.has(k) || W.byFirst.get(k)?.some((p) => p.length === 1) || known?.has(k)) break;
      if (/^[לבמ][\u05D0-\u05EA]{3,}/.test(raw)) { out.push(raw); continue; }   // "לבישול", "בשמן", "מחיטה"
      cuts.push(out.length); odd.push(raw); out.push(raw);
    }
    return { words: out, next: j, odd, cuts, more, open: link || (out.length === 1 && W.ALWAYS.has(first)) };
  }

  // מקטע אחד בין הפסקות: כמויות ומוצרים לפי הסדר, ואז משייכים כל כמות
  function chunk(text, known) {
    const ts = text.split(' ').filter((w) => w && !SOFT.test(w)), seq = [];
    for (let i = 0; i < ts.length;) {
      const q = phrase(ts, i, known) ? null : amount(ts, i);
      if (q?.percent) { const p = seq.findLast((x) => x.words); if (p) p.words.push(q.percent); else seq.push({ words: [q.percent], odd: [q.percent], cuts: [], from: i, to: q.next }); i = q.next; continue; }
      if (q) { seq.push({ q, and: bare(ts[i]) !== ts[i], from: i, to: q.next }); i = q.next; continue; }
      const half = ts[i + 1] && /^ו?(?:חצי|רבע)$/.test(ts[i]), p = product(ts, half ? i + 1 : i, known); if (half) { p.words.unshift(bare(ts[i])); p.cuts = p.cuts.map((c) => c + 1); }
      seq.push({ ...p, and: bare(ts[i]) !== ts[i], from: i, to: p.next });
      if (p.more) seq.push({ words: p.more, odd: [], cuts: [], from: p.next, to: p.next });
      i = p.next;
    }
    const goods = seq.filter((x) => x.words), wet = (p) => p.words.some((w) => W.LIQUID.has(stem(w)));
    // "עגבניות שני קילו, מלפפונים קילו": כשפותחים במוצר ומסיימים בכמות, הכמות באה אחרי המוצר
    const after = !!seq[0]?.words && !!seq.at(-1)?.q;
    goods.forEach((p) => { p.q = []; });
    const loose = [];
    for (let i = 0; i < seq.length; i++) {
      if (!seq[i].q || seq[i].words) continue;
      const run = []; while (seq[i] && !seq[i].words) run.push(seq[i++]); const a = seq[i - run.length - 1], b = seq[i]; i--;
      const fits = (p, q) => p && !(q.size && p.q.some((x) => x.size)) && !((q.count || q.pack) && p.q.some((x) => x.count || x.pack));
      run.forEach(({ q }, k) => {
        let to = null, guess = false;
        if (!b) to = fits(a, q) ? a : null; else if (!a) to = b;
        else if (q.place || run.at(-1).and) to = b;
        else if (b.and && fits(a, q)) to = a;   // "סלמון 400 גרם ופילה": ה-ו' סוגרת את המוצר הקודם
        else if (q.size?.unit === 'ml' && wet(a) !== wet(b)) to = wet(a) && fits(a, q) ? a : b;
        else if (q.size?.unit === 'g' && wet(a) !== wet(b)) to = wet(a) || !fits(a, q) ? b : a;
        else if (run.length > 1 && k === 0 && q.size && run[1].q.count) to = fits(a, q) ? a : b;
        else { to = after && fits(a, q) ? a : b; guess = !after && !a.q.length && (!q.holder || !q.place); }
        if (to === a && b && !fits(a, q)) to = b;
        if (guess && to === b) b.whose = a.words.join(' ');
        if (to) { to.q.push(q); to.from = Math.min(to.from, run[k].from); to.to = Math.max(to.to, run[k].to); } else loose.push(run[k]);
      });
    }
    const rows = goods.map((p) => {
      const count = p.q.find((x) => x.count)?.count ?? null, size = p.q.find((x) => x.size)?.size ?? null, pack = p.q.find((x) => x.pack)?.pack, why = [];
      if (p.odd.length) why.push({ kind: 'word', word: p.odd[0] });
      return { said: ts.slice(p.from, p.to).join(' ') || p.words.join(' '), item: { query: [pack, ...p.words].filter(Boolean).join(' '), count, size, group: null }, why, cuts: p.cuts, open: p.open, whose: p.whose ?? null, at: p.from };
    });
    for (const l of loose) rows.push({ said: ts.slice(l.from, l.to).join(' '), item: null, why: [{ kind: 'amount' }], cuts: [], open: true, at: l.from });
    return rows.sort((a, b) => a.at - b.at).map(({ at, ...r }) => r);
  }

  // אנגלית: הפסקה, פסיק, and ומספר מפרידים. אין כאן אוצר מילים, ולכן כל השורות נבדקות.
  const EN = { __proto__: null, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const english = (text) => clean(text).toLowerCase().replace(/\b([a-z]+)\b/g, (w) => EN[w] ?? w).split(/[,;!?]|\.(?!\d)|\band\b|\s(?=\d+(?:\.\d+)?\s)/).map(clean).filter(Boolean).flatMap((t) => parse(t.replace(/\b(?:kilos?|kilograms?)\b/g, 'kg').replace(/\bof\b/g, ' ')).map((item) => ({ said: t, item, why: [{ kind: 'lang' }], cuts: [], open: false })));

  function split(text, { lang = 'he-IL', known = null } = {}) { return lang.startsWith('he') ? normal(text).flatMap((c) => chunk(c, known)) : english(text); }

  // המשך של מה שנאמר לפני ההפסקה: "חצי קילו... עגבניות", "גבינה... צהובה", "חלב... שלוש אחוז"
  function joins(row, text) {
    if (!row || row.fixed) return false;
    if (row.open) return true;
    const ts = normal(text)[0]?.split(' ') ?? []; if (!ts.length || !row.item) return false;
    const k = stem(ts[0]); return !!amount(ts, 0)?.percent || W.LINKS.has(k) || ts[0] === 'של' || W.COLORS.has(k) || (W.MODS.has(k) && !W.HEADS.has(k) && !phrase(ts, 0)) || (row.item.query === 'גבינה' && W.AFTER[stem('גבינה')].has(k));
  }
  // מוסיף משפט שנשמע לשורות שכבר יש. seg מסמן מאיזה משפט הגיעה השורה, כדי שאפשר יהיה למחוק את האחרון.
  function extend(rows, { text, seg, unclear, cut }, opts) {
    const last = rows.at(-1), join = joins(last, text), base = join ? rows.slice(0, -1) : rows;
    const fresh = split(join ? `${last.said} ${text}` : text, opts).map((r) => ({ ...r, seg, joined: null, why: [...r.why, ...(unclear ? [{ kind: 'unclear' }] : []), ...(cut ? [{ kind: 'cut' }] : [])] }));
    if (join && fresh[0]) fresh[0].joined = last;
    return [...base, ...fresh];
  }
  function dropLast(rows) {
    const seg = rows.at(-1)?.seg, gone = rows.filter((r) => r.seg === seg);
    return { rows: rows.flatMap((r) => (r.seg !== seg ? [r] : r.joined ? [r.joined] : [])), gone };
  }
  // מה שהמשתמש קונה בדרך כלל מוכר תמיד, גם אם הוא לא באוצר המילים
  function vocabulary(names) {
    const map = new Map();
    for (const n of names) { const p = Sal.text.words(n).filter((w) => !/^\d/.test(w)).map(stem); if (p.length && p.length < 5) map.set(p[0], [...(map.get(p[0]) ?? []), p].sort((a, b) => b.length - a.length)); }
    return map;
  }
  const same = (a, b) => a.length === b.length && a.every((r, i) => JSON.stringify(r.item) === JSON.stringify(b[i].item));
  Sal.speech = { split, extend, dropLast, vocabulary, same };
})();
