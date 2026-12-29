// מוצרים מתמונה: מצלמים או בוחרים תמונה, הטלפון מזהה, והמשתמש מאשר שורה שורה. שום דבר לא מחופש לפני "הוספה".
// הזיהוי ב-Sight.java, ההבנה של הכיתוב ב-core/scan.js. התמונה לא יוצאת מהטלפון ולא נשמרת.
(() => {
  const Sal = globalThis.Sal, { h, icon, heading, TICK } = Sal.ui, { parse, asText, amountText } = Sal.parser;
  const CAMERA = 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z';
  const ERROR = { slow: 'הזיהוי לוקח יותר מדי זמן בטלפון הזה, אז עצרתי אותו. הרשימה נשארה כמו שהיא. אפשר לנסות שוב, לכתוב או להקליט.', none: 'לא מצאתי בטלפון אפליקציה מתאימה. אפשר לנסות את האפשרות השנייה.', read: 'לא הצלחתי לפתוח את התמונה. נסו תמונה אחרת.', look: 'הזיהוי נכשל בטלפון הזה. אפשר לכתוב או להקליט במקום.' };
  const products = (n) => (n === 1 ? 'מוצר אחד' : `${n} מוצרים`), PRIVATE = 'התמונה נבדקת בטלפון עצמו. היא לא נשלחת לשום מקום ולא נשמרת ב-Saver.';

  const load = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
  // התמונה אחרי היישור שהקורא מצא, כדי שהכיתוב יוצג ישר
  function upright(img, turn) {
    if (!turn) return img;
    const c = document.createElement('canvas'), x = c.getContext('2d'), side = turn % 2; c.width = side ? img.height : img.width; c.height = side ? img.width : img.height;
    x.translate(c.width / 2, c.height / 2); x.rotate(-turn * Math.PI / 2); x.drawImage(img, -img.width / 2, -img.height / 2); return c;
  }
  function crop(img, [x0, y0, x1, y1]) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), w = (x1 - x0) * img.width, hh = (y1 - y0) * img.height, s = Math.max(w, hh, 8) * 1.06, cx = (x0 + x1) / 2 * img.width, cy = (y0 + y1) / 2 * img.height;
    c.width = c.height = 144; x.fillStyle = '#fff'; x.fillRect(0, 0, 144, 144); x.drawImage(img, cx - s / 2, cy - s / 2, s, s, 0, 0, 144, 144); return c;
  }

  // held: תמונה שחיכתה כי אנדרואיד סגר את האפליקציה בזמן שהמצלמה הייתה פתוחה. rows: שורות מחלון שנסגר בלי להוסיף
  function photo(desk, { held = null, rows = [] } = {}) {
    const cam = Sal.camera; let mode = rows.length ? 'done' : 'ask', message = '', undo = null, alive = true, done = false, turn = 0, shot = null, fault = null, fixed = 0, dropped = 0;
    const title = heading('h2', 'מוצרים מתמונה'), status = h('p', { role: 'status' }), back = h('button', { className: 'link', hidden: true, onclick: () => undo?.() }, 'להחזיר'), trouble = h('button', { className: 'link small', hidden: true, onclick: () => { const f = fault; fault = null; desk.report(f); } }, 'דיווח על תקלה'), list = h('ul', { className: 'heard' }), hint = h('div', { className: 'hints' }), roll = h('div', { className: 'roll' }, hint, list), end = h('div', { className: 'end' });
    const orb = h('span', { className: 'orb', 'aria-hidden': 'true' }, icon(CAMERA, 2.2));
    const close = desk.sheet('מוצרים מתמונה', 'voice photos', () => [h('div', { className: 'top hear' }, orb, h('div', {}, title, status, back, trouble)), roll, end], leave);
    // ליומן נכנסים רק מספרים: לא התמונה, ולא מה שנקרא ממנה
    const shut = () => { if (alive) Sal.log.step('photo', { kind: done ? 'added' : 'closed', count: rows.filter((r) => r.on && r.item).length, left: rows.filter((r) => !r.on).length, fixed, removed: dropped }); alive = false; cam.drop(); };
    function leave() { shut(); const kept = rows; if (!done && kept.some((r) => r.item)) desk.say('המוצרים מהתמונה לא נוספו', () => photo(desk, { rows: kept }), 'להמשיך'); }
    const say = (text, back0 = null) => { message = text; undo = back0; };
    const ready = () => rows.filter((r) => r.on && r.item);

    async function take(fromCamera) {
      if (mode === 'wait' || mode === 'look') return;
      const was = mode, mine = ++turn; mode = 'wait'; fault = null; say(''); draw(); Sal.log.step('photo', { kind: 'start', camera: fromCamera }); const r = await cam.take(fromCamera).catch((e) => ({ error: 'read', why: e })); if (!alive || mine !== turn) return;
      if (r.error) { mode = was; if (r.error === 'cancel') Sal.log.step('photo', { kind: 'cancel' }); else { fault = Sal.log.fault('photo', { kind: r.error === 'none' ? 'camera' : 'read', camera: fromCamera, name: r.name, error: r.why }); say(ERROR[r.error] ?? ERROR.read); } draw(); return; }
      look(r.preview);
    }
    async function look(preview) {
      const mine = ++turn, t0 = Date.now(); let late = 0; mode = 'look'; shot = preview; fault = null; say(''); draw();
      const [img, seen] = await Promise.all([load(preview), Promise.race([cam.look(), new Promise((r) => { late = setTimeout(r, cam.limit ?? 45000, { error: 'slow' }); })]).catch((e) => ({ error: 'look', why: e }))]); clearTimeout(late); if (!alive || mine !== turn) return;
      shot = null; mode = rows.length ? 'done' : 'ask';
      if (seen.error) { if (seen.error === 'slow') cam.drop(); fault = Sal.log.fault('photo', { kind: seen.error === 'slow' ? 'slow' : 'look', name: seen.name, error: seen.why, ms: Date.now() - t0 }); say(ERROR[seen.error] ?? ERROR.look); draw(); return; }
      const found = Sal.scan.scan(seen), up = img && upright(img, seen.turn);
      const fresh = found.map((f) => ({ item: f.query ? { query: f.query, count: f.count > 1 ? f.count : null, size: f.size, group: null } : null, status: f.status, bare: f.query && !f.type, on: f.status === 'sure', pic: up ? crop(up, f.box) : null, edit: !f.query }));
      Sal.log.step('photo', { kind: 'seen', ms: Date.now() - t0, find: seen.ms?.[0], lines: seen.ms?.[1], read: seen.ms?.[2], texts: seen.texts.length, count: fresh.length, sure: fresh.filter((r) => r.on).length, unread: fresh.filter((r) => !r.item).length });
      rows = [...rows, ...fresh]; mode = rows.length ? 'done' : 'ask';
      if (!fresh.length) say('לא מצאתי מוצרים בתמונה. כדאי להתקרב, לצלם את חזית האריזה, ובאור טוב.');
      draw(); title.focus({ preventScroll: true });
    }
    // ביטול באמצע: התמונה נשכחת, הזיהוי נעצר בטלפון, ומה שכבר נמצא בצילום קודם נשאר
    function stop() { turn++; cam.drop(); Sal.log.step('photo', { kind: 'cancel' }); shot = null; mode = rows.length ? 'done' : 'ask'; say('הזיהוי בוטל. הרשימה נשארה כמו שהיא.'); draw(); }
    function finish() { const items = ready().map((r) => r.item); if (!items.length) return; done = true; shut(); close(); desk.addItems(items); }

    // ---- שורה ----
    function save(r) { const [first, ...more] = parse(r.draft ?? ''); if (!first) return; fixed++; Object.assign(r, { item: first, status: 'sure', bare: false, on: true, edit: false, draft: null }); rows = rows.flatMap((x) => (x === r ? [r, ...more.map((item) => ({ item, status: 'sure', on: true, pic: r.pic }))] : [x])); draw(); }
    function gone(r) { const old = rows, name = r.item?.query ?? 'פריט שלא זוהה'; rows = rows.filter((x) => x !== r); dropped++; if (!rows.length) mode = 'ask'; say(`נמחק: ${name}`, () => { dropped--; rows = old; mode = 'done'; say(''); draw(); }); draw(); }
    const more = (r, by) => { const n = (r.item.count ?? 1) + by; if (n < 1) return; r.item = { ...r.item, count: n > 1 ? n : null }; draw(); };
    function row(r, i) {
      const name = r.item?.query ?? 'לא הצלחתי לקרוא', size = r.item?.size && amountText({ size: r.item.size }), sub = !r.item ? 'מה זה? כותבים כאן, או מוחקים' : r.status === 'check' && !r.on ? (r.bare ? (Sal.clarify.ask(name) ? 'איזה מוצר בדיוק? בוחרים אחר כך ברשימה' : 'קראתי רק שם. כדאי להוסיף איזה מוצר זה') : 'לא בטוח. נכון?') : size;
      const pic = r.pic ? h('span', { className: 'thumb shot' }, r.pic) : h('span', { className: 'thumb shot' }, icon(CAMERA, 2));
      const field = r.edit && h('input', { className: 'field', type: 'text', 'data-k': 'e' + i, value: r.draft ?? (r.item ? asText(r.item) : ''), placeholder: 'שם המוצר', 'aria-label': r.item ? `תיקון: ${name}` : 'שם המוצר', enterkeyhint: 'done', autocomplete: 'off', oninput: () => { r.draft = field.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); r.draft = field.value; save(r); } } });
      const open = () => { r.edit = !r.edit; r.draft = null; draw(); if (r.edit) list.querySelector(`[data-k=e${i}]`)?.focus(); }, unsure = r.item && r.status === 'check' && !r.on;
      return h('li', { className: [(!r.item || unsure) && 'odd', !r.on && 'out'].filter(Boolean).join(' ') },
        h('div', { className: 'line' },
          h('button', { className: 'main', role: 'checkbox', disabled: !r.item, 'data-k': 't' + i, 'aria-checked': String(!!r.on), 'aria-label': `${name}${unsure ? ', לא בטוח' : ''}`, onclick: () => { r.on = !r.on; draw(); } }, h('span', { className: r.on ? 'tick on' : 'tick' }, icon(TICK, 4)), pic, h('span', {}, h('span', { className: 'name' }, name), sub && h('span', { className: !r.item || unsure ? 'sub bad' : 'sub' }, sub))),
          r.on && h('div', { className: 'step' }, h('button', { 'data-k': '+' + i, 'aria-label': `עוד ${name}`, onclick: () => more(r, 1) }, '+'), h('b', { 'aria-live': 'polite' }, String(r.item.count ?? 1)), h('button', { 'data-k': '-' + i, 'aria-label': `פחות ${name}`, disabled: (r.item.count ?? 1) < 2, onclick: () => more(r, -1) }, '−')),
          h('button', { className: 'gone', 'data-k': 'x' + i, 'aria-label': `מחיקת ${name}`, onclick: () => gone(r) }, '×')),
        field ? h('div', { className: 'edit' }, field, h('button', { onclick: () => { r.draft = field.value; save(r); } }, 'שמירה'))
          : h('div', { className: 'more' }, unsure && h('button', { className: 'chip', 'data-k': 'y' + i, onclick: () => { r.on = true; draw(); } }, 'כן, נכון'), h('button', { className: 'chip quiet', 'data-k': 'p' + i, onclick: open }, 'תיקון')));
    }

    function draw() {
      if (!alive) return;
      const busy = mode === 'wait' || mode === 'look', n = ready().length, left = rows.filter((r) => !r.on).length, at = [...roll.querySelectorAll('[data-k]'), ...end.querySelectorAll('[data-k]')].find((b) => b === desk.root.activeElement)?.dataset.k;
      const name = mode === 'look' ? 'מזהה מוצרים…' : rows.length && !busy ? 'זה מה שמצאתי' : 'מוצרים מתמונה'; if (title.textContent !== name) title.textContent = name;
      const text = message || (mode === 'look' ? 'זה לוקח כמה שניות.' : rows.length && left ? `מסומן מה שבטוח. ${left === 1 ? 'שורה אחת מחכה' : `${left} שורות מחכות`} לאישור או לתיקון.` : ''); if (status.textContent !== text) status.textContent = text;
      status.hidden = !text; back.hidden = !undo; trouble.hidden = !fault; orb.dataset.on = String(mode === 'look'); list.hidden = busy;
      hint.replaceChildren(...(mode === 'look' && shot ? [h('img', { className: 'taken', src: shot, alt: 'התמונה שצולמה' })] : rows.length || busy ? [] : [h('p', { className: 'hint' }, 'מצלמים מוצר אחד או כמה, עם חזית האריזה למצלמה. אחרי הזיהוי מאשרים או מתקנים כל שורה.')]), ...(busy ? [] : [h('p', { className: 'small soft' }, PRIVATE)]));
      list.replaceChildren(...rows.map(row)); if (rows.length) roll.append(hint); else roll.prepend(hint);
      const B = (k, cls, label, go, off) => h('button', { className: cls, 'data-k': k, disabled: off, onclick: go }, label);
      end.replaceChildren(...(busy ? [B('go', 'go', mode === 'look' ? 'רגע, מזהה…' : 'רגע…', null, true), B('stop', 'alt', 'ביטול', stop)]
        : rows.length ? [B('go', 'go', n ? `הוספת ${products(n)} לרשימה` : 'מסמנים מה להוסיף', finish, !n), h('div', { className: 'pairs' }, B('cam', 'alt', 'עוד צילום', () => take(true)), B('pick', 'alt', 'עוד מהגלריה', () => take(false)))]
          : [B('cam', 'go', 'לצלם', () => take(true)), B('pick', 'alt', 'לבחור תמונה מהגלריה', () => take(false))]));
      if (at) [...roll.querySelectorAll('[data-k]'), ...end.querySelectorAll('[data-k]')].find((b) => b.dataset.k === at && !b.disabled)?.focus({ preventScroll: true });
    }
    draw(); if (held) look(held);
  }
  Object.assign((Sal.screens ??= {}), { photo }); Sal.ui.CAMERA = CAMERA;
})();
