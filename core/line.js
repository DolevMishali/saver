// כמה יש בשורה וכמה זה עולה, במספר ובמילים. row: שורה של פריט ברשת אחת (engines/match.js).
(() => {
  const Sal = globalThis.Sal, { packPrice } = Sal.matcher;
  const money = (n) => `${n.toFixed(2)} ₪`;
  const near = (v, about) => (about ? 'כ-' : '') + money(v);
  const kg = (r) => r.method === 'BY_WEIGHT';
  const weight = (q) => (q < 1 ? `${Math.round(q * 1000)} גרם` : `${q} ק"ג`);
  const amount = (r) => (kg(r) ? weight(r.qty) : String(r.qty));
  const about = (r) => !kg(r) && r.pick.method !== 'BY_UNIT';   // נשקל בחנות, ולכן המחיר משוער
  function cost(r) {
    const p = r.pick;
    if (p?.price == null) return null;
    if (kg(r) || p.method === 'BY_UNIT') return Sal.basket.line(r);
    return packPrice(p) != null && r.method === p.method ? packPrice(p) * r.qty : null;
  }
  function costText(r) {
    const c = cost(r);
    if (c != null) return near(c, about(r));
    return r.pick.price == null ? '' : `${money(r.pick.price)} לק"ג`;
  }
  Sal.line = { money, near, kg, weight, amount, about, cost, costText };
})();
