// כל הרשתות שמוצגות בממשק. רשת הופכת לפעילה כשנטען המתאם שלה (Sal.chains.<id>).
// trial: בניסיון. כבויה עד שמדליקים אותה בהגדרות, ולא מוצעת בשום מקום אחר.
(() => {
  const Sal = globalThis.Sal;
  Sal.chains ??= {};
  Sal.registry = [
    { id: 'shufersal', name: 'שופרסל', home: 'https://www.shufersal.co.il/online/he/' },
    { id: 'ramilevy', name: 'רמי לוי', home: 'https://www.rami-levy.co.il/he' },
    { id: 'carrefour', name: 'קרפור', trial: true, minimum: 200, delivery: 35.9, home: 'https://www.carrefour.co.il/', facts: 'מינימום הזמנה 200 ₪, משלוח 35.90 ₪. נבדק באתר בדצמבר 2026.' },
    { id: 'yochananof', name: 'יוחננוף' },
    { id: 'tivtaam', name: 'טיב טעם' },
    { id: 'keshet', name: 'קשת טעמים' }
  ].map((c) => ({ ...c, get ready() { return !!Sal.chains[c.id]; } }));
})();
