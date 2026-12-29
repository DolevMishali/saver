// דיבור -> שורות. זיהוי הדיבור מחזיר טקסט רצוף, בדרך כלל בלי פסיקים:
// "חלב שתי חבילות פסטה חצי קילו עגבניות וביצים" -> ארבעה פריטים, כל אחד עם הכמות שלו.
// שורה: { said, item, why, open, out }. item הוא אותו מבנה של core/parser.js, או null כשנאמרה רק כמות.
// why ריק אומר שהפירוק ברור. אחרת השורה מסומנת, והמשתמש מתקן לפני שמשהו מחופש.
// out: נשמע, אבל לא נכנס לרשימה. talk = דיבור רגיל, maybe = אולי מוצר, not = אמרו שלא צריך, gone = ביקשו להוריד, again = כבר נאמר.
// רק מוצר מוכר, או כמות עם מוצר מוכר, הם שורה ברשימה. כל השאר מוצג בצד ונכנס רק בלחיצה.
(() => {
  const Sal = globalThis.Sal, { clean, stem } = Sal.text, { parse, unitOf, isContainer } = Sal.parser, W = Sal.words;
  const UNITS = { __proto__: null, 'אחד': 1, 'אחת': 1, 'שני': 2, 'שתי': 2, 'שניים': 2, 'שנים': 2, 'שתיים': 2, 'שתים': 2, 'זוג': 2, 'שלוש': 3, 'שלושה': 3, 'שלושת': 3, 'ארבע': 4, 'ארבעה': 4, 'חמש': 5, 'חמישה': 5, 'חמשה': 5, 'שש': 6, 'שישה': 6, 'ששה': 6, 'שבע': 7, 'שבעה': 7, 'שמונה': 8, 'תשע': 9, 'תשעה': 9, 'עשר': 10, 'עשרה': 10, 'תריסר': 12 };
  const TENS = { __proto__: null, 'עשרים': 20, 'שלושים': 30, 'ארבעים': 40, 'חמישים': 50, 'שישים': 60, 'שבעים': 70, 'שמונים': 80, 'תשעים': 90 };
  const PART = { __proto__: null, 'חצי': .5, 'רבע': .25 };
  const PLACE = /^(?:שני|שתי|שלושת|זוג)$/;   // "שתי חלות": הצורה הזו באה תמיד לפני המוצר
  /** @type {any[][]} */ const PACK = [[/^שישי(?:יה|ה|ות|יות|ית|יית)$/, 'שישיית'], [/^רביעי(?:יה|ה|ות|יות|ית|יית)$/, 'רביעיית'], [/^שמיני(?:יה|יות|יית)$/, 'שמיניית']];
  const PERCENT = /^(?:אחוז|אחוזים|%)$/, INDEX = /^\d+(?:\.\d+)?%$/;
  // היסוסים ומילות מעבר: מפרידים בין מוצרים, ולא נרשמים בשום מקום
  const FILLER = ['היי', 'הי', 'שלום', 'אהלן', 'אחר כך', 'אחרי זה', 'ואז', 'מה עוד', 'זה הכל', 'זה הכול', 'זהו', 'תודה(?: רבה)?', 'איזה כיף', 'בבקשה', 'יאללה', 'רגע', 'שנייה', 'אה+', 'א+מ+', 'הממ+', 'אוקיי?', 'פסיק', 'נקודה', 'שורה חדשה'];
  const FILL = new RegExp(`(^|\\s|\\|)(?:${FILLER.join('|')})(?=\\s|\\||$)`, 'g'), SOFT = /^(?:כמה|קצת|של|את|בערך|איזה|איזו)$/, ALSO = /^ו?(?:גם|עוד)$/;
  // מה שנאמר סביב מוצר קובע אם צריך אותו. האחרון בקטע מנצח, ולכן "יש אורחים אז צריך חלב" הוא בקשה.
  const CUES = [
    ['drop', /(?:^|\s)(?:תוריד|תורידי|להוריד|הורד|תמחק|תמחקי|למחוק|תבטל|תבטלי|לבטל|בטל|תוציא|תוציאי|להוציא)(?=\s|$)/g],
    ['not', /(?:^|\s)(?:לא שכחתי|(?:יודע|יודעת|יודעים|בטוח|בטוחה|תבדוק|תבדקי|לבדוק|תראה|תראי|תסתכל|תסתכלי) אם יש(?: (?:לי|לנו|לכם|עוד|גם|שם|בבית|מספיק))*|(?!שכחתי|ביקשתי|אמרתי|רציתי|חשבתי)[\u05D0-\u05EA]{2,}תי|לא (?:צריך|צריכה|צריכים|רוצה|רוצים|לקנות|להביא|לקחת|חסר|נגמר|חייב|חייבים|אוהב|אוהבת|אוהבים)|אל ת(?!שכח)\S+|יש(?: (?:לי|לנו|לך|לכם|כבר|עוד|שם|בבית|מספיק|מלא|הרבה))*|כבר (?:קנ\S+|יש|הבאת\S*|לקחת\S*)|קניתי|קנינו|קנית|קנתה|קנה|הבאתי|הבאת|הביא|הביאה|אכלתי|אכלנו|אכלת|אכל|אכלה|אוכלים|אוכלת|שותים|שותה|שתיתי|שתה|שתינו|בישלתי|הכנתי|מספיק|עזוב|עזבי|תעזוב|תעזבי|[שו]?נשאר(?:ה|ו)?(?: (?:לי|לנו|עוד|רק|קצת|מעט))*|אוהב|אוהבת|אוהבים|אהבתי|שונא|שונאת|חוץ מ)(?=\s|$)/g],
    ['need', /(?:^|\s)(?:ו?אם (?:יש|יהיה|תראה|תראי|תמצא|תמצאי)(?: (?:להם|שם|גם|עוד))*|[שוכ]?(?:שכחתי|שכחנו|ביקש|ביקשה|ביקשו|ביקשתי|אמרתי|רציתי|רושם|רושמת|רושמים|שים|שימי|תשים|תשימי|קודם כל|עוד דבר|ליתר ביטחון)|[שוכ]?(?:צריך|צריכה|צריכים|נצטרך|תצטרך|אצטרך|חייב|חייבת|חייבים|תביא|תביאי|תביאו|יביא|נביא|להביא|תקנה|תקני|תקנו|קני|נקנה|יקנה|לקנות|תוסיף|תוסיפי|תוסיפו|נוסיף|להוסיף|תרשום|תרשמי|תרשמו|רשום|רשמי|תכתוב|תכתבי|תיקח|תיקחי|תיקחו|ניקח|ייקח|לקחת|קח|קחי|קחו|חסר|חסרה|חסרים|חסרות|נגמר|נגמרה|נגמרו|אין|רוצה|רוצים|נרצה)|בא לי|לא לשכוח|אל תשכח|אל תשכחי|אל תשכחו|לא נשאר(?:ה|ו)?(?: (?:לי|לנו|עוד|כבר|בבית))*)(?=\s|$)/g],
    // פעולה או מנה שמדברים עליה: "בוא נעשה סלט", "להזמין פיצה", "להחליף נורה"
    ['need', /(?:^|\s)ו?אז(?: (?:גם|עוד|אולי))*(?=$)/g],
    ['act', /(?:^|\s)(?:נעשה|אעשה|לעשות|עושה|עושים|עשיתי|נכין|אכין|להכין|מכין|מכינה|מכינים|לבשל|מבשל|מבשלת|לאפות|להזמין|הזמנו|נזמין|להחליף|לשטוף|לנקות|לאכול|לשתות|למכור|מכרו)(?=\s|$)/g],
    ['for', /(?:^|\s)(?:בשביל|עבור|לכבוד|ה?מבצע(?:ים)? על|קוראים (?:לי|לו|לה)|לפני|אחרי|במקום|כמו|או)(?=$)/g],
    ['fix', /(?:^|\s)(?:לא בעצם|בעצם|סליחה|לא|טעות|תעשה|תעשי|יותר נכון|התכוונתי|עדיף|אולי|נגיד)(?=$)/g]
  ];
  const ASK = /^[שוכ]?(?:אני|אנחנו|לי|לנו|אז|גם|עוד|אולי|יש|כן|טוב|שיהיה|צריך|צריכה|צריכים|רוצה|רוצים|חייב|חייבת|חייבים|לקנות|להביא|לקחת|להוסיף|תוסיף|תוסיפי|תוסיפו|תרשום|תרשמי|רשום|רשמי|תביא|תביאי|תקנה|תקני|קח|קחי|תיקח|תיקחי|שים|תשים|חסר|חסרה|חסרים|חסרות|נגמר|נגמרה|נגמרו|אין)$/;
  const DAILY = new Set(['אוכל', 'לב', 'כיף', 'שום', 'דני', 'גיל', 'ראש', 'נס', 'עמק', 'סקי', 'קליק']);   // בתוך משפט זו כמעט אף פעם לא בקשה
  const NOUN = /(?:ים|ות|תיים|איש|שקל|פעם|יום|שנה|שעה|דקה|שבוע|חודש|קומה|מטר)$/;   // אחרי מספר: "עשר דקות", "שני ילדים"
  // מוצר שמילת הייעוד שאחריו היא חלק מהשם: "תבלין לסלט". אחרי מוצר אחר ("סוכר לעוגה") היא רק הסבר.
  const AIDS = new Set(['רוטב', 'תבלין', 'תבלינים', 'תערובת', 'אבקה', 'שמנת', 'קרוטונים', 'שקיות', 'נייר', 'תבנית', 'תבניות', 'מסיר', 'חומר', 'קרם', 'ציפוי', 'בצק', 'מזון', 'אוכל', 'חול', 'בשר', 'גבינה', 'מסננת', 'לחמניות', 'פיתות'].map(stem));
  function cue(text) {
    let best = null, at = -1, from = 0;
    for (const [kind, re] of CUES) for (const m of text.matchAll(re)) { const end = m.index + m[0].length; if (end > at || (end === at && m.index < from)) { at = end; from = m.index; best = kind; } }
    return best ?? (/(?:^|\s)ו?(?:עוד|גם)$/.test(text) ? 'need' : null);
  }

  function normal(text) {
    let s = clean(String(text ?? '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]|\p{Extended_Pictographic}/gu, '')).replace(/½/g, ' חצי ').replace(/¼/g, ' רבע ').replace(/(\d),(\d)/g, '$1.$2').replace(/([\u05D0-\u05EA])[-–־]([\u05D0-\u05EA])/g, '$1 $2').replace(/(\d)\s*%/g, '$1% ')
      .replace(/(\d)(?=(?:ק"ג|קג|גרם|גר|ליטר|מ"ל|מל)(?:\s|$))/g, '$1 ').replace(/[,;،!?:\n]|\.(?!\d)/g, ' | ').replace(/[()[\]*•]/g, ' ').replace(/\s+/g, ' ');
    for (let was; was !== s;) { was = s; s = s.replace(FILL, '$1|'); }
    return s.split('|').map((x) => x.trim()).filter(Boolean);
  }
  // מוצר מוכר: כמו שהוא כתוב באוצר המילים, או ברבים. הגיזום לבדו מתיר יותר מדי ("חלום" ו"חלומי")
  const written = (w) => W.written.has(W.plain(w)) || (/[\u05D0-\u05EA]{2,}י$/.test(w) && W.written.has(W.plain(`${w}ם`))) || /[\u05D0-\u05EA]{2,}(?:ים|ות)$/.test(w) && !W.TALK.has(w);
  const head = (w, known) => { const k = stem(w); return !!known?.get(k)?.some((p) => p.length === 1) || ((W.HEADS.has(k) || W.ALWAYS.has(k) || !!W.AFTER[k] || !!W.byFirst.get(k)?.some((p) => p.length === 1)) && written(w) && (!W.TALK.has(w) || W.DOUBLE.has(w))); };
  const mod = (w) => W.MODS.has(stem(w)) && written(w) && !W.TALK.has(w);
  const own = (w) => head(w) || mod(w) || W.byFirst.has(stem(w)) || W.TALK.has(w);   // מילה מוכרת כמו שהיא, גם אם היא מתחילה ב-ו'
  const bare = (w) => (/^ו[\u05D0-\u05EA\d]/.test(w) && w.length > 2 && !own(w) ? w.slice(1) : w);
  const the = (w, known) => { const m = !head(w, known) && w.match(/^ו?(?:ש|מ|כש)?ה([\u05D0-\u05EA"']{2,})$/); return m && head(m[1], known) ? m[1] : null; };   // "החלב", "שהלחם"
  // דיבור רגיל, גם עם אותיות שימוש: "ואני", "שהוא", "במקרר"
  function talk(w) {
    if (W.FOR.has(w)) return false;
    if (W.TALK.has(w)) return true;
    if (own(bare(w)) && !W.TALK.has(bare(w))) return false;
    if (W.VERBS.test(w)) return true;
    for (let n = 1; n <= 3 && w.length - n >= 2; n++) { if (!/^[ושהכלבמ]+$/.test(w.slice(0, n))) break; if (W.TALK.has(w.slice(n)) && (w.length - n > 2 || /^[וש]+$/.test(w.slice(0, n)))) return true; }
    return false;
  }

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
    if (isContainer(w) && !phrase(ts, j) && (n || (ts[j + 1] && w !== 'שקיות' && /ה$/.test(w) && head(ts[j + 1])) || /ת$|^(?:בקבוק|קרטון|שקית|פחית|גביע|מיכל|כיכר|צרור|ראש|מארז|צנצנת)$/.test(w))) return { count: n && n.value >= 1 ? Math.round(n.value) : 1, size: null, next: j + 1, place: !n && /ת$|י$/.test(w), holder: true };
    if (n && !n.part && Number.isInteger(n.value) && n.value > 0) return { count: n.value, size: null, next: j, place: n.place };
    return null;
  }
  function phrase(ts, i, known = null) {   // צירוף קבוע שמתחיל ב-i: כמה מילים, או 0
    const first = stem(bare(ts[i] ?? ''));
    for (const map of [known, W.byFirst]) for (const p of map?.get(first) ?? []) if (p.every((x, k) => !k || x === stem(ts[i + k] ?? ''))) return p.length;
    return 0;
  }
  // מוצר שמתחיל ב-i: { words, next, more (צבע נוסף של אותו מוצר), open, def }. נעצר בכל מילה שלא ידוע שהיא שייכת אליו.
  function product(ts, i, known) {
    const size = phrase(ts, i, known), def = size ? null : the(ts[i], known), out = [def ?? bare(ts[i]), ...ts.slice(i + 1, i + Math.max(1, size))], first = stem(out[0]);
    let j = i + out.length, more = null, open = false;
    for (; j < ts.length; j++) {
      const raw = ts[j], k = stem(raw), last = stem(out.at(-1)), q = amount(ts, j);
      if (q?.percent) { out.push(q.percent); j = q.next - 1; continue; }
      if (q) break;
      if (W.LINKS.has(k) && !W.TALK.has(raw)) {   // "בלי סוכר", "עם צנובר", "מידה 4"
        const n = amount(ts, j + 1), w = ts[j + 1];
        if (n?.count && !n.holder) { out.push(raw, String(n.count)); j = n.next - 1; continue; }
        if (!w) { out.push(raw); open = true; continue; }
        if (talk(w)) break;
        out.push(raw, w); j++; continue;
      }
      const base = /^[במל]/.test(out.at(-1)) ? stem(out.at(-1).slice(1)) : last, bound = out.length === 1 && W.ALWAYS.has(last);   // "בשמן זית"
      if (bound && bare(raw) === raw && !talk(raw)) { const p = phrase(ts, j, known); out.push(...ts.slice(j, j + Math.max(1, p))); j += Math.max(1, p) - 1; continue; }
      const after = !W.TALK.has(raw) && (W.AFTER[last]?.has(k) || W.AFTER[base]?.has(k) || (out.length > 1 && out.slice(1).every((w) => INDEX.test(w) || W.MODS.has(stem(w))) && W.AFTER[first]?.has(k)));
      if (after && !(phrase(ts, j, known) > 1 && !W.AFTER[last]?.has(k))) { out.push(raw); continue; }
      if (phrase(ts, j, known) > 1) break;
      if (mod(raw)) { out.push(raw); continue; }
      const rest = bare(raw);
      if (rest !== raw) {
        if (W.COLORS.has(stem(rest)) && W.COLORS.has(last)) more = [...out.slice(0, -1), rest];   // "פלפל אדום וירוק"
        if (more) j++;
        break;
      }
      if ((W.FOR.has(raw) && !head(raw.slice(1), known)) || (/^[במ]/.test(raw) && raw.length > 3 && !head(raw, known) && head(raw.slice(1), known)) || (/^ל/.test(raw) && AIDS.has(first) && head(raw.slice(1), known))) { out.push(raw); continue; }   // "לבישול", "בשמן", "לסלט"
      break;
    }
    // "ארבעה לחמים, אחד לבן ואחד מלא": פירוט של מה שכבר נספר, ולא עוד מוצרים
    let extra = null; if (/^(?:אחד|אחת)$/.test(ts[j] ?? '')) { const k = ts.findIndex((w, n) => n > j + 1 && n < j + 4 && /^ו(?:אחד|אחת)$/.test(w)); if (k > 0 && ts[k + 1] && [1, 2, 3].some((n) => { const q = i >= n && amount(ts, i - n); return q && q.next === i && q.count > 1; })) { extra = ts.slice(j, k + 2); j = k + 2; } }
    if (!extra && /^ל/.test(ts[j] ?? '') && !W.TALK.has(ts[j]) && head(ts[j].slice(1), known) && !head(ts[j], known)) { extra = [ts[j]]; j++; }
    return { ...(extra && { extra }), words: out, next: j, more, def: !!def, open: open || (out.length === 1 && W.ALWAYS.has(first)) };
  }

  // למי שייכת כל כמות. seq: כמויות ומוצרים לפי הסדר. מחזיר את הכמויות שנשארו בלי מוצר.
  function share(seq) {
    const goods = seq.filter((x) => x.words), wet = (p) => p.words.some((w) => W.LIQUID.has(stem(w))), loose = [];
    // "עגבניות שני קילו, מלפפונים קילו": כשפותחים במוצר ומסיימים בכמות, הכמות באה אחרי המוצר
    const after = !!seq[0]?.words && !!seq.at(-1)?.q && !seq.at(-1).words;
    goods.forEach((p) => { p.q = []; });
    for (let i = 0; i < seq.length; i++) {
      if (seq[i].words) continue;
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
    return loose;
  }

  // מקטע אחד בין הפסקות. tail: מה שנאמר ממש לפניו ומשפיע עליו ("לא צריך... ביצים")
  function chunk(text, known, tail) {
    const all = text.split(' ').filter(Boolean), ts = all.filter((w, i) => !SOFT.test(w) || (w === 'קצת' && !all[i + 1])), seq = [], add = (x) => seq.push(x);
    const say = (from, to) => { const p = seq.at(-1); if (p?.talk) { p.to = to; p.talk = ts.slice(p.from, to).join(' '); } else add({ talk: ts.slice(from, to).join(' '), from, to }); };
    for (let i = 0; i < ts.length;) {
      const w = ts[i], and = bare(w) !== w;
      if (ALSO.test(w)) { if (seq.at(-1)?.talk) say(i, i + 1); else add({ sep: true, from: i, to: i + 1 }); i++; continue; }
      const long = phrase(ts, i, known) > 1, q = long ? null : amount(ts, i), half = !long && ts[i + 1] && /^ו?(?:חצי|רבע)$/.test(w) && head(ts[i + 1], known);
      if (q?.percent) { const p = seq.at(-1); if (p?.words) p.words.push(q.percent); else say(i, q.next); i = q.next; continue; }
      if (q) {   // "עשר דקות", "שני ילדים": מספר של משהו אחר
        if (q.count && !q.holder && ts[q.next] && NOUN.test(ts[q.next]) && talk(ts[q.next]) && !ASK.test(ts[q.next]) && !head(ts[q.next], known)) { say(i, q.next + 1); i = q.next + 1; continue; }
        add({ q, and, from: i, to: q.next }); i = q.next; continue;
      }
      if (mod(w) && (!head(w, known) || /^פרוס/.test(w)) && seq.at(-1)?.q && seq.at(-2)?.words) {   // "גבינה צהובה מאתיים גרם פרוסה דק": תיאור אחרי הכמות
        const p = seq.at(-2); while (ts[i] && mod(ts[i])) p.words.push(ts[i++]); seq.at(-1).to = i; continue;
      }
      if (long || half || head(bare(w), known) || the(w, known)) {
        const p = product(ts, half ? i + 1 : i, known); if (half) p.words.unshift(bare(w));
        add({ ...p, and, from: i, to: p.next }); if (p.more) add({ words: p.more, and: true, from: p.next, to: p.next });
        i = p.next; continue;
      }
      if (W.FOR.has(w) && head(w.slice(1), known)) { const n = product(ts.with(i, w.slice(1)), i, known).next; say(i, n); i = n; continue; }   // "כל מה שצריך למרק עוף"
      if (talk(w) || W.FOR.has(w)) { say(i, i + 1); i++; continue; }
      const p = seq.at(-1); if (p?.odd) { p.to = i + 1; p.odd.push(w); } else add({ odd: [bare(w)], and, from: i, to: i + 1 });
      i++;
    }
    // בלי מילות דיבור זו רשימה. עם מילים שהן רק בקשה ("אני צריך") עדיין רשימה.
    const chatty = seq.some((x) => x.talk && !x.talk.split(' ').every((w) => ASK.test(w)));
    let mood = tail ?? 'plain';
    // "קפה נגמר, סוכר יש, חלב צריך": אחרי כל מוצר נאמר אם צריך אותו
    const told = seq.length > 2 && seq.length % 2 === 0 && seq.every((x, i) => (i % 2 ? x.talk && cue(x.talk) : x.words));
    seq.forEach((x, i) => {
      if (x.talk) { x.cue = cue(x.talk); mood = x.cue ?? 'talk'; if (seq[i + 1]) seq[i + 1].prev = x.talk; return; }
      if (x.sep) return;
      const next = seq[i + 1]?.talk ?? '', post = !seq[i + 2] || mood === 'plain' || mood === 'talk';   // "אין שוקולית, יש סוכר": מילת הבקשה שייכת למה שאחריה
      x.mood = post && /^(?:כבר )?(?:נגמר|נגמרה|נגמרו|חסר|חסרה|חסרים|חסרות|אין|לא נשאר\S*)(?=\s|$)/.test(next) ? 'need' : post && /^(?:(?:כבר |עוד )?יש(?=\s|$)|(?:אני |אנחנו )?לא (?:צריך|צריכים|צריכה|רוצה|רוצים|חייב\S*)(?=\s|$))/.test(next) ? 'not' : mood;
      if (told) x.mood = cue(next);
      const after = seq.slice(i + 1).find((y) => !y.q);
      if (!x.q && ['not', 'drop', 'fix', 'act', 'for'].includes(mood) && !(after?.and)) mood = 'plain';
    });

    const rows = [], put = (x, r) => rows.push({ why: [], open: false, whose: null, said: ts.slice(x.from, x.to).join(' '), at: x.from, ...r });
    // מילה לא מוכרת: אחרי כמות, או לבד, היא אולי מוצר. צמודה למוצר ברשימה היא אולי חלק מהשם. בתוך משפט היא דיבור.
    for (let i = 0; i < seq.length; i++) {
      const x = seq[i], p = seq[i - 1]; if (!x.odd) continue;
      if (p?.q || (p?.talk && p.cue === 'need')) { x.words = x.odd; x.maybe = true; } else if (!chatty && p?.words && !p.maybe && !x.and && x.odd.length < 3) { p.extra = x.odd; x.used = true; } else if (!chatty && x.odd.length < 4) { x.words = x.odd; x.maybe = true; } else { x.talk = x.odd.join(' '); x.odd = null; }
    }
    for (let i = 0; i < seq.length;) {
      const part = []; while (i < seq.length && !seq[i].talk && !seq[i].sep) { if (!seq[i].used) part.push(seq[i]); i++; }
      const loose = share(part);
      for (const p of part) if (p.words) {
        const count = p.q.find((x) => x.count)?.count ?? null, size = p.q.find((x) => x.size)?.size ?? null, pack = p.q.find((x) => x.pack)?.pack, item = { query: [pack, ...p.words].filter(Boolean).join(' '), count, size, group: null };
        const listed = seq[seq.indexOf(p) - 1], after = listed?.words && !listed.maybe && !['not', 'drop', 'act', 'for'].includes(listed.mood), one = !p.q.length && p.words.length === 1;
        // "אני אוכל עכשיו", "הלב שלי": מילה שהיא גם מוצר. ומוצר אחד בתוך משפט ארוך, בלי כמות ובלי בקשה: שואלים, לא מוסיפים.
        const daily = one && (p.words[0] === 'אוכל' || (chatty && !after && p.mood !== 'need' && DAILY.has(p.words[0])));
        const weak = chatty && !after && p.mood !== 'need' && ((one && (p.def || W.DOUBLE.has(p.words[0]))) || (!p.q.length && p.mood === 'talk' && !seq[seq.indexOf(p) + 1]?.words && (p.prev ?? '').split(' ').filter((w) => !ASK.test(w)).length > 1));
        const aside = !p.q.length && (p.mood === 'act' || p.mood === 'for' || (p.mood === 'fix' && chatty && /(?:^|\s)לא$/.test(p.prev ?? '')));
        if (p.mood === 'drop') put(p, { drop: true, item });
        else if (p.mood === 'not' && /לא (?:צריך|צריכים|צריכה|רוצה|רוצים)$/.test(p.prev ?? '')) put(p, { drop: true, item });
        else if (p.mood === 'not') put(p, { out: 'not', item });
        else if (daily && !p.def && p.mood !== 'need') put(p, { out: 'talk', item: null });
        else if (p.maybe || daily || weak || aside) put(p, { out: 'maybe', item, ...(aside && p.mood === 'fix' && { instead: true }) });
        else put(p, { item, open: !!p.open, whose: p.whose ?? null, swap: p.mood === 'fix' && p.q.length > 0, ...(p.extra && { extra: p.extra.join(' '), why: [{ kind: 'extra', word: p.extra.join(' ') }] }) });
      }
      for (const l of loose) {
        const p = l.mood === 'need' && rows.findLast((r) => r.item && !r.drop);   // "חלב שקדים יש רק אחד, אז תקנה עוד שניים"
        if (p && !p.item.count && !p.item.size) { p.item = { ...p.item, count: l.q.count ?? null, size: l.q.size ?? null }; delete p.out; } else if (l.mood === 'fix') put(l, { fix: l.q }); else if (chatty || (l.mood !== 'plain' && l.mood !== 'need')) put(l, { out: 'talk', item: null }); else put(l, { item: null, q: l.q, why: [{ kind: 'amount' }], open: true });
      }
      while (i < seq.length && (seq[i].talk || seq[i].sep)) { const x = seq[i++]; if (x.talk && !(x.cue !== 'not' && x.cue !== 'drop' && x.talk.split(' ').every((w) => ASK.test(w)) && x.cue !== 'fix')) put(x, { out: 'talk', item: null, cue: x.cue ?? null }); }
    }
    rows.sort((a, b) => a.at - b.at); const end = seq.at(-1);
    return { rows: rows.map(({ at, ...r }) => r), tail: !end?.talk ? null : end.cue === 'fix' || end.cue === 'need' || (seq.length === 1 && (end.cue === 'drop' || /לא (?:צריך|צריכים|צריכה|רוצה|רוצים)$/.test(end.talk))) ? end.cue : null };
  }

  // אנגלית: הפסקה, פסיק, and ומספר מפרידים. אין כאן אוצר מילים, ולכן כל השורות נבדקות.
  const EN = { __proto__: null, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const english = (text) => clean(text).toLowerCase().replace(/\b([a-z]+)\b/g, (w) => EN[w] ?? w).split(/[,;!?]|\.(?!\d)|\band\b|\s(?=\d+(?:\.\d+)?\s)/).map(clean).filter(Boolean).flatMap((t) => parse(t.replace(/\b(?:kilos?|kilograms?)\b/g, 'kg').replace(/\bof\b/g, ' ')).map((item) => ({ said: t, item, why: [{ kind: 'lang' }], open: false, whose: null })));

  function read(text, { lang = 'he-IL', known = null, tail = null } = {}) {
    if (!lang.startsWith('he')) return { rows: english(text), tail: null };
    const rows = []; for (const c of normal(text)) { const x = chunk(c, known, tail); rows.push(...x.rows); tail = x.tail; }
    return { rows, tail };
  }
  const split = (text, opts) => extend([], /** @type {any} */ ({ text }), opts).map(({ seg, joined, tail, ...r }) => r);

  // המשך של מה שנאמר לפני ההפסקה: "חצי קילו... עגבניות", "גבינה... צהובה", "חלב... שלוש אחוז"
  function joins(row, text, direct, opts) {
    if (!row || row.fixed || row.out) return false;
    if (row.open) { const r = read(text, opts).rows[0]; return !!r && r.out !== 'talk'; }
    const ts = normal(text)[0]?.split(' ') ?? []; if (!direct || !ts.length || !row.item) return false;
    const k = stem(ts[0]); return !!amount(ts, 0)?.percent || (W.LINKS.has(k) && !talk(ts[0])) || ts[0] === 'של' || (W.COLORS.has(k) && mod(ts[0])) || (mod(ts[0]) && !head(ts[0]) && !phrase(ts, 0)) || (row.item.query === 'גבינה' && W.AFTER[stem('גבינה')].has(k));
  }
  // מוסיף משפט שנשמע לשורות שכבר יש. seg מסמן מאיזה משפט הגיעה השורה, כדי שאפשר יהיה למחוק את האחרון.
  function extend(rows, { text, seg, unclear, cut }, opts = {}) {
    // "בצל... שניים... תפוחי אדמה חמישה": למוצר הבא יש כמות משלו, או שדיברו באמצע. הכמות שנשארה לבד שייכת למוצר הקודם.
    const lone = rows.findLastIndex((r) => !r.out), alone = rows[lone], owner = rows.findLastIndex((r, i) => i < lone && !r.out);
    if (alone?.q && !alone.item && rows[owner]?.item && !rows[owner].item.count && !rows[owner].item.size) {
      const next = read(text, opts).rows.find((r) => r.item && !r.out);
      if (next && (next.item.count || next.item.size || lone < rows.length - 1)) rows = rows.flatMap((r, i) => (i === owner ? [{ ...r, item: { ...r.item, count: alone.q.count ?? null, size: alone.q.size ?? null } }] : i === lone ? [] : [r]));
    }
    const at = rows.findLastIndex((r) => !r.out), last = rows[at], join = joins(last, text, at === rows.length - 1, opts), list = join ? rows.filter((r) => r !== last) : [...rows];
    const got = read(join ? `${last.said} ${text}` : text, { ...opts, tail: join ? null : rows.at(-1)?.tail }), key = (r) => Sal.text.key(r.item?.query ?? '');
    let joined = join ? last : null; if (join && !last.item && got.rows[0]?.item && !got.rows[0].out) { const p = list.findLast((r) => !r.out); if (p?.item && !p.item.count && !p.item.size) got.rows[0].whose ??= p.item.query; } const change = (i, r) => { list[i] = { ...list[i], ...r, seg, joined: list[i].seg === seg ? list[i].joined : list[i] }; };
    for (const r of got.rows) {
      const { fix, drop, swap, instead, ...row } = r, twin = row.item && !row.out ? list.findLastIndex((x) => !x.out && x.item && key(x) === key(row)) : -1;
      if (fix) { const i = list.findLastIndex((x) => !x.out && x.item); if (i >= 0) {
        const was = list[i].item, heavy = !fix.size && fix.count && was.size && !was.count;   // "קילו... לא, שתיים" זה שני קילו
        change(i, { item: { ...was, count: heavy ? null : fix.count ?? (fix.size ? was.count : null), size: heavy ? { ...was.size, value: (was.size.value % 1000 ? 1000 : was.size.value) * fix.count } : fix.size ?? was.size }, whose: null });
      } continue; }
      if (drop) { const i = list.findLastIndex((x) => !x.out && x.item && Sal.text.words(row.item.query).map(stem).every((w) => Sal.text.words(x.item.query).map(stem).includes(w))); if (i >= 0) change(i, { out: 'gone' }); else list.push({ ...row, out: 'not', seg, joined: null }); continue; }
      if (instead) {   // "קולה... לא, קולה זירו"
        const i = list.findLastIndex((x) => !x.out && x.item), first = (x) => stem(x.item.query.split(' ')[0]);
        if (i >= 0 && twin < 0 && first(list[i]) === first(row)) { change(i, { item: { ...list[i].item, query: row.item.query } }); continue; }
      }
      if (twin >= 0 && swap) { change(twin, { item: row.item }); continue; }
      if (row.out === 'not' && row.item) { const i = list.findLastIndex((x) => !x.out && x.item && !x.fixed && key(x) === key(row)); if (i >= 0) { change(i, { why: [...list[i].why.filter((w) => w.kind !== 'not'), { kind: 'not' }] }); continue; } }
      if (twin >= 0 && !row.item.count && !row.item.size) { list.push({ ...row, out: 'again', seg, joined: null }); continue; }   // חזרה על אותו מוצר היא לא עוד אחד
      const p = list.at(-1); if (row.out === 'talk' && p?.out === 'talk' && p.seg === seg && !p.item) { list[list.length - 1] = { ...p, said: `${p.said} ${row.said}` }; continue; }
      list.push({ ...row, seg, joined, why: [...row.why, ...(unclear && !row.out ? [{ kind: 'unclear' }] : []), ...(cut && !row.out ? [{ kind: 'cut' }] : [])] }); joined = null;
    }
    // "חלב... לא צריך": לא ברור על מה זה נאמר, אז המוצר נשאר ומסומן
    const about = got.tail === 'not' && !join && last && at === rows.length - 1;
    if (about) { const i = list.indexOf(last); if (i >= 0) list[i] = { ...last, why: [...last.why, { kind: 'not' }], joined: last, seg }; }
    if (got.tail && !about && list.length) list[list.length - 1] = { ...list.at(-1), tail: got.tail };
    return list;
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
  const kept = (rows) => rows.filter((r) => !r.out);   // מה שנכנס לרשימה
  const same = (x, y) => { const a = kept(x), b = kept(y); return a.length === b.length && a.every((r, i) => JSON.stringify(r.item) === JSON.stringify(b[i].item)); };
  Sal.speech = { split, extend, dropLast, vocabulary, same, kept };
})();
