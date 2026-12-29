// שאלות חידוד לפריטים כלליים, וזיכרון הבחירות של המשתמש.
(() => {
  const Sal = globalThis.Sal;
  const { key } = Sal.text;
  // כלל חל רק כשהפריט הוא בדיוק המילה הכללית: "חלב" כן, "חלב 3%" ו"שוקולד חלב" לא.
  const RULES = [
    { word: 'קפה', question: 'איזה קפה?', options: [['נמס', 'קפה נמס'], ['שחור', 'קפה שחור'], ['קפסולות', 'קפסולות קפה']] },
    { word: 'פסטה', question: 'איזו פסטה?', options: [['פנה', 'פסטה פנה'], ['ספגטי', 'פסטה ספגטי'], ['פוזילי', 'פסטה פוזילי']] },
    { word: 'חלב', question: 'איזה חלב?', options: [['1%', 'חלב 1%'], ['3%', 'חלב 3%'], ['נטול לקטוז', 'חלב נטול לקטוז']] },
    { word: 'שמנת', question: 'איזו שמנת?', options: [['מתוקה', 'שמנת מתוקה'], ['לבישול', 'שמנת לבישול'], ['חמוצה', 'שמנת חמוצה']] },
    { word: 'ביצים', question: 'איזה גודל ביצים?', options: [['M', 'ביצים M'], ['L', 'ביצים L'], ['XL', 'ביצים XL']] },
    { word: 'גבינה', question: 'איזו גבינה?', options: [['צהובה', 'גבינה צהובה'], ['לבנה', 'גבינה לבנה'], ['קוטג\'', 'קוטג\''], ['בולגרית', 'גבינה בולגרית']] }
  ].map((r) => ({ ...r, key: key(r.word), options: r.options.map(([label, query]) => ({ label, query })) }));

  const ask = (query) => RULES.find((r) => r.key === key(query)) ?? Sal.ranges?.rule(query) ?? null;

  // מילים שאנשים כותבים והחנויות לא מכירות
  const ALIAS = Object.fromEntries([['גמבה', 'פלפל אדום'], ['תפוד', 'תפוח אדמה'], ['תפודים', 'תפוח אדמה'], ['נס קפה', 'קפה נמס'], ['שמנת להקצפה', 'שמנת מתוקה'], ['שמן צמחי', 'שמן קנולה'], ['כרפס', 'סלרי'], ['קוואקר', 'שיבולת שועל'], ['מלפפון חמוץ', 'מלפפון במלח']].map(([a, b]) => [key(a), b]));
  const alias = (query) => ALIAS[key(query)] ?? Sal.ranges?.full(query) ?? null;   // "javel" הוא אקונומיקה סנו ג'אבל

  // זיכרון: מפתח הפריט -> { code, query }. גרסה 0.1.0 שמרה רק מחרוזת של קוד.
  // מ-0.8.0 נשמרים גם name, brand, unit, method ו-price, כדי למצוא תחליף ולזהות התייקרות גם כשהמוצר נעלם מהתוצאות. מ-0.11.0 גם barcode.
  // מ-0.11.3 גם המדף (produce, shelved), ו-own: המשתמש בחר את המוצר בעצמו, ולא האפליקציה. מ-0.12.1 גם kept: נשאל אם זה עדיין מה שביקש, וענה שכן.
  const DETAILS = ['name', 'brand', 'unit', 'method', 'price', 'barcode', 'produce', 'shelved', 'own', 'kept'];
  function recall(mem, query) {
    const v = mem?.[key(query)];
    if (!v) return null;
    return typeof v === 'string' ? { code: v, query } : { ...details(v), code: v.code ?? null, query: v.query || query };
  }
  const details = (p) => Object.fromEntries(DETAILS.filter((k) => p?.[k] != null && p[k] !== false).map((k) => [k, p[k]]));
  const remember = (mem, query, code, search = query, product = null, own = false) => { const was = mem[key(query)], again = was?.code === code, mine = own || (was?.own && again); mem[key(query)] = { ...details(product), ...(mine && { own: true }), ...(again && was.kept && { kept: true }), code: code ?? null, query: search }; return mem; };
  Sal.clarify = { ask, alias, recall, remember };
})();
