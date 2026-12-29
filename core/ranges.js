// שמות סדרה ושמות לועזיים -> שם שחיפוש בעברית מוצא. "Javel" על האריזה, או "ז'אוול" ברשימה, הם אקונומיקה סנו ג'אבל.
// הרשתות כותבות כל אחת אחרת: ברמי לוי "סנו JAVEL אקונומיקה", בקרפור המותג הוא "סנו ז'אוול" והשם רק "אקונומיקה סמיכה". לכן אותה טבלה משמשת גם בקריאת תמונה, גם בחיפוש וגם בהשוואת השם.
(() => {
  const Sal = globalThis.Sal, { clean, words, stem, key } = Sal.text;
  // שם|חברה|סוגים|כתיבים נוספים.  סוג אחד: ידוע מה המוצר. כמה סוגים (;): שואלים איזה. בלי סוג: רק הכתיב ידוע.
  // ! אחרי השם: מילה רגילה, שהיא שם סדרה רק כשגם החברה כתובה לידה ("סופט" לבד הוא לא מוצר).
  const TABLE = `ג'אבל|סנו|אקונומיקה|ז'אוול,ז'אבל,ג'אוול,ג'אבאל,javel,javelle
מקסימה|סנו|ג'ל כביסה;אבקת כביסה;מרכך כביסה|maxima
ספארק|סנו|נוזל כלים|spark
אוקסיג'ן|סנו|מסיר כתמים|אוקסיג'ין,oxygen
אנטי קאלק|סנו|מסיר אבנית;מנקה אסלות|אנטי קלק,אנטיקלק,anti kalk,antikalk,anti-kalk
פרש הום|סנו|מבשם|fresh home
סושי!|סנו|מגבות הפלא;כפפות גומי;שקיות אוכל|sushi
סנומט|סנו|דוחה יתושים|sanomat
סופט!|סנו|נייר טואלט;ממחטות|soft
קליר!|סנו|מנקה חלונות;נוזל רב תכליתי|clear
פורטה!|סנו|מסיר שומנים|forte
00!|סנו|מנקה אסלות|
קוונטום!|פיניש|קפסולות למדיח|quantum
אולטימייט!|פיניש|קפסולות למדיח|ultimate
פאוורבול|פיניש|קפסולות למדיח|powerball
מאך 3|ג'ילט|סכיני גילוח|mach3,mach 3,מאך3
פיוז'ן!|ג'ילט|סכיני גילוח|fusion
ונוס!|ג'ילט|סכיני גילוח|venus
פיניש||קפסולות למדיח;נוזל הברקה;מלח למדיח|finish
וניש||מסיר כתמים|vanish
בדין||מרכך כביסה|badin
לנור||מרכך כביסה|lenor
אריאל||ג'ל כביסה;אבקת כביסה;קפסולות כביסה|ariel
פרסיל||ג'ל כביסה;אבקת כביסה;קפסולות כביסה|persil
טייד||ג'ל כביסה;אבקת כביסה;קפסולות כביסה|tide
פיירי||נוזל כלים;קפסולות למדיח|fairy
פלמוליב||נוזל כלים;סבון|palmolive
פריל||נוזל כלים|pril
קלגון|||calgon
סיף|||cif
דומסטוס|||domestos
אייר וויק||מטהר אוויר|air wick,airwick
אמבי פור||מטהר אוויר|ambi pur
גלייד||מטהר אוויר|glade
רייד|||raid
דורסל||סוללות|דוראסל,duracell
אנרג'ייזר||סוללות|energizer
קלינקס||ממחטות|kleenex
לילי||נייר טואלט|lily
קולגייט||משחת שיניים;מברשת שיניים;מי פה|colgate
אורל בי||מברשת שיניים;משחת שיניים;חוט דנטלי|oral b,oral-b,אורל-בי
סנסודיין||משחת שיניים;מברשת שיניים|sensodyne
פרודונטקס||משחת שיניים|parodontax
אקווה פרש||משחת שיניים;מברשת שיניים|aquafresh,aqua fresh,אקוופרש
ליסטרין||מי פה|listerine
הד אנד שולדרס||שמפו|head & shoulders,head and shoulders,head shoulders,הד&שולדרס
פנטן||שמפו;מרכך שיער;מסכה לשיער|pantene
ג'ילט||סכיני גילוח;קצף גילוח;ג'ל גילוח|gillette
רקסונה||דאודורנט|rexona
ספיד סטיק||דאודורנט|speed stick
אקס||דאודורנט;ג'ל רחצה|axe
אולד ספייס||דאודורנט;ג'ל רחצה|old spice
דאב||סבון;שמפו;דאודורנט|dove
ניוואה||קרם;דאודורנט;ג'ל רחצה|ניוואה,ניבאה,nivea
אולוויז||תחבושות|אולווייז,always
קוטקס||תחבושות;תחתוניות|kotex
טמפקס||טמפונים|tampax
האגיס||חיתולים;מגבונים|huggies
פמפרס||חיתולים;מגבונים|pampers
פילדלפיה||גבינת שמנת|philadelphia
לורפק||חמאה|lurpak
נספרסו||קפסולות קפה|nespresso
דולצ'ה גוסטו||קפסולות קפה|dolce gusto
נסקפה||קפה נמס;קפסולות קפה|nescafe
טסטרס צ'ויס||קפה נמס|taster's choice,tasters choice
ג'ייקובס||קפה נמס|jacobs
לוואצה||קפה;קפסולות קפה|lavazza
סטארבקס||קפה|starbucks
נסקוויק||אבקת שוקו;דגני בוקר|נסקויק,nesquik
קלוגס||דגני בוקר|kellogg's,kelloggs
נייצ'ר ואלי||חטיף|nature valley
אלפרו||משקה סויה;משקה שקדים;משקה שיבולת שועל|alpro
אוטלי||משקה שיבולת שועל|oatly
מונסטר||משקה אנרגיה|monster
פרייה||מים מוגזים|perrier
סן פלגרינו||מים מוגזים|san pellegrino,s.pellegrino
טובלרון||שוקולד|toblerone
מילקה||שוקולד|milka
לינדט||שוקולד|lindt
פררו רושה||שוקולד|ferrero rocher
לוטוס||עוגיות;ממרח|lotus
בן אנד ג'ריס||גלידה|ben & jerry's,ben and jerry's,ben & jerrys
האגן דאז||גלידה|haagen-dazs,haagen dazs,häagen-dazs
ברילה||פסטה;רוטב פסטה|barilla
דה צ'קו||פסטה|de cecco
קיקומן||רוטב סויה|kikkoman
היינץ||קטשופ;מיונז;שעועית|heinz
הלמנס||מיונז;קטשופ|hellmann's,hellmanns`;
  const LIST = TABLE.split('\n').map((l) => {
    const [n, brand, types, forms] = l.trim().split('|'), name = n.replace('!', '');
    return { name, brand, types: types ? types.split(';') : [], strict: n.endsWith('!'), forms: [name, ...(forms ? forms.split(',') : [])] };
  });

  // ---- כתיב אחד לכל שם, כדי ש-JAVEL בשם של הרשת ו"ז'אוול" במותג ייחשבו אותה מילה ----
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "'?").replace(/ /g, '\\s+'), flat = (t) => t.toLowerCase().replace(/'/g, '').replace(/\s+/g, ' ');
  let dict = null, re = null;
  function build() {
    dict = new Map(); const add = (f, to) => { if (!dict.has(flat(f))) dict.set(flat(f), to); };
    for (const e of LIST) for (const f of e.forms) add(f, e.name);
    for (const b of Sal.labels?.BRANDS ?? []) for (const f of b.forms) if (/[a-z]/i.test(f)) add(f, b.name);
    const all = [...LIST.flatMap((e) => e.forms), ...(Sal.labels?.BRANDS ?? []).flatMap((b) => b.forms.filter((f) => /[a-z]/i.test(f)))];
    re = new RegExp(`(^|[^א-תa-z0-9'"])(${all.sort((a, b) => b.length - a.length).map(esc).join('|')})(?![א-תa-z0-9'])`, 'gi');
  }
  const seen = new Map();
  const norm = (text) => { const k = String(text ?? ''); if (!seen.has(k)) { if (seen.size > 3000) seen.clear(); seen.set(k, spell(k)); } return seen.get(k); };
  const spell = (text) => { if (!re) build(); const t = clean(text), once = (s) => s.replace(re, (_, a, f) => a + (dict.get(flat(f)) ?? f)); return once(once(t)); };   // פעמיים: שני שמות צמודים חולקים את הרווח שביניהם

  // ---- איזו סדרה כתובה בטקסט ----
  const list = (t) => words(t).map(stem), has = (all, part) => { for (let i = 0; i + part.length <= all.length; i++) if (part.every((w, j) => all[i + j] === w)) return i; return -1; };
  const drop = (raw, name) => { const at = has(raw.map(stem), list(name)); return at < 0 ? raw : [...raw.slice(0, at), ...raw.slice(at + words(name).length)]; };
  function find(text) {
    const all = list(norm(text));
    return LIST.find((e) => has(all, list(e.name)) >= 0 && (!e.strict || has(all, list(e.brand)) >= 0)) ?? null;   // סדרות עם חברה כתובות בטבלה לפני החברות
  }
  const join = (...parts) => parts.filter(Boolean).join(' ');
  const named = (e, type = '') => join(type, e.brand, e.name);
  function split(query) {
    const e = find(query); if (!e) return null;
    let rest = drop(words(norm(query)), e.name); if (e.brand) rest = drop(rest, e.brand);
    const heads = e.types.map((t) => stem(words(t)[0])), typed = rest.length > 0 && (heads.some((h) => rest.some((w) => stem(w) === h)) || !!(Sal.words && rest.some((w) => Sal.words.HEADS.has(stem(w)) && !SCENT.has(stem(w)))));
    return { e, rest, typed };
  }
  const SCENT = new Set(['לימון', 'תפוח', 'תפוחים', 'וניל', 'קוקוס', 'לבנדר', 'שקדים', 'דבש', 'ורדים', 'נענע', 'שמן', 'גל', 'קרם'].map(stem));   // ריח או טעם, לא סוג המוצר
  // ליד הסדרה כתובה חברה אחרת ("ז'אוול קרפור"): לא מוסיפים את החברה מהטבלה
  const foreign = (s) => !!s.e.brand && (Sal.labels?.BRANDS ?? []).some((b) => b.name !== s.e.brand && b.name !== s.e.name && has(s.rest.map(stem), list(b.name)) >= 0);
  // השם המלא לחיפוש: סוג, חברה, סדרה. null כשאין מה לתקן
  function full(query) {
    const s = split(query), was = clean(query); let q;
    if (!s) q = norm(query);
    else if (foreign(s)) q = s.typed || s.e.types.length !== 1 ? norm(query) : join(s.e.types[0], s.rest.join(' '), s.e.name);
    else if (s.typed) q = !s.e.brand || has(list(norm(query)), list(s.e.brand)) >= 0 ? norm(query) : join(s.rest.join(' '), named(s.e));
    else q = join(named(s.e, s.e.types.length === 1 ? s.e.types[0] : ''), s.rest.join(' '));
    return key(q) === key(was) ? null : q;
  }
  // כמה סוגים אפשריים, ואף אחד מהם לא נכתב: שאלה, ולא ניחוש
  function rule(query) {
    const s = split(query); if (!s || s.rest.length || s.e.types.length < 2) return null; const name = named(s.e);
    return { word: name, key: key(name), question: `איזה מוצר של ${name}?`, options: s.e.types.map((t) => ({ label: t, query: named(s.e, t) })) };
  }

  // ---- שם לועזי שלא בטבלה: איך הוא נשמע בעברית. ניחוש, ולכן מה שנמצא כך מוצע לאישור בלבד ----
  const SOUND = [['sch', 'ש'], ['sh', 'ש'], ['ch', "צ'"], ['ph', 'פ'], ['th', 'ת'], ['ck', 'ק'], ['qu', 'קוו'], ['oo', 'ו'], ['ou', 'ו'], ['ee', 'י'], ['ea', 'י'], ['ai', 'יי'], ['ay', 'יי'], ['ce', 'ס'], ['ci', 'סי'], ['b', 'ב'], ['c', 'ק'], ['d', 'ד'], ['f', 'פ'], ['g', 'ג'], ['h', 'ה'], ['i', 'י'], ['j', "ג'"], ['k', 'ק'], ['l', 'ל'], ['m', 'מ'], ['n', 'נ'], ['o', 'ו'], ['p', 'פ'], ['q', 'ק'], ['r', 'ר'], ['s', 'ס'], ['t', 'ט'], ['u', 'ו'], ['v', 'ב'], ['w', 'וו'], ['x', 'קס'], ['y', 'י'], ['z', 'ז']];
  function sound(word, open) {
    let s = word.toLowerCase().replace(/[^a-z]/g, '').replace(/([a-z])\1/g, (m, c) => (c === 'e' || c === 'o' ? m : c)).replace(/e$/, ''), out = '';
    while (s) {
      const c = s[0]; if (c === 'a' || c === 'e') { const last = s.length === 1; out += !out ? 'א' : c === 'a' && last ? 'ה' : c === 'a' && open ? 'א' : ''; s = s.slice(1); continue; }
      const [from, to] = SOUND.find(([f]) => s.startsWith(f)) ?? [c, '']; out += (!out && /^[iou]/.test(from) ? 'א' : '') + to; s = s.slice(from.length);
    }
    return out.replace(/[מנפצכ]$/, (c) => ({ מ: 'ם', נ: 'ן', צ: 'ץ', פ: from(word) ? 'ף' : 'פ', כ: 'ך' })[c]);
  }
  const from = (w) => /f+e?$/i.test(w);
  const latin = (w) => /^[a-z][a-z'.&-]{2,}$/i.test(w);
  // מה עוד לנסות כשאף מוצר לא נמצא, מהקרוב לרחוק
  function forms(query) {
    const out = [], add = (q) => { const c = clean(q); if (c && key(c) !== key(query) && !out.some((x) => key(x) === key(c))) out.push(c); };
    const s = split(query), ws = words(norm(query));
    if (s) { const type = s.typed ? s.rest.join(' ') : s.e.types.length === 1 ? s.e.types[0] : ''; add(full(query) ?? query); if (type) { add(join(type, s.e.brand || s.e.name)); add(type); } else add(named(s.e)); if (s.e.brand && !type) add(s.e.brand); }
    else {
      add(ws.join(' '));
      if (ws.some(latin)) { for (const open of [true, false]) add(ws.map((w) => (latin(w) ? sound(w, open) : w)).join(' ')); add(ws.filter((w) => !latin(w)).join(' ')); }
      // שם לא מוכר ליד חברה מוכרת: החברה לבדה
      const b = (Sal.labels?.BRANDS ?? []).find((x) => has(list(ws.join(' ')), list(x.name)) >= 0); if (b && ws.length > words(b.name).length) add(b.name);
    }
    return out.slice(0, 4);
  }
  // בשם של הרשת כתובה הסדרה: החברה כבר ברורה, גם אם לא נכתבה ("ספארק" בלי "סנו")
  function implied(query, product) { const e = find(query); return e?.brand && has(list(product), list(e.name)) >= 0 ? list(e.brand) : []; }
  Sal.ranges = { LIST, norm, find, full, rule, forms, implied, named, sound };
})();
