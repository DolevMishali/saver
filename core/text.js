// נרמול עברית: מאפשר להשוות "עגבנייה" ל"עגבניות" ול"עגבניה".
(() => {
  const Sal = (globalThis.Sal ??= {});
  const FINALS = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ' };
  const SUFFIXES = ['יות', 'ות', 'ים', 'יה', 'ה', 'י'];
  const KEEP = new Set(['סוכריות', 'עוגיות', 'סוכריה', 'עוגיה']);   // גיזום היה מאחד אותן עם סוכר/עוגה

  const clean = (s) => String(s ?? '')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[״“”]/g, '"').replace(/[׳’‘]/g, "'")
    .replace(/\s+/g, ' ').trim();
  const stem = (w) => {
    let t = w.replace(/["']/g, '').replace(/יי/g, 'י');
    if (KEEP.has(t)) return t.replace(/[םןץףך]/g, (c) => FINALS[c]);
    for (const s of SUFFIXES) {
      if (t.endsWith(s) && t.length - s.length >= 3) { t = t.slice(0, -s.length); break; }
    }
    return t.replace(/[םןץףך]/g, (c) => FINALS[c]);
  };
  const words = (s) => clean(s).toLowerCase().split(/[^\u05D0-\u05EAa-z0-9%.'"]+/).filter((w) => /[\u05D0-\u05EAa-z0-9]/.test(w));
  // אותה מילה בכתיב אחר: י' או ו' אחת יותר, באמצע המילה. "פטרוזיליה" ו"פטרוזליה".
  // letters: כמה עיצורים לפחות. בחמישה זו תמיד אותה מילה. בארבעה יש גם מילים שונות ("מטבוחה" ו"מטבח"), ולכן צריך עוד סימן. בשלושה זה כבר ניחוש ("שמן" ו"שומן").
  function respelled(a, b, letters = 5) {
    const [s, l] = a.length < b.length ? [a, b] : [b, a];
    if (l.length - s.length !== 1 || !/^[א-ת]+$/.test(l) || s.slice(1, -1).replace(/[יו]/g, '').length + 2 < letters) return false;
    for (let i = 1; i < l.length - 1; i++) if ((l[i] === 'י' || l[i] === 'ו') && l.slice(0, i) + l.slice(i + 1) === s) return true;
    return false;
  }
  const same = (a, b) => {
    if (a === b || respelled(a, b)) return true;
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    return s.length >= 3 && l.length - s.length === 1 && l.startsWith(s) && !/\d/.test(l);
  };
  Sal.text = { clean, stem, words, same, respelled, key: (s) => words(s).map(stem).join(' ') };
})();
