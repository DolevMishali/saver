// אותו מוצר בכל הרשתות: מכל האפשרויות שהחיפוש מצא, איזה ברקוד לבחור לפריט, ובאילו שורות מותר לגעת.
// פונקציות טהורות. panel.js מביא את השורות, מחפש ברשת מוצר שחסר, ומחיל את התוצאה.
(() => {
  const Sal = globalThis.Sal, { certain } = Sal.review;
  const SLACK = 10;   // כמה נקודות דירוג מותר לוותר כדי להגיע לאותו מוצר
  // כמה הוסיפו בשם מעבר למה שביקשו, בלי חברה, מידות ומילים ריקות. "סוכר" לא יוחלף ב"סוכר גולדן קלאסי" רק כי יש אותו בכל הרשתות.
  const { words, stem, same } = Sal.text, UNIT = new Set(['גרם', 'גר', 'ג', 'ק"ג', 'קג', 'ליטר', 'ל', 'מ"ל', 'מל', 'יחידות', 'יח'].map(stem));
  const added = (r, o) => { const q = words(r.item.query).map(stem), brand = words(o.brand).map(stem); return words(o.name).map(stem).filter((w) => !/^\d/.test(w) && !UNIT.has(w) && !Sal.matcher.FILLER.has(w) && !q.some((t) => same(t, w)) && !brand.some((t) => same(t, w))).length; };
  // מה שהמשתמש בחר, מה שזכור מהפעם הקודמת ומה ששינו בו כמות לא מוחלף אף פעם
  const mine = (r) => !!(r?.pick && (r.chosen || r.learned || r.touched));
  // אזל, תחליף, דילוג ושגיאה: שם מחליטה המדיניות של הפריט, לא הברקוד
  const closed = (r) => !r || r.busy || r.skip || r.only || r.usual || r.substitute || (r.error && !r.pick);
  const free = (r) => !closed(r) && !mine(r);
  const good = (r, o) => { const top = r.pick; return o.inStock && (o === top || (o.sure && (!top || (o.special === top.special && !o.shun && o.liked >= top.liked && top.score - o.score <= SLACK && added(r, o) <= added(r, top) + 1)))); };

  // מחזיר ברקודים לפי סדר עדיפות. rows: שורות הפריט, לפי רשת.
  function targets(rows) {
    if (rows.filter(Boolean).length < 2 || !rows.some(free)) return [];
    const held = rows.filter((r) => !closed(r) && mine(r) && r.pick.inStock).map((r) => r.pick.barcode).filter(Boolean);
    if (rows.some((r) => !closed(r) && mine(r))) return [...new Set(held)];   // יש בחירה של המשתמש: משווים אליה, או לא נוגעים
    const all = new Map();
    for (const r of rows) if (!closed(r) && r.pick && certain(r)) for (const o of r.options) if (o.barcode && good(r, o)) {
      const x = all.get(o.barcode) ?? { barcode: o.barcode, shops: 0, loss: 0 }; x.shops++; x.loss += r.pick.score - o.score; all.set(o.barcode, x);
    }
    return [...all.values()].sort((a, b) => b.shops - a.shops || a.loss - b.loss).map((x) => x.barcode);
  }
  const has = (r, barcode) => r.options.find((o) => o.barcode === barcode) ?? null;
  // האם מותר לשורה הזו לעבור למוצר p. held: הברקוד בא מבחירה של המשתמש ברשת אחרת, ולכן מספיק שהוא במלאי.
  const takes = (r, p, held) => free(r) && !!p?.inStock && (held || good(r, p));
  // מה נבחר עכשיו בכל הרשתות, כמפתח אחד: כשהוא משתנה, תשובה קודמת על השורה כבר לא נכונה
  const signature = (rows) => rows.map((r) => r?.pick?.code).join('|');
  Sal.align = { targets, has, takes, mine, free, closed, added, signature };
})();
