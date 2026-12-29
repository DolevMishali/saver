// מה Saver עצמו הכניס לסל של כל רשת. בלי זה, מוצר שהוחלף או הוסר מהרשימה נשאר בסל באתר ואף אחד לא יודע.
// פונקציות טהורות על ספר של רשת אחת: { קוד: { name, q, method, qty, had, at, sure, there, gone, seen } }. panel.js שומר אותו במפתח cart:<רשת>.
// sure: האתר אישר שנכנס. בלי sure: שלחנו, והאפליקציה נסגרה או שהאתר לא ענה. had: כמה היה בסל לפנינו, של המשתמש. there: הכמות בקריאה האחרונה של הסל. gone: מתי ראינו שהמשתמש הסיר אותו שם.
// הספר יודע מה, כמה, ומה היה קודם, ולכן אפשר יהיה להוסיף הסרה מהסל בלי לשנות אותו. היום רק אומרים, ולא מסירים.
(() => {
  const Sal = globalThis.Sal, HOUR = 36e5, FRESH = 3 * HOUR, KEEP = 14 * 24 * HOUR;
  const same = (a, b) => Math.abs(a - b) < .001;
  const recent = (x, now = Date.now()) => now - (x.gone || x.at) < FRESH;

  // לפני השליחה, כדי שסגירה באמצע לא תשאיר מוצר בלי שאף אחד יודע. מחזיר איך לבטל אם האתר סירב.
  function begin(book, r, had = null, now = Date.now()) {
    const code = r.pick.code, old = book[code], mine = old && !old.gone;
    book[code] = { name: r.pick.name, q: r.search ?? r.item.query, method: r.method, qty: r.qty, had: mine ? old.had : had, at: now, sure: false };
    return () => { if (old) book[code] = old; else delete book[code]; };
  }
  function done(book, code, qty) { const x = book[code]; if (x) Object.assign(x, { sure: true, there: null, qty: qty ?? x.qty }); }

  const prune = (book, now = Date.now()) => { for (const [code, x] of Object.entries(book)) if (now - x.at > KEEP) delete book[code]; return book; };

  // הסל כפי שהאתר מראה אותו עכשיו (קוד -> כמות). מה שחסר, המשתמש הסיר. חסר הכול: הזמינו או רוקנו, וזה סל חדש.
  function see(book, cart, now = Date.now()) {
    prune(book, now);
    const live = Object.entries(book).filter(([, x]) => !x.gone), here = live.filter(([c]) => cart.has(c));
    if (live.some(([, x]) => x.sure) && !here.length) { for (const c of Object.keys(book)) delete book[c]; return { fresh: true }; }
    for (const [code, x] of Object.entries(book)) {
      const n = cart.get(code) ?? null;
      if (x.gone) { if (n != null) delete book[code]; continue; }          // הוא חזר לסל בלי שהוספנו: זה של המשתמש
      if (n == null) { if (x.sure) { x.gone = now; x.there = null; } else delete book[code]; continue; }
      if (!x.sure && x.had != null && same(n, x.had) && !same(n, x.qty)) { delete book[code]; continue; }   // נשאר כמו שהיה לפנינו: השליחה לא הגיעה
      Object.assign(x, { sure: true, there: n, seen: now });
    }
    return { fresh: false };
  }

  // ניסינו לקרוא את הסל ולא הצלחנו: מה שראינו קודם כבר לא נחשב ידוע
  const unread = (book) => { for (const x of Object.values(book)) x.there = null; };

  // הרישום של המוצר שבשורה, אם הוא עדיין שלנו
  const mine = (book, r) => { const x = r?.pick && book?.[r.pick.code]; return x && !x.gone ? x : null; };
  const asked = (x, r) => !!x && x.method === r.method && same(x.qty, r.qty);
  // כבר בסל, ואין מה לשלוח. known: הסל נקרא עכשיו. בלי קריאה סומכים על הרישום לשלוש שעות.
  const inside = (book, r, known = false) => { const x = mine(book, r); return !!x?.sure && asked(x, r) && (known || recent(x)); };
  // המשתמש הסיר אותו באתר, והרשימה לא השתנתה מאז: לא מחזירים בלי שביקשו
  const removed = (book, r) => { const x = r?.pick && book?.[r.pick.code]; return !!x?.gone && asked(x, r) && recent(x); };

  // מה שהכנסנו וכבר לא ברשימה. wanted: הקודים שעדיין ברשימה. מה שלא נקרא מהסל נאמר רק בשעות הקרובות.
  // all: גם מה שישן ועוד לא נקרא, כדי לדעת שכדאי לקרוא את הסל.
  const left = (book, wanted, all = false) => Object.entries(book ?? {}).filter(([c, x]) => !x.gone && !wanted.has(c) && (all || recent(x) || (x.there != null && recent({ at: x.seen })))).map(([code, x]) => ({ code, ...x, qty: x.there ?? x.qty, known: x.there != null }));
  Sal.ledger = { begin, done, prune, see, unread, mine, inside, removed, left, same, recent };
})();
