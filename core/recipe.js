// מתכון (קישור או טקסט) -> מרכיבים שאפשר לחפש בסופר.
(() => {
  const Sal = globalThis.Sal, { clean, key } = Sal.text;
  const NUM = String.raw`(?:\d+(?:[.,/]\d+)?(?:\s*[-–]\s*\d+(?:[.,/]\d+)?)?|[½¼¾⅓⅔]|\d+\s*[½¼¾⅓⅔]|חצי|רבע|שליש|שלושת רבעי|אחד|אחת|שני|שתי|שלוש|שלושה|ארבע|ארבעה|חמש|חמישה|שש|שישה|כמה|מעט|קצת)`;
  const START = new RegExp(`^(?:כ-?\\s*)?${NUM}(?=\\s|$)`), MORE = /^(?:וחצי|ורבע|ושליש|ושלושת רבעי|ו-?\d+\/\d+)(?=\s|$)/;
  const MEASURE = /^(?:כוס|כוסות|כף|כפות|כפית|כפיות|קורט|קמצוץ|צרור|צרורות|שן|שיני|שיניים|סלסלת|סלסלה|סלסלות|חופן|חופנים|ענף|ענפי|ענפים|גבעול|גבעולי|גבעולים|פרוסה|פרוסת|פרוסות|יחידה|יחידות|יח'|חבילה|חבילת|חבילות|מיכל|מיכלי|שקית|שקיות|שקיק|קופסה|קופסת|קופסאות|פחית|פחיות|גביע|גביעי|גביעים|בקבוק|ראש|ראשי|מנה|מנות)(?=\s|$)/;
  const HEAP = /^(?:גדושה|גדושות|גדוש|שטוחה|שטוחות|מלאה|מלאות|קטנה|קטנות|גדולה|גדולות|של)(?=\s|$)/;
  const SIZE = /^(ק"ג|קג|קילו|קילוגרם|גרם|גר'?|ג'|ליטר|מ"ל|מל)(?=\s|$)/;
  // מהמילה הזו והלאה זו הוראת הכנה, לא שם של מוצר
  const PREP = /^(?:קצו[ץצ]|חתו[ךכ]|קלו[ףפ]|פרו[סש]|מגור[דר]|כתו[שת]|מעו[ךכ]|מופשר|שטו[ףפ]|מסונ[ןנ]|סחו[טת]|טרו[ףפ]|מומס|מרוסק|מנופ|מגולענ|חצו[יצ]|רותח|פושר|לפי|לטיגון|לקישוט|להגשה|לשימון|למריחה|להברשה|בטמפרטור|אופציונלי|לא|או|עם|בלי|ללא|כדי|בערך|נוספ|לבחירה|לבחירתכם)/;
  const DROP = /^(?:בינוני|בינונית|בינוניים|בינוניות|גדול|גדולה|גדולים|גדולות|קטן|קטנה|קטנים|קטנות|טרי|טרייה|טריה|טריים|טריות|רך|רכה|רכים|קר|קרה|קרים|קרות|חם|חמים|דק|דקה|דקים|דקות|גס|יפה|יפים|איכותי|איכותית|איכותיים)$/;
  const ALIAS = [[/^(?:חלמון|חלמונים|חלמוני|חלבון|חלבונים|חלבוני)(?=\s|$)/, 'ביצים', true], [/^מיץ\s.*לימון/, 'לימון', true], [/^(?:גרידת|קליפת)\s.*לימון/, 'לימון', true], [/^ביצה$/, 'ביצים'],
    [/^עלי\s+(?=פטרוזיליה|כוסברה|נענע|בזיליקום|סלרי|שמיר|תרד)/, ''], [/^תפוחי אדמה/, 'תפוח אדמה'], [/^(בצל|מלפפון|פלפל|לימון|קישוא|גזר)ים(?=\s|$)/, '$1'], [/^חצילים(?=\s|$)/, 'חציל']];
  const HOME = new Set(['מלח', 'מלח דק', 'מלח גס', 'פלפל', 'פלפל שחור', 'פלפל שחור טחון', 'סוכר', 'סוכר לבן', 'שמן', 'שמן קנולה', 'שמן זית', 'פפריקה', 'כמון', 'כורכום', 'קינמון'].map(key));
  const val = (n) => ({ חצי: .5, רבע: .25, שליש: .33, אחד: 1, אחת: 1, שני: 2, שתי: 2, שלוש: 3, שלושה: 3, ארבע: 4, ארבעה: 4, חמש: 5, חמישה: 5, שש: 6, שישה: 6, '½': .5, '¼': .25, '¾': .75, '⅓': .33, '⅔': .67 }[n]
    ?? (/^\d+\/\d+$/.test(n) ? n.split('/').reduce((a, b) => a / b) : parseFloat(n.split(/[-–]/).pop().replace(',', '.'))));

  function one(text) {
    let s = clean(text).replace(/\([^)]*\)?/g, ' ').replace(/^[-*•·▢☐\s]+|[.;\s]+$/g, '').replace(/(\d)(?=(?:גרם|גר|ק"ג|מ"ל|ליטר)(?:\s|$))/g, '$1 ').replace(/\s+/g, ' ').trim();
    if (!s || /:$/.test(s)) return null;
    let count = null, size = null, m, measured = false;
    if ((m = s.match(START))) {
      const n = val(m[0].replace(/^כ-?\s*/, '').trim()); s = s.slice(m[0].length).trim();
      if (Number.isFinite(n)) count = n;
      if ((m = s.match(MORE))) { s = s.slice(m[0].length).trim(); count = (count ?? 1) + .5; }
    }
    if ((m = s.match(SIZE))) { if (count) size = `${count} ${m[1]}`; measured = true; s = s.slice(m[0].length).trim(); }
    else if ((m = s.match(MEASURE))) {
      measured = true; s = s.slice(m[0].length).trim();
      if ((m = s.match(MORE))) s = s.slice(m[0].length).trim();
      while ((m = s.match(HEAP))) s = s.slice(m[0].length).trim();
    }
    const keep = [];
    for (const w of s.split(/\s+[-–]\s*|[-–]\s+/)[0].split(' ').filter(Boolean)) { if (keep.length && PREP.test(w)) break; if (!DROP.test(w)) keep.push(w); }
    let query = keep.join(' ').replace(/^[-–\s]+/, '');
    for (const [re, to, whole] of ALIAS) if (re.test(query)) { query = whole ? to : query.replace(re, to); if (whole) count = null; }
    if (query.length < 2 || !/[\u05D0-\u05EAa-z]/i.test(query) || /^מים(\s|$)/.test(query) || /^(?:תבנית|נייר אפייה|ניתן|אפשר|מומלץ|הערה|טיפ)/.test(query)) return null;
    count = measured || count == null ? null : Math.ceil(count);
    return { query, line: [size ?? (count > 1 ? count : null), query].filter(Boolean).join(' '), raw: clean(text), home: HOME.has(key(query)) };
  }
  // "שמן זית, חצי כפית מלח" הם שני מרכיבים. "בצל, קצוץ דק" הוא אחד.
  function split(line) {
    const out = [];
    for (const part of clean(line).replace(/\([^)]*\)/g, ' ').split(/,(?!\d)/).map(clean)) if (!out.length || START.test(part) || MEASURE.test(part)) out.push(part);
    return out;
  }
  function ingredients(lines) {
    const out = [];
    for (const line of (lines ?? []).slice(0, 300)) { if (out.length >= 100) break; for (const part of split(String(line).slice(0, 500))) {
      const it = one(part); if (!it) continue;
      const twin = out.find((o) => key(o.query) === key(it.query));
      if (twin) twin.raw += ' + ' + it.raw; else out.push(it);
    } }
    return out;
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
    const title = clean(doc.querySelector('meta[property="og:title"]')?.content || doc.querySelector('h1')?.textContent || doc.title);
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
