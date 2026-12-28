// כל הרשתות שמוצגות בממשק. רשת הופכת לפעילה כשנטען המתאם שלה (Sal.chains.<id>).
// trial: בניסיון. כבויה עד שמדליקים אותה בהגדרות, ולא מוצעת בשום מקום אחר.
(() => {
  const Sal = globalThis.Sal;
  Sal.chains ??= {};
  Sal.registry = [
    { id: 'shufersal', name: 'שופרסל' },
    { id: 'ramilevy', name: 'רמי לוי' },
    { id: 'carrefour', name: 'קרפור', trial: true, min: 200, facts: 'מינימום הזמנה 200 ₪, משלוח 35.90 ₪. נבדק באתר בדצמבר 2026.' },
    { id: 'yochananof', name: 'יוחננוף' },
    { id: 'tivtaam', name: 'טיב טעם' },
    { id: 'keshet', name: 'קשת טעמים' }
  ].map((c) => ({ ...c, get ready() { return !!Sal.chains[c.id]; } }));
})();
