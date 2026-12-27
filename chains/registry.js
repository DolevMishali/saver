// כל הרשתות שמוצגות בממשק. רשת הופכת לפעילה כשנטען המתאם שלה (Sal.chains.<id>).
(() => {
  const Sal = globalThis.Sal;
  Sal.chains ??= {};
  Sal.registry = [
    { id: 'shufersal', name: 'שופרסל' },
    { id: 'ramilevy', name: 'רמי לוי' },
    { id: 'yochananof', name: 'יוחננוף' },
    { id: 'osherad', name: 'אושר עד' },
    { id: 'tivtaam', name: 'טיב טעם' },
    { id: 'keshet', name: 'קשת טעמים' }
  ].map((c) => ({ ...c, get ready() { return !!Sal.chains[c.id]; } }));
})();
