// מסך ההגדרות. כל שינוי נשמר מיד, ואין כפתור "שמירה". desk הוא הגשר ל-panel.js.
(() => {
  const Sal = globalThis.Sal, { h, icon, heading, TICK } = Sal.ui, BACK = 'M9 5l7 7-7 7', UP = 'M12 19V5M6 11l6-6 6 6';
  const LIKES = [['mehadrin', 'כשר למהדרין'], ['organic', 'אורגני'], ['whole', 'מקמח מלא'], ['sugarfree', 'בלי סוכר'], ['nohot', 'בלי חריף']];

  function settings(desk) {
    const body = h('main', { className: 'roll list setup' }), leave = () => { desk.home(); return true; };
    desk.view('settings', h('div', { className: 'screen' }, h('header', { className: 'head' }, h('div', { className: 'bar' }, h('button', { className: 'round', 'aria-label': 'חזרה לרשימה', onclick: leave }, icon(BACK)), heading('h1', 'הגדרות'))), body));
    Sal.back = leave;
    const note = h('p', { className: 'note', role: 'status', hidden: true }); let timer = null;
    // הודעה קצרה בתחתית, עם ביטול כשאפשר
    function tell(text, undo, label = 'ביטול') {
      clearTimeout(timer); note.hidden = false; note.replaceChildren(h('span', {}, text), ...(undo ? [h('button', { onclick: () => { note.hidden = true; undo(); draw(); } }, label)] : [])); timer = setTimeout(() => { note.hidden = true; }, 7000);
    }
    body.parentNode.append(note);
    const chip = (label, on, go, k) => h('button', { className: 'chip', 'data-k': k, 'aria-pressed': String(on), onclick: () => { go(); draw(); } }, label);
    const part = (title, ...kids) => h('section', { 'aria-label': title }, h('h2', {}, title), ...kids);
    const text = (id, label, value, placeholder, save, hint) => h('div', { className: 'pair' }, h('label', { htmlFor: id }, label), h('input', { id, 'data-k': id, className: 'field', type: 'text', value, placeholder, autocomplete: 'off', enterkeyhint: 'done', onchange: (e) => save(e.target.value), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }), hint && h('p', { className: 'small soft' }, hint));

    function stores() {
      const on = desk.ids, off = desk.ready().filter((id) => !on.includes(id)), name = (id) => desk.chain(id).name;
      const row = (id, i) => h('li', { className: 'shop' },
        h('button', { className: 'ing', role: 'checkbox', 'data-k': 's' + id, 'aria-checked': String(i >= 0), onclick: () => {
          if (i >= 0 && on.length === 1) { tell('צריך להשאיר לפחות רשת אחת.'); return; }
          desk.setStores(i >= 0 ? on.filter((x) => x !== id) : [...on, id], false); draw();
        } }, h('span', { className: 'tick' }, icon(TICK, 4)), h('div', {}, h('span', { className: 'name' }, name(id)), h('span', { className: 'sub' }, desk.shopInfo(id).trial ? (i < 0 ? 'בניסיון, וכבויה. אפשר להדליק ולהשוות גם שם' : 'בניסיון. אם משהו לא עובד, אפשר לדווח כאן למטה') : i < 0 ? 'לא משווים שם' : i === 0 && on.length > 1 ? 'ברירת המחדל: נבחרת כשפותחים את האפליקציה' : 'מחפשים ומשווים שם'), desk.shopInfo(id).facts && h('span', { className: 'sub' }, desk.shopInfo(id).facts))),
        i > 0 && h('button', { className: 'round up', 'data-k': 'u' + id, 'aria-label': `להעלות את ${name(id)} בסדר`, onclick: () => { const l = [...on]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; desk.setStores(l, true); draw(); } }, icon(UP)));
      return part('רשתות', h('ul', {}, on.map(row), off.map((id) => row(id, -1))));
    }
    const said = h('p', { className: 'small soft' });
    function speech() {
      if (!Sal.voice) return null;
      const { LANGS, where } = Sal.voiceInfo, now = LANGS[desk.prefs.voice] ? desk.prefs.voice : 'he-IL';
      Sal.voice.info(now).then((i) => { said.textContent = i?.available ? where(i) : 'בטלפון הזה אין שירות לזיהוי דיבור.'; }, (e) => Sal.log.fault('speech', { error: e, quiet: true }));
      return part('הקלטת רשימה', h('p', { className: 'lead' }, 'באיזו שפה מקליטים:'), h('div', { className: 'more', role: 'group', 'aria-label': 'שפת ההקלטה' }, Object.entries(LANGS).map(([id, label]) => chip(label, id === now, () => desk.setPrefs({ voice: id }, false), 'v' + id))),
        now !== 'he-IL' && h('p', { className: 'small soft' }, 'שמות המוצרים באתרים כתובים בעברית, ולכן באנגלית כל שורה נבדקת לפני החיפוש.'), said);
    }
    function accounts() {
      const list = desk.ready().filter((id) => desk.chain(id).logout); if (!list.length) return null;
      return part('חשבונות', h('p', { className: 'small soft' }, 'הכניסה היא לאתר של הרשת, והסיסמה לא נשמרת כאן.'), ...list.map((id) => {
        const shop = desk.chain(id), b = h('button', { className: 'alt', 'data-k': 'o' + id, onclick: async () => {
          b.disabled = true; b.textContent = `בודק את החשבון ב${shop.name}…`;
          let said, fault = null; try { said = !(await shop.loggedIn()) ? `לא מחוברים לחשבון ב${shop.name}.` : (await shop.logout()) ? `יצאתם מהחשבון ב${shop.name}.` : ((fault = Sal.log.fault('logout', { kind: 'failed-out', store: id })), `לא הצלחתי לצאת. אפשר לצאת באתר של ${shop.name}.`); } catch (e) { said = e.message; fault = Sal.log.fault('logout', { store: id, error: e }); }
          b.disabled = false; b.textContent = `יציאה מהחשבון ב${shop.name}`; if (b.isConnected) tell(said, fault && (() => desk.report(fault)), 'דיווח');
        } }, `יציאה מהחשבון ב${shop.name}`); return b;
      }));
    }
    function taste() {
      const p = desk.prefs;
      return part('איך לבחור מוצר',
        h('div', { className: 'more', role: 'group', 'aria-label': 'שיטת הבחירה' }, chip('המתאים ביותר', !desk.cheapest, () => desk.setCheap(false), 'fit'), chip('הכי זול ליחידה', desk.cheapest, () => desk.setCheap(true), 'cheap')),
        h('p', { className: 'lead' }, 'להעדיף, כשיש:'), h('div', { className: 'more', role: 'group', 'aria-label': 'העדפות' }, LIKES.map(([id, label]) => chip(label, !!p[id], () => desk.setPrefs({ [id]: !p[id] }), 'l' + id))),
        text('brands', 'חברות שאני מעדיף', p.brands ?? '', 'למשל תנובה, אסם', (v) => desk.setPrefs({ brands: v.trim() })),
        text('avoid', 'לא לבחור לבד מוצר שכתוב בו', p.avoid ?? '', 'למשל סויה, קפוא', (v) => desk.setPrefs({ avoid: v.trim() })),
        h('p', { className: 'small soft' }, 'נבדק רק לפי שם המוצר והתיאור שהרשת כותבת. זו לא בדיקת כשרות או אלרגנים. מוצר שכבר בחרתם נשאר.'));
    }
    function before() {
      const rule = desk.prefs.policy ?? null;
      return part('לפני שממלאים סל',
        h('button', { className: 'ing', role: 'checkbox', 'data-k': 'all', 'aria-checked': String(!!desk.prefs.all), onclick: () => { desk.setPrefs({ all: !desk.prefs.all }, false); draw(); } }, h('span', { className: 'tick' }, icon(TICK, 4)), h('div', {}, h('span', { className: 'name' }, 'לעבור על כל המוצרים'), h('span', { className: 'sub' }, desk.prefs.all ? 'גם מה שברור יוצג לאישור' : 'עכשיו מוצג רק מה שצריך החלטה'))),
        h('p', { className: 'lead' }, 'כשמוצר קבוע אזל:'), h('div', { className: 'more', role: 'group', 'aria-label': 'כשמוצר קבוע אזל' }, Sal.review.POLICIES.map(([id, label]) => chip(label, Sal.review.has(rule, id), () => desk.setPrefs({ policy: Sal.review.toggle(rule, id) }), 'p' + id))),
        h('p', { className: 'small soft' }, 'לכל מוצר אפשר לקבוע אחרת, ב"אם אזל" בשורה שלו.'));
    }
    const known = h('span'), forgetBtn = h('button', { className: 'alt', 'data-k': 'forget', onclick: async () => { const undo = await desk.forget(); draw(); tell('הבחירות ששמרתי נמחקו.', undo); } }, 'לשכוח את הבחירות שלי', known);
    const data = () => part('הזיכרון שלי', forgetBtn, h('button', { className: 'alt', 'data-k': 'clear', disabled: !desk.items.length, onclick: () => { const undo = desk.clearList(); draw(); tell('הרשימה נמחקה.', undo); } }, 'למחוק את הרשימה'),
      h('button', { className: 'alt bad', 'data-k': 'wipe', onclick: ask }, 'למחוק את כל הנתונים'), h('p', { className: 'small soft' }, 'הכול נשמר רק במכשיר הזה.'));
    function ask() {
      desk.sheet('מחיקת כל הנתונים', 'talk', (close) => [h('div', { className: 'top' }, heading('h2', 'למחוק הכול?'), h('p', {}, 'הרשימה, הקנייה הקודמת, הבחירות, ההגדרות ויומן התקלות יימחקו מהמכשיר, ואי אפשר לשחזר אותן.'), h('p', { className: 'small' }, 'הסל באתרי הרשתות והכניסה לחשבונות לא ישתנו.')),
        h('div', { className: 'end' }, h('button', { className: 'go', onclick: () => { close(); desk.wipe(); } }, 'למחוק הכול'), h('button', { className: 'alt', onclick: close }, 'לא עכשיו'))]);
    }
    function trouble() {
      const n = Sal.log.count;
      return part('משהו לא עבד?', h('button', { className: 'alt', 'data-k': 'report', onclick: () => desk.report() }, 'דיווח על תקלה'), h('button', { className: 'alt', 'data-k': 'log', onclick: () => Sal.screens.log(desk) }, `יומן התקלות${n ? ` (${n})` : ''}`),
        h('p', { className: 'small soft' }, 'תקלות נרשמות לבד, רק במכשיר הזה. הן יוצאות מכאן רק אם תשתפו דיווח.'));
    }
    function draw() {
      if (!body.isConnected) return;
      const at = body.contains(desk.root.activeElement) ? desk.root.activeElement.dataset.k : null, top = body.scrollTop;
      body.replaceChildren(...[part('מידע ועזרה', h('button',{className:'alt',onclick:desk.help},'עזרה, פרטיות ותנאי שימוש'), h('button',{className:'alt','aria-pressed':String(desk.prefs.remember !== false),onclick:()=>{desk.setPrefs({remember:desk.prefs.remember===false});draw();}},desk.prefs.remember===false?'זיכרון בחירות כבוי':'זיכרון בחירות פעיל')), stores(), taste(), before(), speech(), part('איך לקרוא לי', text('who', 'השם שיופיע באפליקציה', desk.name, 'לא חובה', desk.setName)), accounts(), trouble(), data(), h('p', { className: 'small soft mid' }, `Saver ${Sal.version}`)].filter(Boolean));
      body.scrollTop = top; if (at) [...body.querySelectorAll('[data-k]')].find((b) => b.dataset.k === at)?.focus({ preventScroll: true });
      desk.countMemory().then((n) => { known.textContent = n ? ` (${n})` : ''; forgetBtn.disabled = !n; });
    }
    draw();
  }
  (Sal.screens ??= {}).settings = settings;
})();
