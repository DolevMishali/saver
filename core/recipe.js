// מתכון (קישור או טקסט) -> מרכיבים שאפשר לחפש בסופר.
(() => {
  const Sal = globalThis.Sal, { clean, key } = Sal.text;
  // ---- מהשורה במתכון אל שם שאפשר לחפש ----
  // כמות היא רצף של מילים מהסוגים האלה, בכל סדר שבו כותבים אותה: "כוס-כוס ורבע", "שתיים-שלוש כפות", "כוס עד כוס וחצי", "2½ כוסות", "כ-200 גרם".
  // מה שנשאר אחריהן הוא שם המוצר. כשאין כמות בהתחלה מחפשים אותה בסוף: "קמח תופח 2 כוס", "סוכר חום - 3/4 כוס".
  const WORDS = { חצי: .5, רבע: .25, שליש: 1 / 3, 'שלושת רבעי': .75, 'שני שלישים': 2 / 3, 'שני שליש': 2 / 3, אחד: 1, אחת: 1, שניים: 2, שתיים: 2, שני: 2, שתי: 2, שלוש: 3, שלושה: 3, שלושת: 3, ארבע: 4, ארבעה: 4, חמש: 5, חמישה: 5, שש: 6, שישה: 6, שבע: 7, שבעה: 7, שמונה: 8, תשע: 9, תשעה: 9, עשר: 10, עשרה: 10, תריסר: 12, זוג: 2, '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
  const VAGUE = /^(?:כמה|מעט|קצת|טיפ-טיפה)$/, AND = /^ו-?(?=חצי$|רבע$|שליש$|שלושת_רבעי$|שני_שלישים?$|\d+\/\d+$|[½¼¾⅓⅔]$)/;
  // כלי מדידה: כמה כאלה צריך לא אומר כמה לקנות. אריזה: כן, "2 קופסאות" הן שתיים.
  const MEASURE = /^(?:כוס|כוסות|ספל|ספלים|כף|כפות|כפית|כפיות|קורט|קמצוץ|טיפה|טיפות|טיפת|שן|שיני|שיניים|חופן|חופנים|חופני|ענף|ענפי|ענפים|גבעול|גבעולי|גבעולים|פרוסה|פרוסת|פרוסות|חתיכה|חתיכת|חתיכות|קובייה|קוביה|קוביית|קוביית|קוביות|ראש|ראשי|מנה|מנות|מנת|כדור|כדורי|כדורים)$/;
  const PACK = /^(?:יחידה|יחידת|יחידות|יח'?|צרור|צרורות|צרורי|סלסלה|סלסלת|סלסלות|סלסילה|סלסילת|סלסילות|חבילה|חבילת|חבילות|מיכל|מיכלי|מיכלים|שקית|שקיות|שקיק|שקיקי|שקיקים|קופסה|קופסא|קופסת|קופסאות|קופסות|פחית|פחיות|גביע|גביעי|גביעים|בקבוק|בקבוקי|בקבוקים|צנצנת|צנצנות|אריזה|אריזת|אריזות|קרטון|קרטוני|מארז|מארזי)$/;
  const CAN = /^(?:קופס|פחי|צנצנ|שימורי)/;
  const HEAP = /^(?:גדושה|גדושות|גדוש|שטוחה|שטוחות|שטוח|מלאה|מלאות|מחוקה|מחוקות|קטנה|קטנות|קטן|גדולה|גדולות|גדול|נדיבה|נדיבות|של|נייר)$/;
  const SIZE = /^(?:ק"ג|קג|קילו|קילוגרם|גרם|גר'?|ג'|ליטר|ליטרים|מ"ל|מל)$/, ABOUT = /^(?:כ|כ-|בערך|כמעט|לפחות|לערך|סביב)$/, TO = /^(?:-|עד|או|פחות|ועוד|פלוס)$/;   // "כדור או שניים"
  // מהמילה הזו והלאה זו הוראת הכנה או הסבר, לא שם של מוצר. הראשונות לפי תחילת המילה, והאחרות רק כמילה שלמה ("או" כן, "אורז" לא).
  const PREP = /^ו?(?:קצו[ץצ]|חתו[ךכ]|קלו[ףפ]|פרו[סש]|מגור[דר]|כתו[שת]|מעו[ךכ]|מופשר|מופרד|שטו[ףפ]|מסונ[ןנ]|מנופ|סחו[טת]|טרו[ףפ]|מומס|מרוסק|מגולענ|מגולעי|חצו[יצ]|רותח|פושר|אופציונלי|מנוק|נקי|מקול[פף]|מפור[קר]|מושר|מוקפצ|מחומ|מקורר|מדולל|מפוזר|מגולגל|לפי|לטיגון|לקישוט|להגשה|לשימון|לציפוי|למריחה|להברשה|לזילוף|לקימוח|בטמפ|בנדיבות|נוספ|לבחירת|רצוי|מומלץ|עדיף|שאוהב|במיוחד|בלבד|ברוטב$|ברצועות|לרצועות|לפלחים|לקוביות|לפרוסות|מיובא|מתובל|חלקה-חלקה)|^(?:או|עם|כדי|בערך|לבחירה|לא|רק|כולל|כמו|עד|פחות|יותר|וגם|אבל|לפני|אחרי|מאוד|במקום|מתוך|מקופסה|מקופסת|וטחון|וטחונה|וטחונים|וטחונות|בגודל|בכל|לכל_הטעמים|רשות|חובה)$/;
  const DROP = /^(?:בינוני|בינונית|בינוניים|בינוניות|גדול|גדולה|גדולים|גדולות|קטן|קטנה|קטנים|קטנות|רך|רכה|רכים|רכות|קר|קרה|קרים|קרות|חם|חמה|חמים|יפה|יפים|יפות|איכותי|איכותית|איכותיים|איכותיות|משובח|משובחת|משובחים|מעולה|מצוין|טוב|טובה|צעיר|צעירה|צעירים|צעירות|בשל|בשלה|בשלים|בשלות|עסיסי|עסיסיים|עסיסיות|רגיל|רגילה|רגילים|רגילות|פשוט|פשוטה|פשוטים|סטנדרטי|סטנדרטית|כלשהו|כלשהי|אהוב|אהובה|אהובים|מועדף|מועדפת|מוכן|מוכנה|מוכנים|קלוי|קלויה|קלויים|קלויות|גודל|מידה|שלם_או_טחון)$/;
  const FRESH = /^(?:טרי|טרייה|טריה|טריים|טריות)$/, DRY = /^(?:שמרים|פסטה|רביולי|ניוקי|טורטליני|אטריות|קוקוס|לזניה)/;   // בהם "טרי" הוא מוצר אחר
  const KEEP_WITHOUT = /^(?:מלח|סוכר|תוספת|גלוטן|לקטוז|שומן|עור|עצמות|עצם|גרעינים|ביצים|חומרים|קפאין)$/;
  const ONLY = /^(?:כהה|כהים|בהיר|בהירה|יבש|יבשה|טחון|טחונה|חלק|חלקה|קפוא|קפואה|ומעלה|יחידות|חמאתי)$/;   // שורה שיש בה רק תיאור של השורה שמעליה
  const HEADING = /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|ה?חומרים|מרכיבי|מה|מומלצים|אופן|הוראות|שלבי|תיבול|תבלינים|ציפוי|מילוי|הגשה|קישוט)$/;
  const FOR = /^ל(?:ה)?(?:בצק|ציפוי|קרם|רוטב|מילוי|קישוט|הגשה|עוגה|עוגיות|עוגת|מרינדה|תחתית|סלט|טיגון|שכבה|שכבת|זיגוג|קצפת|סירופ|בלילה|בלילת|תערובת|קציצות|פאי|מנה|תיבול|פירורים|קראמבל|גנאש|ליווי|תוספת|מרק|בשר|עוף|דג|ירקות|פסטה|חלות|לחם|המנה|\d)/;
  /** @type {any[][]} */ const ALIAS = [[/^(?:חלמון|חלמונים|חלמוני|חלבון|חלבונים|חלבוני)(?=\s|$)/, 'ביצים', true], [/^מיץ(?:\s.*)?\sלימו[ןנ]/, 'לימון', true], [/^מיץ(?:\s.*)?\sליים/, 'ליים', true], [/^(?:גרידת|גרידה|קליפת|קליפה)(?:\s.*)?\sלימו[ןנ]/, 'לימון', true], [/^ביצה(?=\s|$)/, 'ביצים'],
    [/^(?:עלי|עלים)\s+(?=פטרוזיליה|כוסברה|נענע|בזיליקום|סלרי|שמיר|תרד|חסה|רוקט|טימין)/, ''], [/^תפוחי אדמה/, 'תפוח אדמה'], [/^תפוחי עץ/, 'תפוח עץ'], [/^חצילים(?=\s|$)/, 'חציל'], [/^א\.\s?(?=מרק|אפי|סוכר)/, 'אבקת ']];
  // רבים שהחנויות כותבות ביחיד, עם התואר שאחריהם: "2 פלפלים אדומים" הם "פלפל אדום"
  const ONE = Object.fromEntries(['בצל', 'מלפפון', 'פלפל', 'לימון', 'קישוא', 'גזר', 'אגס', 'תפוז'].map((w) => [w.replace('ן', 'נ') + 'ים', w])), final = (w) => w.replace(/[מנצפכ]$/, (c) => ({ מ: 'ם', נ: 'ן', צ: 'ץ', פ: 'ף', כ: 'ך' }[c]));
  const HOME = new Set(['מלח', 'פלפל', 'פלפל שחור', 'פלפל לבן', 'סוכר', 'סוכר לבן', 'שמן', 'שמן קנולה', 'שמן זית', 'שמן צמחי', 'פפריקה', 'פפריקה מתוקה', 'כמון', 'כורכום', 'קינמון'].map(key));
  const isHome = (q) => HOME.has(key(q.replace(/(?:^|\s)(?:דק|גס|טחון|טחונה|גרוס)(?=\s|$)/g, ' ')));
  const known = (t) => Sal.matcher.basic(t) || Sal.request.fresh(t) || isHome(t);

  const num = (w) => WORDS[w.replace('_', ' ')] ?? (/^\d+(?:[.,]\d+)?$/.test(w) ? parseFloat(w.replace(',', '.')) : /^\d+\/[1-9]\d*$/.test(w) ? w.split('/').reduce((a, b) => a / b) : /^\d+[½¼¾⅓⅔]$/.test(w) ? parseInt(w) + WORDS[w.at(-1)] : null);
  function kind(w) {
    if (num(w) != null || AND.test(w)) return 'num';
    return VAGUE.test(w) ? 'vague' : SIZE.test(w) ? 'size' : MEASURE.test(w) ? 'measure' : PACK.test(w) ? 'pack' : ABOUT.test(w) ? 'about' : TO.test(w) ? 'to' : HEAP.test(w) ? 'heap' : w === 'וחצי' ? 'num' : null;
  }
  // ניקוי שלא תלוי במה שהמוצר הוא: תווים הפוכים, רווחים חסרים, ומקפים שמחברים שתי כמויות
  function tidy(text) {
    return clean(text).replace(/[`´]/g, "'").replace(/[־–—]/g, '-').replace(/\*+/g, ' ').replace(/^[^\p{L}\p{N}½¼¾⅓⅔]+|[.;\s]+$/gu, '').replace(/([\u05D0-\u05EA']{2,})\s*\/\s*(?=[\u05D0-\u05EA])/g, '$1 / ')
      .replace(/([½¼¾⅓⅔])(\d+)/g, '$2$1').replace(/(\d)\s+([½¼¾⅓⅔])/g, '$1$2').replace(/(\d)(?=[\u05D0-\u05EA])/g, '$1 ')
      .replace(/(?:שלושת|שלושה)\s+רבעי/g, 'שלושת_רבעי').replace(/שני\s+שליש(ים)?/g, 'שני_שלישים')
      .replace(/(^|\s)כ-(?=[\d½¼¾⅓⅔])/g, '$1כ ').replace(/(^|\s)מ-?\s*(?=\d)/g, '$1').replace(/(\d)\s*-\s*(?=\d)/g, '$1 - ').replace(/\s+/g, ' ').trim()
      .split(' ').flatMap((w) => { const p = w.split('-'); return p.length > 1 && p.every((x) => x && kind(x)) ? p.flatMap((x, i) => (i ? ['-', x] : [x])) : [w]; }).join(' ');
  }
  // קורא כמות מ-list, מההתחלה. מחזיר כמה מילים היא תפסה ומה היא אומרת. כמות בלי שם אחריה נשארת שלמה, ומי שקרא לה מחליט.
  function amount(list) {
    let i = 0, best = null, now = null, size = null, unit = null, saw = null;
    const shut = () => { if (now != null) best = Math.max(best ?? 0, now); now = null; };
    for (; i < list.length; i++) {
      const w = list[i], k = kind(w), next = list[i + 1] && kind(list[i + 1]);
      if (!k || (k === 'heap' && !saw) || (k === 'about' && next !== 'num' && next !== 'measure') || (k === 'to' && (!saw || (next !== 'num' && next !== 'measure')))) break;
      if (k === 'num') { const v = num(w.replace(AND, '')) ?? .5; now = AND.test(w) && now == null ? (saw === 'num' ? v : 1 + v) : (now ?? 0) + v; }
      else if (k === 'to') shut();
      else if (k === 'size') { if (next === 'num' && AND.test(list[i + 1])) { now = (now ?? 1) + num(list[i + 1].replace(AND, '')); i++; } shut(); unit ??= w; }
      else if (k === 'measure' || k === 'pack') size ??= k === 'pack' ? w : 'measure';
      if (k !== 'about') saw = k === 'to' ? saw : k;
    }
    shut(); return { used: i, count: best, unit, tool: size };
  }

  // שורה אחת, או חלק ממנה -> { query, count, size } או null
  function one(text) {
    const notes = [...String(text).matchAll(/\(([^)]*)\)?/g)].map((m) => tidy(m[1])), s = tidy(String(text).replace(/\([^)]*\)?/g, ' ')).replace(/^לפי הטעם\s+|^0\s+לפי הטעם\s+/, '').replace(/^(?:עלים|העלים)\s+(?:מ-?\s*)?(?=חצי|רבע|\d|צרור|גבעול)/, '');
    if (!s || /[:?]$/.test(s)) return null;
    let list = s.split(' ').filter(Boolean), a = amount(list), rest = list.slice(a.used);
    if (!rest.length) {   // "ראש כרוב" כן, "כוס" לבדה לא. "שום 3 שיניים" מגיע לכאן רק אם השם עצמו הוא מילת כמות
      return null;
    }
    if (!a.used) {   // הכמות בסוף, ואולי אחריה גודל של ביצים
      const letter = /^(?:S|M|L|XL)$/i.test(rest.at(-1)) ? rest.pop() : null;
      for (let i = 1; i < rest.length; i++) {
        const from = rest[i] === '-' ? i + 1 : i, b = amount(rest.slice(from));
        if (b.used && from + b.used === rest.length && (b.count != null || b.tool || b.unit)) { a = b; rest = rest.slice(0, i); break; }
      }
      if (letter) rest.push(letter);
    } else if (!a.unit) {   // "חבילה פסטה 500 גרם"
      for (let i = 1; i < rest.length - 1; i++) { const b = amount(rest.slice(i)); if (b.count && i + b.used === rest.length && (b.unit || (b.tool && b.tool !== 'measure'))) { if (b.unit) { if (a.count > 1) b.count *= a.count; a = b; } rest = rest.slice(0, i); break; } }
    }
    if ((HEADING.test(rest[0]) && !(rest.length > 1 && /^(?:תיבול|תבלינים|ציפוי|מילוי|הגשה|קישוט)$/.test(rest[0]))) || (!a.used && FOR.test(rest[0]))) return null;
    if (!a.used && rest.every((w) => DROP.test(w) || FRESH.test(w) || PREP.test(w) || ONLY.test(w))) return null;
    const canned = CAN.test(a.tool ?? '') || (/שימורי/.test(text) && !(a.count && !a.unit && !a.tool)) || (/^עגבני/.test(rest[0]) && a.unit != null), keep = [];
    for (let i = 0; i < rest.length; i++) {
      const w = rest[i], next = rest[i + 1];
      if (w === '-' || w === '/' || w === '+' || w === '|') { if (keep.length) break; continue; }
      if (/^(?:ללא|בלי)$/.test(w) || (w === 'לא' && /^מלוח/.test(next ?? ''))) { if (keep.length && w === 'לא') { keep.push('ללא', 'מלח'); i++; continue; } if (keep.length && KEEP_WITHOUT.test(next ?? '')) { keep.push('ללא', next); i++; continue; } break; }
      if (canned && keep.length === 1 && /^עגבני/.test(keep[0]) && /^(?:מרוסקות|קצוצות|קלופות|חתוכות)$/.test(w)) { keep.push(w); continue; }
      if (keep.length && PREP.test(w)) break;
      if (!keep.length && PREP.test(w)) { if (a.used && !/^(?:או|לא|עם)$/.test(w)) continue; return null; }
      if (/^(?:לארג'|לארג)$/.test(w)) { keep.push('L'); continue; } if (/^(?:מדיום)$/.test(w)) { keep.push('M'); continue; }
      if (w.split('-').every((x) => DROP.test(x)) || (FRESH.test(w) && !DRY.test(keep.join(' ')))) continue;
      keep.push(w);
    }
    let query = keep.join(' ').replace(/^[-\s]+|[-,\s]+$/g, '').replace(/^של\s+/, ''), count = a.count, whole = false;
    const plural = keep[0] && ONE[keep[0]]; if (plural) query = [plural, ...query.split(' ').slice(1).map((w) => (/ים$/.test(w) && w.length > 4 && !/^צ'?ילי/.test(w) ? final(w.slice(0, -2)) : w))].join(' ');
    for (const [re, to, all] of ALIAS) if (re.test(query)) { query = all ? to : query.replace(re, to); if (all) whole = true; }
    if (query.length < 2 || !/[\u05D0-\u05EAa-z]/i.test(query) || /^ה?מים(\s|$)/.test(query) || /^(?:תבנית|נייר אפייה|ניתן|אפשר|מומלץ|הערה|טיפ|אם|לפי)(?:\s|$)/.test(query)) return null;
    let size = a.unit && a.count ? { value: a.count, unit: a.unit } : null;
    if (!size && a.tool && a.tool !== 'measure' && !(a.count > 1)) {   // "מיכל (250 מ"ל) שמנת": הסוגריים הם גודל האריזה. "כוס (100 גרם)" היא לא
      for (const n of notes) { const b = amount(n.split(' ')); if (b.unit && b.count) { size = { value: b.count, unit: b.unit }; break; } }
    }
    if (size || whole || a.tool === 'measure') count = null;
    return { query, count: count == null ? null : Math.ceil(count - 1e-6), size, raw: clean(text), home: isHome(query) };
  }
  // "שמן זית, חצי כפית מלח" הם שני מרכיבים. "בצל, קצוץ דק" הוא אחד. "מלח ופלפל", "מלח + פלפל" ו"כוסברה ומעט שאטה" הם שניים.
  function pair(part) {
    const plus = part.split(/\s+\+\s+/); if (plus.length > 1) return plus;
    const bit = part.match(/^(.*[\u05D0-\u05EA]{2,}.*?)\s+ו((?:מעט|קצת|קורט|קמצוץ)\s.+)$/); if (bit) return [bit[1], bit[2]];
    const salt = part.match(/^((?:.*\s)?מלח(?:\s+(?:גס|דק|ים))?)\s+ו?-?(פלפל.*)$/); if (salt) return [salt[1], salt[2]];
    const both = part.match(/^(\S+(?:\s\S+)?)\s+ו-?([\u05D0-\u05EA]{2,}(?:\s\S+)?)$/); return both && known(both[1]) && known(both[2]) ? [both[1], both[2]] : [part];
  }
  function split(line) {
    const out = [], flat = clean(line).replace(/^\s*(?:\*\*)?(?:ל[\u05D0-\u05EA]+|מצרכים|מרכיבים)(?:\s[\u05D0-\u05EA]+){0,2}\s*:(?:\*\*)?\s*(?=\S)/, '').replace(/^אם (?:רוצים|אוהבים)\s*[-–,:]?\s*/, '');
    // פסיק שבתוך סוגריים לא מפריד
    const parts = []; let d = 0, cur = ''; for (let i = 0; i < flat.length; i++) { const c = flat[i]; if (c === '(') d++; if (c === ')') d = Math.max(0, d - 1); if (!d && c === ',' && !/\d/.test(flat[i + 1] ?? '')) { parts.push(cur); cur = ''; } else cur += c; } parts.push(cur);
    for (const p of parts.map(clean).filter(Boolean)) {
      const words = tidy(p).split(' '), a = amount(words), name = words.slice(a.used).filter((w) => !DROP.test(w) && !FRESH.test(w));
      if (!out.length || (a.used && name.length && !PREP.test(name[0])) || known(name[0] ?? '') || known(name.slice(0, 2).join(' '))) out.push(...pair(p.split(/:\s/)[0]));
    }
    return out;
  }
  const amountOf = ({ count, size }) => (size ? `${+size.value.toFixed(3)} ${size.unit}` : count > 1 ? count : null);
  function ingredients(lines) {
    const out = [];
    for (const line of (lines ?? []).slice(0, 300)) {
      if (out.length >= 100) break;
      let before = null;
      for (const part of split(String(line).slice(0, 500))) {
        const it = one(part); if (!it) continue;
        if (it.query === 'פלפל' && before && /^מלח/.test(before)) it.query = 'פלפל שחור', it.home = true;   // לצד מלח הכוונה לתבלין ולא לירק
        before = it.query;
        const twin = out.find((o) => key(o.query) === key(it.query)); if (!twin) { out.push(it); continue; }
        twin.raw += ' + ' + it.raw;   // אותו מצרך בשני חלקים של המתכון: הכמויות מצטברות כשהן באותה מידה
        if (twin.size && it.size?.unit === twin.size.unit) twin.size.value += it.size.value; else if (!twin.size && it.size) { twin.size = it.size; twin.count = null; } else if (twin.count && it.count) twin.count += it.count;
      }
    }
    return out.map(({ query, count, size, raw, home }) => ({ query, line: [amountOf({ count, size }), query].filter(Boolean).join(' '), raw, home }));
  }

  function fromHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const plain = (s) => clean(new DOMParser().parseFromString(String(s), 'text/html').body.textContent);
    const texts = (list) => [...list].map((e) => clean(e.textContent)).filter((t) => t && t.length < 160);
    const recipe = (v) => {
      if (!v || typeof v !== 'object') return null;
      if (Array.isArray(v)) { for (const x of v) { const r = recipe(x); if (r) return r; } return null; }
      if ([v['@type']].flat().includes('Recipe') && v.recipeIngredient) return v;
      return recipe(v['@graph']) ?? recipe(v.mainEntity) ?? recipe(v.itemListElement);
    };
    const title = clean(/** @type {HTMLMetaElement} */ (doc.querySelector('meta[property="og:title"]'))?.content || doc.querySelector('h1')?.textContent || doc.title);
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      let v; try { v = JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; }
      const r = recipe(v); if (r) return { name: plain(r.name || title), lines: [r.recipeIngredient].flat().flatMap((x) => String(x).split(/<br\s*\/?>/i)).map(plain) };
    }
    for (const q of ['[itemprop="recipeIngredient"],[itemprop="ingredients"]', '.wprm-recipe-ingredient', '[class*="ingredient" i] li']) { const t = texts(doc.querySelectorAll(q)); if (t.length > 1) return { name: title, lines: t }; }
    const head = [...doc.querySelectorAll('h1,h2,h3,h4,h5,strong,b,p')].find((e) => /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|חומרים)(?:\s|:|$)/.test(clean(e.textContent)) && e.textContent.length < 60);
    if (head) {
      const after = [...doc.querySelectorAll('ul,ol')].filter((u) => head.compareDocumentPosition(u) & 4), stop = [...doc.querySelectorAll('h1,h2,h3,h4,h5,strong,b,p')].find((e) => (head.compareDocumentPosition(e) & 4) && /^(?:אופן|הוראות|הכנה|דרך|שלבי)/.test(clean(e.textContent)));
      const t = texts(after.filter((u) => !stop || (u.compareDocumentPosition(stop) & 4)).slice(0, 6).flatMap((u) => [...u.querySelectorAll('li')])); if (t.length > 1) return { name: title, lines: t };
    }
    return null;
  }
  const link = (text) => { const m = String(text ?? '').match(/https?:\/\/[^\s<>"']+/)?.[0]?.replace(/[).,;:!?]+$/, ''); if (!m) return null; try { const u = new URL(m); u.username = ''; u.password = ''; return u.href; } catch { return null; } };
  Sal.recipe = { ingredients, fromHtml, link };
})();
