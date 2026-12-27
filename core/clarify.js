// שאלות חידוד לפריטים כלליים, וזיכרון הבחירות של המשתמש.
(() => {
  const Sal = globalThis.Sal;
  const { key } = Sal.text;
  // כלל חל רק כשהפריט הוא בדיוק המילה הכללית: "חלב" כן, "חלב 3%" ו"שוקולד חלב" לא.
  const RULES = [
    { word: 'חלב', question: 'איזה חלב?', options: [['1%', 'חלב 1%'], ['3%', 'חלב 3%'], ['נטול לקטוז', 'חלב נטול לקטוז']] },
    { word: 'שמנת', question: 'איזו שמנת?', options: [['מתוקה', 'שמנת מתוקה'], ['לבישול', 'שמנת לבישול'], ['חמוצה', 'שמנת חמוצה']] },
    { word: 'ביצים', question: 'איזה גודל ביצים?', options: [['M', 'ביצים M'], ['L', 'ביצים L'], ['XL', 'ביצים XL']] },
    { word: 'גבינה', question: 'איזו גבינה?', options: [['צהובה', 'גבינה צהובה'], ['לבנה', 'גבינה לבנה'], ['קוטג\'', 'קוטג\''], ['בולגרית', 'גבינה בולגרית']] }
  ].map((r) => ({ ...r, key: key(r.word), options: r.options.map(([label, query]) => ({ label, query })) }));

  const ask = (query) => RULES.find((r) => r.key === key(query)) ?? null;

  // זיכרון: מפתח הפריט -> { code, query }. גרסה 0.1.0 שמרה רק מחרוזת של קוד.
  function recall(mem, query) {
    const v = mem?.[key(query)];
    if (!v) return null;
    return typeof v === 'string' ? { code: v, query } : { code: v.code ?? null, query: v.query || query };
  }
  const remember = (mem, query, code, search = query) => { mem[key(query)] = { code: code ?? null, query: search }; return mem; };
  Sal.clarify = { ask, recall, remember };
})();
