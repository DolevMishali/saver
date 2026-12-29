// כלל ההתאמה: האם המוצר הזה הוא בכלל מה שביקשו. כלל אחד לכל דרך שבה מוצר מגיע לשורה: חיפוש, בחירה שנשמרה, ברקוד מרשת אחרת ובדיקה חוזרת אחרי הכניסה.
// המדף שהרשת מוסרת (p.produce) קודם. רשימות המילים כאן משמשות רק כשהרשת לא אמרה באיזה מדף המוצר, או כשאין מוצר טרי בתוצאות.
(() => {
  const Sal = (globalThis.Sal ??= {}), { words, stem: cut, respelled } = Sal.text;
  const ALT = { 'צנונ': 'צנונית', 'אשכול': 'אשכולית' }, stem = (w) => ALT[cut(w)] ?? cut(w), key = (t) => words(t).map(stem).join(' ');   // רבים שהגיזום מרחיק מהיחיד
  const list = (t) => t.split(/[,\s]+/).filter(Boolean), set = (t) => new Set(list(t).map(cut)), names = (t) => new Set(t.split(',').map((x) => key(x)));

  // ---- מה ביקשו ----
  // שם של ירק או פרי לבדו: הכוונה לטרי, לא למיץ, לתבלין או לשימורים. פרי שלא כתוב כאן מזוהה לפי המדף (saw).
  const FRESH = names('מלפפון,עגבנייה,פלפל,בצל,גזר,לימון,תפוח אדמה,תפוח,תפוח עץ,בננה,תות,תות שדה,אגס,אפרסק,מנגו,ענבים,אבטיח,חסה,כרוב,חציל,קישוא,בטטה,שום,תפוז,אבוקדו,פטרוזיליה,כוסברה,שמיר,נענע,פטריות,סלרי,ברוקולי,כרובית,דלעת,סלק,'
    + "קיווי,קיוי,אננס,רימון,קלמנטינה,מנדרינה,שזיף,אפרסמון,נקטרינה,דובדבן,משמש,מלון,ליצ'י,גויאבה,גויאבות,תאנה,פומלה,פומלית,פומליות,אשכולית,אשכוליות,ליים,פסיפלורה,פפאיה,צנונית,צנוניות,צנון,קולורבי,שומר,זוקיני,ג'ינג'ר,זנגביל,ארטישוק,אספרגוס,כרישה,מנגולד,רוקט,עירית,לפת");
  // אותו שם נקנה גם בקופסה, קפוא או כתבלין, ולכן השם לבדו לא אומר טרי
  const EITHER = names('תירס,תרד,במיה,אפונה,שעועית,שעועית ירוקה,פטל,אוכמניות,תמר,תמרים,בזיליקום,אורגנו,רוזמרין,טימין,תימין,מרווה,חומוס,טופו,אצות,בוטנים,אגוזים,שקדים,צימוקים,פול,עדשים,זיתים,זית');
  // תיאור של ירק או פרי שלא הופך אותו למוצר אחר
  const QUALITY = set('טרי טריה טרייה טריות טריים אורגני אורגנית אורגניות אורגניים מארז חבילה אשכול אשכולות ארוז ארוזה ארוזות ארוזים שטוף שטופה מובחר מובחרת מובחרות מובחרים בשל בשלה בשלות בשלים קטן קטנה קטנות קטנים גדול גדולה גדולות גדולים פרימיום ישראל ישראלי ישראלית ישראליות מקומית מקומיות מיני בייבי גמדי רמי לוי שופרסל מהדרין במשקל לפי משקל בתפזורת תפזורת לקג קג קילו גרם יח יחידה יחידות כ סוג א ראש צרור עלים עלי');
  const COLOR = set('אדום אדומה אדומות אדומים ירוק ירוקה ירוקות ירוקים צהוב צהובה צהובות צהובים כתום כתומה כתומים לבן לבנה לבנות לבנים סגול סגולה סגולים שחור שחורה שחורים מוזהב ורוד בהיר כהה');
  const SORT = set("שרי תמר מגי ליידי פינק גאלה גרנד סמיט חרמון סמית ערבית קרחון אייסברג אנדיב רומית חריף חריפה חריפים מתוק מתוקה מתוקים חזק יבש חממה אור האס שמפיניון שמפניון פורטובלו שיטאקי שדה");
  const SPICE = names('פלפל שחור,פלפל לבן,פלפל אדום יבש,פלפל אדום חריף,סלק לבן,תפוח אדמה מתוק');
  const quality = (w) => QUALITY.has(cut(w)) && !/^אשכולי/.test(w);   // "אשכוליות" הן פרי, ו"אשכולות" הם תיאור
  // "בננות אורגניות", "תפוחים ירוקים", "עגבניות שרי": הפרי, והתיאור לידו
  const strip = (query) => { const all = words(query), left = all.filter((w, i) => { const s = cut(w); return !/^\d/.test(w) && !quality(w) && !(i && (COLOR.has(s) || SORT.has(s))); }); return left.length ? left : all; };
  const seen = new Set();   // שמות שראינו כבר על מדף הירקות והפירות של אחת הרשתות
  const TREE = /(?<=^תפוח) עצ(?= |$)/;   // "תפוח עץ" כתוב על המדף בשם הזן, בלי "עץ"
  // "פטרוזליה" היא "פטרוזיליה": שם שנכתב בכתיב אחר מזוהה כשם שברשימה
  const known = (base) => (FRESH.has(base) || base.includes(' ') ? base : [...FRESH].find((f) => respelled(f, base, 4)) ?? base);
  const read = (query) => { const whole = key(query); if (!whole || SPICE.has(whole)) return { base: whole, fresh: null }; const typed = strip(query).map(stem).join(' ').replace(TREE, ''), base = known(typed); return { base, fresh: FRESH.has(base) ? 'name' : seen.has(base) ? 'shelf' : null }; };
  const fresh = (query) => read(query).fresh;

  // ---- האם המוצר מתאים ----
  // סימנים בשם שזה מוצר מעובד. נבדקים תמיד, גם על המדף: סלק מבושל בוואקום נמכר ליד הסלק.
  const MADE = /(?:^|\s)(?:בטעם|טעם|בניחוח|ניחוח|בריח|מעדן|יוגורט|משקה|מיץ|נקטר|שייק|מחית|רסק|ריבת|רוטב|ממרח|סלט|מרק|תה|אבקת?|תבלין|שימורי[ם]?|משומר\S*|בסירופ|בקופסה|בשמן|בחומץ|במלח|במיונז|כבוש\S*|חמוצ\S*|מיובש\S*|קפוא\S*|מוקפא\S*|מטוגנ\S*|מבושל\S*|טחון|טחונה|כתוש\S*|מרוסק\S*|מסוכר\S*|קלוי\S*|סירופ|ציפס|פירה|חטיף|עוג\S*|גליד\S*|סוכריות|מסטיק|שוקולד|סבון|שמפו|גרעיני|זרעי|שמן|חומץ)(?=\s|$)/;
  const bare = (name) => words(name).map((w) => w.replace(/["']/g, '')).filter((w) => !/^\d+(?:[.]\d+)?(?:גרם|גר|ג|קג|יח)?$/.test(w));
  // בדיוק: "שום" הוא לא "שומר". כתיב אחר של אותה מילה כן, ועל מדף הירקות (shelf) גם במילה קצרה יותר
  const starts = (list, base, shelf = false) => base.split(' ').every((t, i) => list[i] === t || (!!list[i] && respelled(list[i], t, shelf ? 4 : 5)));
  // ---- מוצר ארוז ----
  // למי או למה המוצר מיועד. כשהייעוד כתוב בשם ולא ביקשו אותו, זה כנראה מוצר אחר ששמו מתחיל באותה מילה: "טונה לחתול", "שמן גוף".
  // usual: מוצרים שהייעוד הזה רגיל אצלם, ולכן הוא לא אומר כלום. "סבון ידיים" הוא סבון.
  const PURPOSE = [
    { mark: /^ל?(?:כלב|כלבים|כלבלבים|חתול|חתולים|גורים|תוכי|תוכים|ציפורים|אוגרים|ארנבים|מכרסמים)$/, usual: '' },
    { mark: /^ל?(?:גוף|פנים|שיער|ידיים|רגליים|עיניים|מגע|גילוח|רחצה|אמבט|אמבטיה)$/, usual: "סבון שמפו מרכך קרם תחליב דאודורנט בושם שעווה משחה משחת מסכה מסכת מגבת מגבות מגבונים ממחטות טישו ג'ל ספוג פילינג סרום קצף מברשת סכין סכיני מלח" },
    { mark: /^ל?(?:תינוק|תינוקות|פעוטות)$/, usual: "סבון שמפו קרם תחליב משחה משחת מגבונים חיתולים דייסה דייסת מחית מטרנה מוצץ בקבוק מרכך ג'ל" },
    { mark: /^(?:ל?כלים|ל?מדיח)$/, usual: "ספוג נוזל טבליות ג'ל כפפות מגבת מגבות מטלית קפסולות סקוטש כרית" },
    { mark: /^ל?(?:כביסה|בגדים)$/, usual: "מרכך אקונומיקה אבקה אבקת ג'ל נוזל קפסולות סל מסיר מלבין" },
    { mark: /^ל(?:רצפה|רצפות|אסלה|אסלות|שטיחים|שטיח|חלונות|ניקוי|ניקיון|רכב|נעליים|פרקט|אמבטיות)$/, usual: "אקונומיקה נוזל ספריי תרסיס מטלית מטליות מברשת סמרטוט מגב טבליות" }
  ].map((x) => ({ mark: x.mark, usual: set(x.usual) }));
  const spoken = (text) => words(text).map((w) => w.replace(/["']/g, ''));
  // true, או null כשיש סימן שזה מוצר אחר. סימן כזה לא מספיק כדי לפסול, ולכן שואלים. מילה לא מוכרת בשם היא לא סימן.
  function packaged(query, p) {
    const asked = spoken(query), name = spoken(p.name), head = cut(asked[0] ?? ''); if (!asked.length || !name.length) return true;
    const strange = PURPOSE.some(({ mark, usual }) => name.some((w) => mark.test(w)) && !asked.some((w) => mark.test(w)) && !usual.has(head));
    if (strange) return null;
    // "עוף למרק" הוא לא מרק: מה שביקשו כתוב בשם רק כייעוד של מוצר אחר
    if (head && !name.some((w) => cut(w) === head) && name.some((w) => w[0] === 'ל' && cut(w.slice(1)) === head)) return null;
    // "חלב שוקולד" מול "שוקולד חלב": אותן מילים בסדר הפוך הן מוצר אחר
    const [a, b] = asked.map(cut), stems = name.map(cut), i = stems.indexOf(b);
    if (asked.length === 2 && i >= 0 && stems[i + 1] === a && stems.indexOf(a) === i + 1) return null;
    return true;
  }

  // כל מה שביקשו כתוב על המוצר. "מרכך שיער" לא מכסה "מרכך כביסה"
  function covers(query, p) {
    const all = [p.name, p.brand, p.about].flatMap(core);
    return [query, Sal.clarify?.alias(query)].filter(Boolean).some((q) => core(q).every((w) => all.some((x) => Sal.text.same(x, w))));
  }

  // true: זה זה. false: מוצר אחר. null: אי אפשר לדעת מהשם ומהמדף, ולכן שואלים ולא בוחרים לבד.
  function suits(query, p) {
    const { base, fresh } = read(query); if (!p) return true; if (!fresh) return packaged(query, p);
    const raw = bare(p.name), asked = new Set(words(query).map(stem));
    if (MADE.test(raw.join(' ')) && !MADE.test(words(query).join(' '))) return false;
    const all = raw.map(stem), name = raw.filter((w) => !quality(w)).map(stem), rest = name.slice(base.split(' ').length), exact = rest.every((w) => asked.has(w));
    if (!starts(name, base, p.produce === true) && !starts(all, base, p.produce === true)) return false;
    if (base === key('תפוח') && name[1] === stem('אדמה')) return false;
    if (p.produce === true || p.method === 'BY_WEIGHT') return true;
    const plain = rest.every((w) => COLOR.has(w) || SORT.has(w) || asked.has(w));
    // נמכר ביחידות. שם מדויק מספיק רק כשהרשת לא אמרה שהוא במדף אחר ואין לו חברה: "אננס" של חברת שימורים הוא כנראה קופסה, ולכן שואלים
    return !plain ? false : exact && !p.brand && !p.shelved ? true : null;
  }
  // רושם אילו שמות יושבים על מדף הירקות והפירות. כך פרי שלא ברשימה למעלה מזוהה לבד, בכל הרשתות.
  function saw(query, products) {
    const { base, fresh } = read(query); if (!base || fresh || EITHER.has(base) || SPICE.has(key(query)) || Sal.clarify?.ask(query)) return false;
    const hit = products.some((p) => p.produce === true && p.inStock !== false && !MADE.test(bare(p.name).join(' ')) && strip(p.name).map(stem).join(' ') === base);
    if (hit) seen.add(base); return hit;
  }

  // ---- האם מוצר שנבחר הוא עדיין אותו סוג של מוצר ----
  // 'same': אותו סוג, אולי חברה או גודל אחר. 'other': מוצר אחר, ולכן השורה כולה עוברת אליו. 'ask': לא ברור, ושואלים.
  // הולכים לפי המילים של הבקשה (also: עוד שמות שלה) ולפי המדף שהרשת מוסרת. peers: מוצרים שבטוח מתאימים, ומהם לומדים מה המדף הנכון.
  const SIZE = /^(?:גרם|גר|ג|קג|קילו|ליטר|ליטרים|ל|מל|יח|יחידות|יחידה|גלילים|גליל|מארז|אריזה|חבילה|של)$/;
  const core = (t) => words(t).filter((w) => !/^\d+(?:[.]\d+)?$/.test(w) && !SIZE.test(w.replace(/["']/g, '')) && !quality(w)).map((w) => (/%/.test(w) ? w : cut(w)));
  function kind(query, p, { also = [], peers = [] } = {}) {
    if (!p?.name) return 'same';
    if (fresh(query)) { const fit = suits(query, p); return fit === true ? 'same' : fit === false ? 'other' : 'ask'; }
    const { same } = Sal.text, name = core(p.name), brand = core(p.brand), all = [...name, ...brand, ...core(p.about)], first = name.find((w) => !brand.some((b) => same(b, w))) ?? name[0];
    const near = peers.filter((o) => o !== p && o.code !== p.code && o.aisle?.length), shelf = p.aisle?.length && near.length ? near.some((o) => o.aisle.some((a) => p.aisle.includes(a))) : null;
    const score = [query, Sal.clarify?.alias(query), ...also].filter(Boolean).map(core).filter((l) => l.length).map((l) => { const n = l.filter((w) => all.some((x) => same(x, w))).length; return n < l.length ? (n ? 1 : 0) : first && l.some((w) => same(w, first)) ? 3 : 2; });
    const best = score.length ? Math.max(...score) : 3;
    if (best === 3) return shelf === false ? 'ask' : 'same';                 // "חלב" ו"חלב גוף"
    if (shelf === false || (best === 0 && shelf == null)) return 'other';    // מטרנה במקום חלב
    return best === 2 && shelf && !MADE.test(bare(p.name).join(' ')) ? 'same' : 'ask';   // "גבינת קוטג'" כן, "מעדן חלב" שואלים
  }
  // שם של מוצר כבקשה חדשה: בלי הגודל, שכל רשת כותבת אחרת
  const title = (p) => { const t = String(p.name ?? '').replace(/\d+(?:[.]\d+)?\s*(?:[x×*]\s*\d+(?:[.]\d+)?\s*)?(?:ק"ג|קג|קילו|גרם|גר'?|ג'?|ליטר(?:ים)?|ל'?|מ"ל|מל|יח'?|יחידות)(?![א-ת"])/g, ' ').replace(/[,;()]+/g, ' ').replace(/\s+/g, ' ').trim(); return t || String(p.name ?? '').trim(); };

  // בחירה שנשמרה מפעם קודמת. 'yes': סומכים עליה. 'no': מוצר אחר, מתעלמים ממנה. 'ask': לא ברור, ולכן שואלים פעם אחת. מה שהמשתמש אישר במפורש (kept) תמיד 'yes'.
  function trust(query, known, products = []) {
    if (!known || known.kept) return 'yes'; const from = fresh(query);
    const p = products.find((o) => o.code === known.code) ?? (known.name ? known : null); if (!p) return 'yes';
    if (!from) {
      const k = kind(query, p, { also: [known.query], peers: products.filter((o) => kind(query, o) === 'same') });
      if (k === 'other') return 'no';
      if (known.own) return k === 'ask' ? 'ask' : 'yes';
      // האפליקציה בחרה, או גרסה ישנה שלא רשמה מי בחר: מוצר שלא היה נבחר היום לא נבחר גם מהזיכרון
      const [first] = spoken(p.name), made = MADE.test(first ?? '') && !MADE.test(words(query).join(' '));   // "חומץ יין אדום" הוא לא יין
      return made || packaged(query, p) !== true || !covers(query, p) || Sal.matcher?.plainOf(query, p) === false ? 'ask' : 'yes';
    }
    const fit = suits(query, p); if (known.own) return fit === false ? 'ask' : 'yes';
    return fit === true ? 'yes' : fit === false && from === 'name' ? 'no' : 'ask';
  }

  // ---- יחיד ורבים ----
  // אתרים מחפשים לפעמים את המילה בדיוק כפי שנכתבה: ברמי לוי "אגסים" לא מוצא "אגס". כאן רק מציעים מילה אחרת לחיפוש, ומה שחוזר עובר את אותו כלל.
  const END = { מ: 'ם', נ: 'ן', צ: 'ץ', פ: 'ף', כ: 'ך' }, OPEN = Object.fromEntries(Object.entries(END).map(([a, b]) => [b, a]));
  const close = (w) => w.replace(/[מנצפכ]$/, (c) => END[c]), open = (w) => w.replace(/[םןץףך]$/, (c) => OPEN[c]);
  const PAIR = new Set(['מים', 'שמיים', 'אפיים', 'מגבונים', 'עדשים', 'מכנסיים', 'שיניים', 'ידיים', 'פנים', 'צהריים']);   // אין להן יחיד שכתוב על אריזה
  function one(w) {
    if (PAIR.has(w)) return [];
    if (/יות$/.test(w) && w.length > 4) return [w.slice(0, -3) + 'יה', w.slice(0, -3) + 'ייה', w.slice(0, -2) + 'ת'];
    if (/ות$/.test(w) && w.length > 4) return [w.slice(0, -2) + 'ה', w.slice(0, -2) + 'ת'];
    return /ים$/.test(w) && w.length > 4 ? [close(w.slice(0, -2))] : [];
  }
  function many(w) {
    if (w.length < 3 || /[^א-ת']/.test(w) || /(?:ים|ות)$/.test(w)) return [];
    return /יי?ה$/.test(w) ? [w.replace(/יי?ה$/, 'יות')] : /ית$/.test(w) ? [w.slice(0, -1) + 'ות'] : /ה$/.test(w) ? [w.slice(0, -1) + 'ות'] : [open(w) + 'ים'];
  }
  // מילים שכדאי לחפש כשמה שנכתב לא הביא מוצר מתאים. עד שלוש, המועמדת הסבירה קודם.
  function forms(query) {
    const all = String(query).split(' ').filter(Boolean), out = []; if (!all.length || all.length > 4) return out;
    const add = (l) => { const q = l.join(' '); if (q !== query && !out.includes(q)) out.push(q); };
    if (/[א-ת]'[א-ת]/.test(query)) add(all.map((w) => w.replace(/(?<=[א-ת])'(?=[א-ת])/g, '')));   // "ג'ינג'ר" כתוב על המדף "גינגר"
    if (/^תפוח(?:י|ים)? עץ$/.test(all.join(' '))) add(['תפוח']);
    if (/^[א-ת']{3,}חי$|^[א-ת']{3,}י$/.test(all[0]) && all[1] && FRESH.has(key([all[0].slice(0, -1), all[1]].join(' ')))) add([close(all[0].slice(0, -1)), ...all.slice(1)]);   // "תפוחי אדמה"
    const singles = one(all[0]);
    for (const s of singles) add([s, ...all.slice(1).map((w) => { const x = one(w); return x.find((v) => /ית$/.test(v)) ?? x[0] ?? w; })]);
    if (!singles.length) for (const m of many(all[0])) if (all.length === 1) add([m]);
    return out.slice(0, 3);
  }
  // בלי התיאור: "בננות אורגניות" הן "בננה". לחיפוש אחרון, כדי להציע מה שיש. מה שנמצא כך נשאר שאלה
  const plainly = (query) => { const l = fresh(query) ? strip(query) : []; return l.length && l.length < words(query).length ? [one(l[0])[0] ?? l[0], ...l.slice(1)].join(' ') : null; };
  Sal.request = { fresh, read, suits, kind, title, saw, trust, forms, plainly, reset: () => seen.clear() };
})();
