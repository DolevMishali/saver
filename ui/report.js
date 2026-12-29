// יומן התקלות והדיווח. הדיווח הוא טקסט אחד: מה שמוצג כאן הוא בדיוק מה שמשותף, והמשתמש בוחר לאן.
// מה נרשם ומה לא: core/log.js. desk הוא הגשר ל-panel.js.
(() => {
  const Sal = globalThis.Sal, { h, icon, heading, TICK } = Sal.ui, BACK = 'M9 5l7 7-7 7';
  const HERE = () => (Sal.native ? 'בטלפון הזה' : 'במחשב הזה');
  let draft = '';   // מה שכבר נכתב לא הולך לאיבוד כשהחלון נסגר בטעות

  // focus: { title, lines } של המסך שממנו דיווחו. בלי זה מוצעים החישובים האחרונים שנשמרו, ולא מסומנים
  function report(desk, about = null, then = null, focus = null) {
    const L = Sal.log, on = { items: true, list: false, speech: false, focus: !!focus }, many = desk.items.length, saved = focus ? [] : L.marks, trace = focus?.lines ?? saved.flatMap((m, i) => [...(i ? [''] : []), `נשמר ב-${L.when(m.t)}`, ...m.lines]);
    const preview = h('pre', { className: 'preview', tabIndex: 0, role: 'region', 'aria-label': 'הטקסט שישותף' }), told = h('p', { className: 'small', role: 'status', hidden: true }), boxes = h('div', {});
    const field = h('textarea', { id: 'rep', className: 'field', value: draft, placeholder: 'למשל: ביקשתי שני חלב ונכנס אחד', oninput: () => { draft = field.value; draw(); } });
    function info() {
      const w = globalThis.innerWidth, one = (id) => desk.chain(id).name;
      return { 'רשתות': desk.ids.map((id) => one(id) + (id === desk.cur && desk.ids.length > 1 ? ' (נבחרה)' : '')).join(', '), 'מסך': `${w}x${globalThis.innerHeight}, כתב ${desk.size()}`, 'ברשימה': many ? (many === 1 ? 'מוצר אחד' : `${many} מוצרים`) : 'ריקה', 'אינטרנט': navigator.onLine === false ? 'אין' : null };
    }
    function draw() { preview.textContent = L.report({ text: draft, about, ...on, focus: on.focus ? trace : null, list: on.list ? desk.items.map((e) => desk.asText(e.item)) : null, info: info() }); }
    const box = (k, title, sub) => { const b = h('button', { className: 'ing', role: 'checkbox', 'aria-checked': String(on[k]), onclick: () => { on[k] = !on[k]; b.setAttribute('aria-checked', String(on[k])); draw(); } }, h('span', { className: 'tick' }, icon(TICK, 4)), h('div', {}, h('span', { className: 'name' }, title), h('span', { className: 'sub' }, sub))); return b; };
    // נבנה אחרי שהחלון הקודם נסגר: חלון ההקלטה כותב ליומן את מה שנשמע כשהוא נסגר
    const choices = () => boxes.append(...[trace.length > 0 && box('focus', focus?.title ?? 'ההשוואה והמילוי האחרונים', 'מוצרים ומחירים שהרשתות החזירו, מה נבחר ולמה, ואיך חושב הסכום'), L.faults.some((f) => f.items?.length) && box('items', 'שמות המוצרים שבתקלות', 'עוזר להבין מה לא נמצא או לא נכנס'), many > 0 && box('list', 'כל רשימת הקניות', many === 1 ? 'מוצר אחד' : `${many} מוצרים`), L.heard.length > 0 && box('speech', 'מה נשמע בהקלטות האחרונות', 'הטקסט בלבד. כולל דיבור שלא נכנס לרשימה')].filter(Boolean));
    const say = (text) => { told.hidden = false; told.textContent = text; };
    async function copy() { try { await (Sal.copy ?? ((t) => navigator.clipboard.writeText(t)))(preview.textContent); say('הדיווח הועתק. אפשר להדביק אותו בכל שיחה.'); L.step('app', { kind: 'copied' }); } catch { say('ההעתקה לא הצליחה. אפשר לסמן את הטקסט למעלה ולהעתיק.'); } }
    const close = desk.sheet('דיווח על תקלה', 'report', () => (choices(), [h('div', { className: 'top' }, heading('h2', 'דיווח על תקלה'), h('p', { className: 'small soft' }, Sal.share ? 'שום דבר לא נשלח לבד. בסוף בוחרים לאן לשתף.' : 'שום דבר לא נשלח לבד. מעתיקים, ומדביקים איפה שרוצים.')),
      h('div', { className: 'roll' }, h('div', { className: 'pair' }, h('label', { htmlFor: 'rep' }, 'מה קרה?'), field), boxes, h('h3', {}, 'זה בדיוק מה שישותף'), preview),
      h('div', { className: 'end' }, told, Sal.share ? [h('button', { className: 'go', 'data-k': 'share', onclick: () => { Sal.share(preview.textContent); say('נפתח חלון השיתוף של הטלפון. שם בוחרים לאן לשלוח.'); L.step('app', { kind: 'shared' }); } }, 'לשתף את הדיווח'), h('button', { className: 'alt', onclick: copy }, 'להעתיק')] : h('button', { className: 'go', onclick: copy }, 'להעתיק את הדיווח'))]), () => then?.());
    draw(); return close;
  }

  function log(desk) {
    const L = Sal.log, body = h('main', { className: 'roll list setup' }), foot = h('footer'), leave = () => { desk.settings(); return true; }, open = new Set();
    desk.view('log', h('div', { className: 'screen' }, h('header', { className: 'head' }, h('div', { className: 'bar' }, h('button', { className: 'round', 'aria-label': 'חזרה להגדרות', onclick: leave }, icon(BACK)), heading('h1', 'יומן תקלות'))), body, h('div', { className: 'dock' }, foot)));
    Sal.back = leave;
    function row(f) {
      const on = open.has(f.id), names = L.names(f), more = L.extra(f);
      return h('li', {}, h('button', { className: 'main', 'data-k': f.id, 'aria-expanded': String(on), onclick: () => { if (on) open.delete(f.id); else open.add(f.id); draw(); } }, h('span', {}, h('span', { className: 'name' }, L.title(f)), h('span', { className: f.quiet ? 'sub' : 'sub bad' }, L.cause(f)), h('span', { className: 'sub' }, [L.when(f.t), f.n > 1 && `${f.n} פעמים`, f.quiet && 'נפתר לבד'].filter(Boolean).join(', ')))),
        on && h('div', { className: 'told' }, names && h('p', {}, `מוצרים: ${names}`), more && h('p', {}, `פרטים: ${more}`), f.trail?.length > 0 && h('p', {}, 'לפני כן:'), f.trail?.length > 0 && h('ul', {}, f.trail.map((s) => h('li', {}, L.line(s)))), h('button', { className: 'chip', onclick: () => desk.report(f.id) }, 'לדווח על זה')));
    }
    function draw() {
      if (!body.isConnected) return;
      const list = L.faults, at = body.contains(desk.root.activeElement) ? desk.root.activeElement.dataset.k : null, top = body.scrollTop, spoke = L.heard.length;
      body.replaceChildren(...[h('p', { className: 'small soft' }, `נשמר רק ${HERE()}, עד שבועיים. בלי סיסמאות, פרטי חשבון או תוכן של דפים.`), spoke > 0 && h('p', { className: 'small soft' }, 'נשמר גם הטקסט משלוש ההקלטות האחרונות, ליומיים. הוא נכנס לדיווח רק כשמסמנים.'),
        L.marks.length > 0 && h('p', { className: 'small soft' }, 'נשמר גם פירוט ההשוואה והמילוי האחרונים, ליומיים. גם הוא נכנס לדיווח רק כשמסמנים.'),
        list.length ? h('ul', { className: 'faults' }, list.map(row)) : h('p', { className: 'lead' }, 'לא נרשמו תקלות.')].filter(Boolean));
      foot.replaceChildren(h('div', { className: 'act' }, h('button', { className: 'go', onclick: () => desk.report() }, 'דיווח על תקלה'), (list.length > 0 || spoke > 0) && h('button', { className: 'side', onclick: () => { const { undo } = L.clear(); open.clear(); draw(); desk.say('היומן נוקה', () => { undo(); draw(); }); } }, 'ניקוי')));
      body.scrollTop = top; if (at) [...body.querySelectorAll('[data-k]')].find((b) => b.dataset.k === at)?.focus({ preventScroll: true });
    }
    draw();
  }
  Object.assign((Sal.screens ??= {}), { report, log });
})();
