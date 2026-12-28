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
  const same = (a, b) => {
    if (a === b) return true;
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    return s.length >= 3 && l.length - s.length === 1 && l.startsWith(s) && !/\d/.test(l);
  };
  Sal.text = { clean, stem, words, same, key: (s) => words(s).map(stem).join(' ') };
})();
