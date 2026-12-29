// בחירת המוצר הכי מתאים מתוך תוצאות החיפוש, וחישוב הכמות.
(() => {
  const Sal = globalThis.Sal;
  const { words, stem, same, key } = Sal.text;
  // גרסאות מיוחדות: יורדות בדירוג אם לא ביקשו אותן במפורש.
  const SPECIAL = ['חריף', 'אורגני', 'אורגנית', 'בייבי', 'נטול', 'ללא', 'דל', 'מועשר', 'סויה', 'שקדים', 'טבעוני', 'לח', 'תחליב', 'סבון', 'חומץ', 'מיובש', 'קפוא', 'קפואים', 'בטעם', 'ממרח', 'רוטב', 'אבקת', 'מיני', 'צילי', 'שוקו', 'לתינוק', 'לכלב', 'לחתול', 'עיזים', 'כבשים'].map(stem);
  const FILLER = new Set(['פרוסות', 'פרוסה', 'פרוס', 'מארז', 'חבילת', 'ארוז', 'ארוזה', 'ארוזות', 'ארוזים', 'טרי', 'טריה', 'טרייה', 'טריות', 'רמי', 'לוי', 'רמילוי', 'מהדרין', 'בד"צ', 'קרטון', 'שומן'].map(stem));
  // שם של ירק או פרי לבדו: הכוונה לטרי, לא לתבלין או לשימורים.
  const PRODUCE = new Set(['מלפפון', 'עגבנייה', 'פלפל', 'בצל', 'גזר', 'לימון', 'תפוח אדמה', 'תפוח', 'תפוח עץ', 'בננה', 'תות', 'אגס', 'אפרסק', 'מנגו', 'ענבים', 'אבטיח', 'חסה', 'כרוב', 'חציל', 'קישוא', 'בטטה', 'שום', 'תפוז', 'אבוקדו', 'פטרוזיליה', 'כוסברה', 'שמיר', 'נענע', 'פטריות', 'סלרי', 'ברוקולי', 'כרובית', 'דלעת', 'סלק', 'פלפל אדום', 'פלפל ירוק', 'פלפל צהוב'].map(key));

  // Guard the candidate list itself. Low-confidence candidates are still selectable in review.
  const freshRequest = query => PRODUCE.has(key(query));
  const processed = /(?:^|\s)(?:בטעם|מעדן|יוגורט|משקה|מיץ|שייק|מחית|רסק|רוטב|ממרח|אבקת?|תבלין|שימורי[ם]?|כבוש\S*|חמוצ\S*|מיובש\S*|קפוא\S*|קפואה|ציפס|חטיף|עוג\S*|גליד\S*|סוכריות|שוקולד|סבון|שמפו)(?=\s|$)/;
  const freshWords = new Set('טרי טריה טרייה טריות טריים אורגני אורגנית אורגניות אורגניים מארז חבילה אשכול ארוז ארוזה ארוזות מובחרת מובחרות צהובה צהובות ירוקה ירוקות בשלה בשלות קטנה קטנות גדולה גדולות פרימיום ישראל ישראלי ישראלית ישראליות מקומית מקומיות מיני רמי לוי שופרסל מהדרין במשקל לפי משקל לקג קג קילו גרם יח יחידה יחידות כ'.split(' '));
  function freshMatch(query,p) {
    if (!freshRequest(query)) return true;
    const q = key(query), raw = words(p.name).map(w=>w.replace(/["']/g,''));
    if (processed.test(raw.join(' '))) return false;
    const names = raw.filter(w=>!freshWords.has(w) && !/^\d+(?:[.]\d+)?(?:גרם|קג)?$/.test(w)).map(stem);
    const name = names.join(' ');
    if (name === q) return true;
    if (q === key('בננה') || !name.startsWith(q+' ')) return false;
    if (q === key('תפוח') && names[1] === stem('אדמה')) return false;
    return p.produce === true || p.method === 'BY_WEIGHT' || ['עגבניות שרי','תפוח עץ','בצל יבש','פלפל מתוק'].map(key).includes(name);
  }

  // ---- מצרכי יסוד ----
  // כשכותבים רק "מלח" מתכוונים למלח שולחן, לא למלח לימון. plain: המילים שמותר לראות ליד השם והמוצר עדיין הפשוט. כל מילה אחרת אומרת שזה מוצר אחר.
  // seek: איך לחפש שוב כשהמוצר הפשוט לא הופיע בתוצאות.
  const set = (t) => new Set(t.toLowerCase().split(' ').filter(Boolean).map(stem));
  const NEUTRAL = set('מעולה איכותי איכותית מובחר מובחרת מובחרים קלאסי קלאסית פרימיום premium בשקית שקית בצנצנת צנצנת בקבוק בבקבוק קרטון בקרטון לחיץ בואקום ואקום עשירייה עשיריות עשיריית שישייה מארז אריזה חבילה כשר כשלפ לפסח ללס בדץ מהדרין חדש מבצע מחיר בפיקוח גרם גר ג קג קילו מל ליטר ל יח יחידות יחידה');
  const BASICS = Object.entries({
    מלח: ['שולחן דק ים בישול מיודד מועשר ביוד', 'מלח שולחן'], סוכר: ['לבן דק', 'סוכר לבן'], 'סוכר לבן': ['דק', 'סוכר'],
    קמח: ['חיטה לבן בהיר מנופה לכל מטרה רב תכליתי', 'קמח לבן'], 'קמח לבן': ['חיטה בהיר מנופה לכל מטרה רב תכליתי', 'קמח חיטה לבן'],
    חמאה: ['ללא מלח מתוקה 82% טבעית תנובה טרה', 'חמאה ללא מלח'], 'חמאה ללא מלח': ['מתוקה 82% טבעית', 'חמאה'],
    חלב: ['טרי 3% הומוגני מפוסטר', 'חלב 3%'], שמן: ['קנולה מזוכך צמחי לבישול לטיגון', 'שמן קנולה'], 'שמן קנולה': ['מזוכך צמחי לבישול לטיגון', 'שמן קנולה מזוכך'], 'שמן זית': ['כתית זך', 'שמן זית כתית'],
    ביצים: ['גדול גדולות טריות L M XL', 'ביצים L'], 'שמנת מתוקה': ['להקצפה 38% 32% עמידה', 'שמנת להקצפה'], יוגורט: ['טבעי לבן 3% 1.5% ביו', 'יוגורט לבן'],
    'אבקת אפייה': ['', null], 'סוכר וניל': ['', null], 'סודה לשתייה': ['', null], קורנפלור: ['עמילן תירס', null], 'אבקת סוכר': ['', null],
    שמרים: ['יבשים אינסטנט', 'שמרים יבשים'], 'שמרים יבשים': ['אינסטנט סטיק', null], קקאו: ['אבקת 100%', 'אבקת קקאו'], 'אבקת קקאו': ['100%', 'קקאו'], דבש: ['טהור טבעי מפרחי פרחי בר הדרים', 'דבש טהור'],
    'פלפל שחור': ['טחון גרוס', 'פלפל שחור טחון'], פפריקה: ['מתוקה טחונה אדומה', 'פפריקה מתוקה'], 'פפריקה מתוקה': ['טחונה אדומה', null], אורז: ['לבן ארוך פרסי קלאסי', 'אורז פרסי'], 'רסק עגבניות': ['טבעי מרוכז 22% 28%', null], 'פירורי לחם': ['זהובים', null], 'שוקולד מריר': ['60% 70% 72%', null], חומץ: ['סינתטי לבן 5%', 'חומץ לבן']
  }).map(([name, [plain, seek]]) => ({ name, q: key(name), plain: set(plain), seek }));
  const BASIC = new Map(BASICS.map((b) => [b.q, b])), basic = (query) => BASIC.get(key(query)) ?? null;
  // מילים שאומרות שזה מוצר אחר, אלא אם ביקשו אותן. מילה שלא מוכרת (למשל שם חברה שהרשת לא מסרה) היא רק ספק.
  const OTHER = set('לימון למדיח מדיח מטחנה הימלאיה וניל חום חומה דמררה גולדן אבקת אבקה טבליות סוכריות סוכרלוז ממתיק תופח מלא מלאה כוסמין כוסמת שיפון תירס פיצה פוקצה פסטה לפסטה דורום עוגיות לעוגיות שקדים חלה לחם שמרים חומוס אורז תפוחי קוקוס סויה שיבולת שועל אגוז אגוזים בוטנים שומשום זית חמניות אבוקדו זרעי ענבים מלוח מלוחה רכה למריחה ממרח מרגרינה בטעם רוטב מרק חטיף עמיד עמידה דל נטול ללא מופחת מועשר מעושנת חריפה חריף בשמן מרוקאית הונגרית גס שום סלרי עשבי תיבול טריים אטריות פתיתים בסמטי יסמין לסושי סושי בלסמי בן יין תפוחים חלב שוקו בתוספת קליפות תפוז למילוי פרווה צמחית לבישול');
  // מילים שלא משנות מה המוצר: אריזה, משקל ושם החברה. אחוזים כן משנים.
  const dull = (w, brand) => NEUTRAL.has(w) || FILLER.has(w) || /^[\d.*x+]+(?:גר?|גרמ|קג|מל|ל|יח)?$/.test(w) || brand.some((b) => same(b, w)) || /^[מ]?[\d.]+$/.test(w);
  // המוצר הפשוט של מצרך יסוד: true. מוצר אחר שרק מתחיל באותה מילה: false. יש בשם מילה לא מוכרת: 'maybe'. null כשהבקשה היא לא מצרך יסוד.
  function plainOf(query, p) {
    const b = basic(query); if (!b) return null; const q = b.q.split(' '), brand = [...words(p.brand).map(stem), ...['רמי', 'לוי', 'רמילוי', 'שופרסל', 'קרפור', 'אסנשיאל'].map(stem)];
    const all = words(cleanPercent(p.name)).map(stem); if (!q.every((t) => all.some((w) => same(t, w)))) return false;
    const more = all.filter((w) => !q.some((t) => same(t, w)) && !b.plain.has(w) && !dull(w, brand));
    return !more.length ? true : more.some((w) => OTHER.has(w)) ? false : 'maybe';
  }

  const isProduce = (item, p) => p.produce || PRODUCE.has(key(item.query));
  const MEAT = /עוף|בשר|בקר|הודו|סלמון|דג|פילה|שניצל|כבש|טחון|סטייק|פרגית/;
  // כמה קונים בדרך כלל מדבר שנמכר במשקל, כשלא כתבו כמות (בק"ג)
  const usual = (item, p) => isProduce(item, p) ? 1 : !/מעושן|פסטרמה|נקניק/.test(p.name) && MEAT.test(p.name) ? (/עוף|פרגית/.test(p.name) ? 1 : .5) : .2;

  function packSize(desc) {
    const s = String(desc ?? '').replace(/[״“”]/g, '"');
    const multi = s.match(/(\d+)\s*(?:x|×|\*|יחידות(?:\s+של)?)\s*(\d+(?:\.\d+)?)\s*(ק"ג|קג|קילו|גרם|גר|ליטרים|ליטר|ל'|מ"ל|מל|ml|kg|g|l)(?![a-zא-ת])/i)
      ?? s.match(/(\d+(?:\.\d+)?)\s*(ק"ג|קג|קילו|גרם|גר|ליטרים|ליטר|ל'|מ"ל|מל|ml|kg|g|l)\s*(?:x|×|\*)\s*(\d+)/i);
    if (multi) { const [n, v, u] = multi.length === 4 && /יחידות|x|×|\*/.test(multi[0].slice(String(multi[1]).length, String(multi[1]).length + 8)) ? [multi[1], multi[2], multi[3]] : [multi[3], multi[1], multi[2]];
      const big = /^(ק"ג|קג|קילו|ליטר|ליטרים|ל'|kg|l)$/i.test(u);
      return { value: +n * +v * (big ? 1000 : 1), unit: /^(ליטר|ליטרים|ל'|מ"ל|מל|ml|l)$/i.test(u) ? 'ml' : 'g' }; }
    const m = s.match(/(\d+(?:\.\d+)?)\s*(ק"ג|קג|קילו|גרם|גר|ליטרים|ליטר|ל'|מ"ל|מל|ml|kg|g|l)(?![a-zא-ת])/i);
    if (!m) return null;
    const big = /^(ק"ג|קג|קילו|ליטר|ליטרים|ל'|kg|l)$/i.test(m[2]);
    return { value: +m[1] * (big ? 1000 : 1), unit: /^(ליטר|ליטרים|ל'|מ"ל|מל|ml|l)$/i.test(m[2]) ? 'ml' : 'g' };
  }
  const packUnits = (desc) => +(String(desc ?? '').match(/^\D{0,4}(\d+)\s*יחידות/)?.[1] ?? 0);

  // גרסאות מיוחדות שכתובות בשם המוצר
  const specials = (name) => [...new Set(words(name).map(stem).filter((w) => SPECIAL.includes(w)))].sort();

  // ---- העדפות מההגדרות. נבדקות רק מול מה שכתוב בשם, בחברה ובתיאור שהרשת מוסרת. ----
  const LIKES = { mehadrin: ['מהדרין', 'בד"צ'], organic: ['אורגני', 'אורגנית', 'אורגניים'], whole: ['מלא', 'מלאה', 'מלאים'], sugarfree: ['ללא סוכר', 'ללא תוספת סוכר', 'דל סוכר', 'מופחת סוכר', 'דיאט', 'זירו'] };
  const MILK = ['חלב', 'שמנת', 'יוגורט'].map(stem);   // "חלב מלא" הוא לא דגן מלא
  const HOT = ['חריף', 'חריפה', 'חריפים', 'צילי', "צ'ילי", 'ספייסי'];
  const phrase = (t) => words(t).map(stem), listed = (t) => String(t ?? '').split(/[,\n]+/).map(phrase).filter((w) => w.length);
  const inside = (all, part) => all.some((_, i) => part.every((t, j) => all[i + j] === t));
  // prefs: { mehadrin, organic, whole, sugarfree, nohot, brands: 'תנובה, אסם', avoid: 'סויה' }
  function wishes(prefs) {
    const likes = Object.entries(LIKES).filter(([id]) => prefs?.[id]).map(([id, list]) => ({ id, list: list.map(phrase) })), brands = listed(prefs?.brands), avoid = [...(prefs?.nohot ? HOT.map(phrase) : []), ...listed(prefs?.avoid)];
    return likes.length || brands.length || avoid.length ? { likes, brands, avoid } : null;
  }

  // Milk fat, coffee type, and pack size belong to the request, not to a store.
  // A local SKU never identifies the same product at another store.
  function detail(p) {
    const text = [p.unit,p.name].join(' ').replace(/[״“”]/g,'"');
    if (/\d\s*[x×*]\s*\d|\d\s*(?:מ"ל|גרם|ליטר)\s*[x×*]\s*\d/i.test(text)) return null;
    const size = packSize(p.unit) ?? packSize(p.name);
    if (size) return size.value + size.unit;
    const n = packUnits(p.unit) || +(text.match(/(\d+)\s*(?:קפסולות|יחידות)/)?.[1] || 0);
    return n ? n+'pcs' : null;
  }

  function packLabel(size) {
    const n = parseFloat(size);
    if (!n) return 'גודל לא ידוע';
    if (size.endsWith('ml')) return n >= 1000 ? n / 1000 + ' ליטר' : n + ' מ״ל';
    return n + (size.endsWith('g') ? ' גרם' : ' יחידות');
  }

  function fitsKind(query, p) {
    const name = cleanPercent(p.name);
    if (/^חלב(?: |$)/.test(query)) {
      const fat = query.match(/\d+(?:\.\d+)?%/)?.[0];
      if (fat && !name.split(/\s+/).includes(fat)) return false;
      if (!/(?:^|\s)חלב(?:\s|$)/.test(name)) return false;
    }
    const variants = ['נטול','ללא','עיזים','סויה','שקדים','אורגני','מועשר','בטעם','עמיד','אבקת','קפסולות','פולים','שחור','נמס','מגורען','טחון','קר'];
    return variants.every(word => !name.split(' ').includes(word) || query.split(' ').includes(word));
  }
  const cleanPercent = s => String(s ?? '').replace(/(\d)\s*(?:אחוזים|אחוז|%)/g,'$1%').trim();

  function packPlan(query, item, rows, preferred) {
    if (!/^(?:חלב|קפה|נס קפה|קפסולות קפה|פולי קפה)(?: |$)/.test(query)) return null;
    const explicit = item.size && !item.units && item.size.value + item.size.unit;   // במתכון "200 מ\"ל חלב" הם כמה צריך, לא גודל הקרטון
    const groups = new Map();
    for (const [id,row] of Object.entries(rows)) {
      for (const p of row.options) {
        if (!p.inStock || !p.sure || p.method !== 'BY_UNIT' || !fitsKind(query,p)) continue;
        const size = detail(p);
        if (!size || (explicit && explicit !== size)) continue;
        const code = String(p.barcode || '').trim();
        const signature = code ? 'gtin:'+code : 'label:'+key(p.name)+'/'+key(p.brand ?? '');
        const token = size+'|'+signature;
        if (!groups.has(token)) groups.set(token,{token,size,brand:p.brand,name:p.name,products:{}});
        const products = groups.get(token).products;
        products[id] ??= p;
      }
    }
    const choices = [...groups.values()].sort((a,b)=>Object.keys(b.products).length-Object.keys(a.products).length ||
      parseFloat(a.size)-parseFloat(b.size) || a.token.localeCompare(b.token));
    const target = groups.get(preferred) ?? (!preferred && choices.length === 1 ? choices[0] : null);
    return {choices,target,explicit};
  }

  const FREE = ['ללא', 'בלי', 'נטול', 'נטולת', 'לא'].map(stem);
  // "קמח רגיל" הוא קמח. "רגיל" לא כתוב על שום אריזה, ולכן לא מחפשים אותו.
  const ordinary = (query) => { const all = String(query).split(' '), left = all.filter((w) => !/^(?:רגיל|רגילה|רגילים|רגילות|פשוט|פשוטה|פשוטים|סטנדרטי|סטנדרטית)$/.test(w)); return left.length && left.length < all.length ? left.join(' ') : query; };
  const spelled = (t) => (Sal.ranges ? Sal.ranges.norm(t) : t);   // JAVEL, ז'אוול וג'אבל הם אותה מילה (core/ranges.js)
  function score(item, p, rank, remembered, wish) {
    const qRaw = words(cleanPercent(spelled(item.query))), pName = spelled(p.name), pBrand = spelled(p.brand), implied = Sal.ranges?.implied(item.query, `${pName} ${pBrand}`) ?? [];
    const negated = new Set(); qRaw.forEach((w, i) => { if (['לא', 'בלי', 'ללא'].includes(w) && qRaw[i + 1]) negated.add(stem(qRaw[i + 1])); });
    const q = qRaw.filter((w, i) => !['לא', 'בלי', 'ללא'].includes(w) && !['לא', 'בלי', 'ללא'].includes(qRaw[i - 1])).map(stem);   // המילה שנשללה אינה חלק מהבקשה
    const all = words(cleanPercent(pName)).map(stem), brand = words(pBrand).map(stem), text = [...all, '|', ...brand, '|', ...words(p.description).map(stem)];
    // מה שביקשו בהגדרות הוא לא "גרסה מיוחדת שלא ביקשו", ומה שביקשו להימנע ממנו לא נבחר לבד, אלא אם הרשימה עצמה מבקשת אותו
    const wanted = wish ? [...wish.likes.map((l) => (l.id === 'whole' && MILK.some((w) => all.includes(w)) ? null : l.list.find((w) => inside(text, w)))), wish.brands.find((w) => inside(text, w))].filter(Boolean) : [], liked = new Set(wanted.flat());
    const shun = !!wish && wish.avoid.some((w) => inside(text, w) && !inside(q, w));
    const nRaw = words(cleanPercent(pName)), n = all.filter((w) => (!FILLER.has(w) && !liked.has(w)) || q.includes(w));
    const hay = [...n, ...implied, ...words(`${pBrand} ${p.description}`).map(stem)];
    const hit = q.filter((t) => hay.some((h) => same(t, h))).length / (q.length || 1);
    const lead = n.filter((w, i) => !(brand.some((b) => same(b, w)) && !q.includes(w) && n.slice(0, i).every((x) => brand.some((b) => same(b, x)))));   // "תנובה חלב טרי": שם החברה בהתחלה לא אומר שזה מוצר אחר
    const plain = p.inStock ? plainOf(item.query, p) : null, first = plain === true ? all.find((w) => q.some((t) => same(t, w))) : lead[0];
    const head = !!first && q.some((t) => same(t, first));
    const extra = n.filter((w) => !q.some((t) => same(t, w)) && plain !== true);
    // "חמאה ללא מלח": מוצר שכתוב בו "ללא מלח" הוא בדיוק מה שביקשו, ו"מלוחה" לא
    const denied = [...negated].some((w) => all.some((h, i) => (same(w, h) || (w === 'מלח' && h === 'מלוח')) && !FREE.includes(all[i - 1])));
    let s = hit * 50 - rank * .6 + (head ? 15 : 0) - Math.min(extra.length, 4) * 2;
    if (!extra.length && hit === 1) s += 22;
    if (qRaw.every((t) => nRaw.includes(t))) s += 4;
    if (plain === true) s += 12 - .8 * n.filter((w) => !q.some((t) => same(t, w))).length - (item.units && p.price > 0 ? Math.min(8, p.price / 4) : 0); else if (plain === false) s -= 14;   // מצרך יסוד: קודם המוצר הפשוט, ובמתכון גם לא אריזת ענק
    const special = extra.filter((w) => SPECIAL.includes(w)).length;
    s -= special * 9;
    if (p.method === 'BY_WEIGHT') s += item.size?.unit === 'g' ? 14 : isProduce(item, p) || MEAT.test(p.name) ? 8 : -8;
    if (p.produce && (/ירק|פיר/.test(item.group ?? '') || PRODUCE.has(key(item.query)))) s += 20;
    if (item.size && p.method === 'BY_UNIT') {
      const ps = packIn(p, item.size.unit);
      if (ps && ps.unit === item.size.unit) s += ps.value === item.size.value ? 14 : item.size.value % ps.value === 0 ? 7 : 0;
    }
    if (!p.inStock) s -= 100;
    // מוצר זכור שאזל לא חוסם את השורה: תחליף ודאי במלאי ינצח אותו, אבל תחליף חלש לא.
    if (remembered === p.code) s += p.inStock ? 200 : 60;
    if (hit === 1) s += wanted.length * 34;   // חזק מהבונוס על שם מדויק, חלש מהזיכרון
    if (shun) s -= 60;
    if (denied) s -= 45; else if (negated.size && FREE.some((w) => all.includes(w))) s += 10;   // "חומוס לא חריף" לא בוחר חריף
    return { score: s, fit: hit === 1, plain, sure: hit === 1 && head && (plain !== false || remembered === p.code) && p.inStock && (!shun || remembered === p.code) && !denied, special, liked: wanted.length, shun };
  }

  function rank(item, products, { cheap = false, remembered = null, prefs = null, intent = item.query } = {}) {
    const eligible = freshRequest(intent) ? products.filter(p=>freshMatch(intent,p)) : products;
    const wish = wishes(prefs), list = eligible.map((p, i) => ({ ...p, ...score(item, p, i, remembered, wish) })).sort((a, b) => b.score - a.score);
    // תחליף לזכור שאזל: מעדיפים אריזה באותו גודל, לא כפולה במחיר כפול.
    const usual = list.find((p) => p.code === remembered), usualSize = usual && !usual.inStock ? packSize(usual.unit) : null;
    if (usualSize) for (const p of list) { const s = p.inStock && packSize(p.unit); if (s && s.unit === usualSize.unit && s.value !== usualSize.value) p.score -= 25; }
    if (usualSize) list.sort((a, b) => b.score - a.score);
    const top = list[0];
    if (cheap && top?.sure && top.code !== remembered) {
      // "הכי זול" לא קופץ לגרסה מיוחדת שלא ביקשו (חריף, אורגני...), ולא מחליף
      // את המתאים ביותר בשביל פער זניח. כשכן מחליפים, מסמנים למה, כדי שזה לא יהיה בשקט.
      const peers = list.filter((p) => p.sure && p.special === top.special && p.liked >= top.liked && p.score >= top.score - 14 && p.ppuBase === top.ppuBase && p.ppu > 0);
      const best = peers.sort((a, b) => a.ppu - b.ppu)[0];
      if (best && best !== top && best.ppu <= top.ppu * .97 && !(best.price != null && top.price != null && best.price > top.price && !item.size)) {   // אריזה גדולה וזולה ליחידה אבל יקרה בסך הכול לא מחליפה בשקט
        best.cheaper = { than: top.name, pct: Math.round((1 - best.ppu / top.ppu) * 100) };
        list.unshift(...list.splice(list.indexOf(best), 1));
      }
    }
    return list;
  }

  // ---- כשהחיפוש הראשון לא הביא את מה שהתכוונו אליו ----
  // מילים שאפשר לוותר עליהן ועדיין לקנות את אותו מצרך. "יבש", "מלא", "חום", "חריף" ו"ללא" לא כאן: הן משנות את המוצר.
  const SOFT = new Set('יפני יפנית איטלקי איטלקית צרפתי צרפתית יווני יוונית ספרדי תאילנדי הולנדי בלגי טהור טהורה טבעי טבעית אמיתי אמיתית כהה בהיר בהירה דק דקה גס גסה גרוס גרוסה טחון טחונה כתית מהיר מהירה הכנה ביתי ביתית עדין עדינה עדינים שלם שלמה שלמים לבישול לאפייה להקצפה משובח מרוכז קלאסי קלאסית'.split(' '));
  function simpler(query) {
    const all = String(query).split(' ').filter(Boolean), out = [], add = (list, soft) => { const q = list.join(' '); if (list.length && q !== query && !out.some((x) => x.query === q)) out.push({ query: q, soft }); };
    add(all.filter((w, i) => !i || !SOFT.has(w)), true);
    for (let n = all.length - 1; n > 0; n--) { const left = all.slice(0, n); if (/^(?:ללא|בלי|עם|של)$/.test(left.at(-1))) continue; add(left, all.slice(n).every((w) => SOFT.has(w))); }
    return out.slice(0, 3);
  }
  // ask: פונקציית החיפוש של הרשת. מחזיר { search, options }: search הוא החיפוש שבו המוצר שנבחר באמת מופיע.
  async function widen({ item, search, options, ask, opts = {} }) {
    const good = (list) => list.some((o) => o.sure && o.plain !== false), b = basic(search) ?? basic(item.query), intent = { ...opts, intent: opts.intent ?? item.query };
    if (b?.seek && !options.some((o) => o.plain === true)) {   // רק מוצרים אחרים שמתחילים באותה מילה, למשל "חמאה מלוחה"
      const more = await ask(b.seek), codes = new Set(more.map((p) => p.code)), all = rank({ ...item, query: search }, [...more, ...options.filter((o) => !codes.has(o.code))], intent);
      if (all[0]?.plain && all[0].sure) return { search: codes.has(all[0].code) ? b.seek : search, options: all };
      if (!options.length && all.length) ({ search, options } = { search: b.seek, options: all });
    }
    if (good(options) || (options.length && !item.units)) return { search, options };   // ברשימה רגילה שואלים לפי מה שנמצא. במתכון מנסים קודם שם פשוט יותר
    for (const x of simpler(search)) {
      const more = await ask(x.query); if (!more.length) continue;
      const list = rank({ ...item, query: x.soft ? x.query : search }, more, intent);
      if (list.length && (good(list) || !options.length)) { ({ search, options } = { search: x.query, options: list }); if (good(list)) break; }
    }
    // שום דבר לא נמצא: כתיב עברי, חברה וסוג, או הסוג לבדו. מה שנמצא כך הוא הצעה, ולא נבחר בלי אישור
    const tried = options.length ? [] : [...new Set([search, ...simpler(search).map((x) => x.query)])];
    for (const f of options.length ? [] : Sal.ranges?.forms(item.query) ?? []) {
      if (tried.includes(f)) continue; tried.push(f); const more = await ask(f); if (!more.length) continue;
      const list = rank({ ...item, query: f }, more, intent).map((p) => ({ ...p, sure: false })); if (list.length) return { search: f, options: list, tried };
    }
    return { search, options, tried };
  }

  // גודל האריזה באותה מידה שבה כתבו אותו. גלילים נקראים ב-core/like.js, כי כל רשת כותבת אותם אחרת
  const packIn = (p, unit) => { if (unit !== 'pcs') return packSize(p.unit) ?? packSize(p.name); const n = Sal.like?.sizeOf(p).pcs; return n ? { value: n, unit } : null; };
  function wanted(item, p) {
    const { count, size } = item;
    if (p.method === 'BY_WEIGHT') {
      if (size?.unit === 'g') return { qty: Math.max(.05, +(size.value / 1000 * (count ?? 1)).toFixed(2)), method: 'BY_WEIGHT' };
      if (count) return { qty: count, method: 'BY_UNIT' };
      const qty = usual(item, p);
      return qty === 1 ? { qty, method: 'BY_WEIGHT' } : { qty, method: 'BY_WEIGHT', note: 'לא כתבתם כמות, אז בחרתי כמות רגילה. אפשר לשנות.' };
    }
    if (count && size) {   // "2 קולה 1.5 ליטר": גם מספר וגם גודל אריזה
      const ps = packIn(p, size.unit);
      if (ps && ps.unit === size.unit && ps.value !== size.value) return { qty: Math.max(1, Math.ceil(count * size.value / ps.value - .1)), method: p.method, note: `אין אריזה של ${size.value}${size.unit === 'ml' ? ' מ"ל' : size.unit === 'pcs' ? ' גלילים' : ' גרם'}, חישבתי לפי הכמות הכוללת` };
      return { qty: count, method: p.method };
    }
    if (count) {
      const n = packUnits(p.unit);
      // "6 ביצים" הן יחידות ולא תבניות. במתכון (item.units) זה נכון גם ל-2 ביצים.
      if (!size && n > 1 && (item.units || (n >= 6 && count >= 5))) return { qty: Math.ceil(count / n), method: p.method, note: `${count} יחידות באריזות של ${n}` };
      return { qty: count, method: p.method };
    }
    const ps = packIn(p, size?.unit);
    if (size && ps && ps.unit === size.unit) return { qty: Math.max(1, Math.ceil(size.value / ps.value - .1)), method: p.method };
    return { qty: 1, method: p.method };
  }
  // קפיצת הכמות. qtyStep של המתאם מחייב רק בשיטת המכירה הראשית של המוצר.
  const fixedStep = (p, method) => method === p.method && p.qtyStep > 0 ? p.qtyStep : null;
  // קפיצה בכפתורי הפלוס והמינוס: חצי קילו בירקות, 100 גרם במעדנייה, ותמיד כפולה של קפיצת הרשת
  const step = (p, method) => {
    const fixed = fixedStep(p, method); if (method !== 'BY_WEIGHT') return fixed ?? 1;
    const want = p.produce || p.produce == null ? .5 : .1; return fixed ? +(Math.ceil(want / fixed - 1e-6) * fixed).toFixed(3) : want;
  };
  // כמויות מוצעות למוצר במשקל, בק"ג
  const portions = (p) => { const s = fixedStep(p, 'BY_WEIGHT') ?? .1; return [.1, .2, .3, .5, 1].filter((k) => Math.abs(k / s - Math.round(k / s)) < 1e-6); };
  // אריזה שנשקלת ("כ-200 גרם", מחיר לק"ג): מחיר משוער ליחידה
  const packPrice = (p) => { const s = p.method === 'BY_PACKAGE' && p.price != null ? packSize(p.unit) : null; return s?.unit === 'g' ? +(p.price * s.value / 1000).toFixed(2) : null; };

  // כמות סופית: { qty, method, note }, לפי שיטות המכירה וקפיצת הכמות של הרשת.
  function quantity(item, p) {
    let r = wanted(item, p);
    if (p.sellBy?.length && !p.sellBy.includes(r.method)) {
      const method = p.sellBy[0], weight = method === 'BY_WEIGHT';
      r = { qty: weight ? item.count ? item.count * .2 : usual(item, p) : item.count ?? 1, method, note: weight ? 'נמכר לפי משקל. חישבתי 200 גרם ליחידה.' : 'נמכר לפי יחידות בלבד. בדקו את הכמות.' };
    }
    const s = fixedStep(p, r.method);
    return s ? { ...r, qty: +(Math.max(1, Math.ceil(r.qty / s - 1e-6)) * s).toFixed(3) } : r;
  }
  Sal.matcher = { basic, plainOf, simpler, widen, ordinary, freshMatch, freshRequest, packPlan, detail, packLabel, rank, quantity, step, portions, packPrice, packSize, packUnits, specials, FILLER, key };
})();
