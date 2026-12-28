// הקלטת רשימה: מקשיבים, מציגים בזמן אמת מה הובן, ורק מוצרים שהופיעו על המסך נכנסים לרשימה.
// דיבור אחר לא נכנס. מה שאולי מוצר מוצג בצד, ונכנס רק בלחיצה עליו.
// הפירוק לשורות ב-core/speech.js, הלולאה מול שירות הדיבור ב-core/recorder.js, והשירות עצמו ב-Sal.voice (chains/native.js, או הדפדפן כאן).
(() => {
  const Sal = globalThis.Sal, { h, icon, heading, MIC } = Sal.ui, { extend, dropLast, vocabulary, same, kept } = Sal.speech, { parse, asText, amountText } = Sal.parser;
  const LANGS = { 'he-IL': 'עברית', 'en-US': 'אנגלית' }, EXAMPLE = '"חלב, שתי חבילות פסטה וחצי קילו עגבניות"';

  // בדפדפן (התוסף): אותו ממשק מעל SpeechRecognition
  const Rec = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const CODES = { 'not-allowed': 'blocked-site', 'service-not-allowed': 'blocked-site', 'audio-capture': 'audio', 'language-not-supported': 'language' };
  if (!Sal.voice && !Sal.native && Rec) Sal.voice = {
    info: async () => ({ available: true, allowed: true, onDevice: false, service: null, browser: true }), allow: async () => 'granted',
    start(lang, onDevice, cb) {
      const rec = new Rec(); let over = false; const end = (e) => { if (!over) { over = true; cb(e); } };
      Object.assign(rec, { lang, continuous: false, interimResults: true });
      rec.onstart = () => { if (!over) cb({ type: 'ready' }); };
      rec.onresult = (e) => { const all = [...e.results], text = all.map((r) => r[0].transcript).join(' ').trim(); if (all.every((r) => r.isFinal)) end({ type: 'final', text, confidence: all.at(-1)[0].confidence }); else if (!over) cb({ type: 'partial', text }); };
      rec.onerror = (e) => end({ type: 'error', code: CODES[e.error] ?? (e.error === 'aborted' ? 'client' : e.error) }); rec.onend = () => end({ type: 'error', code: 'no-match' });
      rec.start(); return { stop: () => rec.stop(), cancel: () => { over = true; rec.abort(); } };
    }
  };

  // מה אפשר לומר בוודאות על המקום שבו הדיבור מזוהה
  const where = (i) => (i.browser ? 'הדיבור מזוהה בשירות של הדפדפן, שיכול לשלוח את הקול לשרתים שלו.' : i.onDevice ? 'הדיבור מזוהה בטלפון עצמו.' : `הדיבור מזוהה בשירות הדיבור של הטלפון${i.service ? ` (${i.service})` : ''}, שיכול לשלוח את הקול לשרתים שלו.`) + ' ב-Saver נשאר רק הטקסט, בלי הקלטה.';
  const WHY = { extra: (w) => `נשמע גם "${w.word}"`, not: () => 'נאמר אחר כך שלא צריך. להשאיר?', amount: () => 'כמות בלי מוצר', unclear: () => 'לא נשמע ברור', cut: () => 'נקטע באמצע' };
  const REASON = {
    quiet: (n) => (n ? 'היה שקט, אז הפסקתי להקשיב. אפשר להמשיך מתי שרוצים.' : 'לא שמעתי כלום. כדאי לבדוק שהמיקרופון של הטלפון לא חסום.'),
    left: () => 'ההקלטה נעצרה ביציאה מהאפליקציה. מה שנאמר נשאר כאן.', call: () => 'ההקלטה נעצרה בגלל שיחה.',
    network: () => 'אין חיבור לשירות זיהוי הדיבור. בדקו את האינטרנט ונסו שוב.', server: () => 'שירות הדיבור לא עונה עכשיו. נסו שוב בעוד רגע.', 'too-many': () => 'שירות הדיבור עמוס. נסו שוב בעוד רגע.',
    audio: () => 'המיקרופון לא זמין. אולי אפליקציה אחרת משתמשת בו.', 'service-permission': () => 'לשירות הדיבור של הטלפון אין גישה למיקרופון. מפעילים אותה בהגדרות הטלפון, באפליקציה של השירות.',
    'blocked-site': () => 'הגישה למיקרופון חסומה. אפשר להתיר אותה בסמל שליד כתובת האתר.', failed: () => 'ההקלטה נכשלה. נסו שוב.'
  };
  const products = (n) => (n === 1 ? 'מוצר אחד' : `${n} מוצרים`);

  // desk הוא הגשר ל-panel.js. draft: שורות מהקלטה שנסגרה בלי להוסיף
  async function voice(desk, draft = []) {
    const engine = Sal.voice, lang = LANGS[desk.prefs.voice] ? desk.prefs.voice : 'he-IL'; let mine = (await desk.store.get('mine')) ?? [], known = vocabulary([...desk.usual(), ...mine]);
    const said = []; let fault = null, rows = draft, ghost = null, seg = 1 + Math.max(0, ...draft.map((r) => r.seg ?? 0)), rec = null, info = null, mode = 'check', message = '', undo = null, done = false, alive = true;

    const orb = h('span', { className: 'orb', 'aria-hidden': 'true' }, icon(MIC, 2.2)), title = heading('h2', 'מקליטים רשימה'), status = h('p', { role: 'status' }), back = h('button', { className: 'link', hidden: true, onclick: () => { undo?.(); } }, 'להחזיר'), trouble = h('button', { className: 'link small', hidden: true, onclick: () => { const f = fault; fault = null; desk.report(f); } }, 'דיווח על תקלה');
    const side = h('div', { className: 'side', hidden: true }), live = h('p', { className: 'live' }), list = h('ul', { className: 'heard' }), hint = h('p', { className: 'hint' }), note = h('p', { className: 'small soft' }), roll = h('div', { className: 'roll' }, hint, list, live, side, note), end = h('div', { className: 'end' });
    const close = desk.sheet('הקלטת רשימה', 'voice', () => [h('div', { className: 'top hear' }, orb, h('div', {}, title, status, back, trouble)), roll, end], leave);
    // הטקסט נשמר ביומן ליומיים, כדי שאפשר יהיה לתקן את הפירוק. לדיווח הוא נכנס רק כשמסמנים.
    const shut = () => { if (alive && said.length) { Sal.log.hear({ said, rows: rows.map((r) => (r.item ? asText(r.item) : r.said) + (r.out ? ` [${r.out}]` : '')) }); Sal.log.step('speech', { kind: 'end', turns: said.length, products: kept(rows).filter((r) => r.item).length, aside: rows.filter((r) => r.out).length }); } alive = false; rec?.close(); };
    function leave() { shut(); if (!done && rows.some((r) => !r.out || r.item)) { const old = rows; desk.say('ההקלטה לא נוספה לרשימה', () => voice(desk, old), 'להמשיך'); } }

    const shown = () => ghost ?? rows, ready = (l) => kept(l).filter((r) => r.item), offers = (l) => l.filter((r, i) => r.item && ['maybe', 'not', 'gone'].includes(r.out) && l.findIndex((x) => x.item && x.item.query === r.item.query && (!x.out || x.out === r.out)) === i);
    // ברור: כל השורות מוצרים, ואין בצד משהו שאולי הוא מוצר. דיבור רגיל לא עוצר.
    const clear = (l) => kept(l).every((r) => r.item && !r.why.length && !r.whose) && !offers(l).some((r) => r.out === 'maybe');
    const say = (text, back0 = null) => { message = text; undo = back0; };
    const hears = () => mode === 'starting' || mode === 'listening';

    function press() {
      if (hears() || mode === 'finishing') return;
      ghost = null; fault = null; rows.forEach((r) => { r.open = false; }); say(''); Sal.log.step('speech', { kind: 'start', lang, onDevice: info.onDevice });
      rec ??= Sal.recorder(engine, {
        lang, onDevice: info.onDevice,
        onstate: (s, reason) => { if (!alive) return; mode = s; if (s === 'paused') { if (reason && !['quiet', 'left', 'call'].includes(reason)) fault = Sal.log.fault('speech', { kind: reason, lang, onDevice: info.onDevice, service: info.service }); else if (reason) Sal.log.step('speech', { kind: 'stopped', heardAny: said.length > 0 }); ghost = null; if (reason) say(reason === 'language' ? `שירות הדיבור של הטלפון לא מזהה ${LANGS[lang]}. אפשר להכתיב במיקרופון של המקלדת, או לכתוב.` : (REASON[reason] ?? REASON.failed)(kept(rows).length)); } draw(); },
        onpartial: (text) => { ghost = text ? extend(rows, { text, seg }, { lang, known }) : null; draw(); },
        onsegment: (x) => { said.push(x.text); ghost = null; rows = extend(rows, { ...x, seg: seg++ }, { lang, known }); say(''); draw(); },
        onlevel: (v) => orb.style.setProperty('--level', v.toFixed(2))
      });
      rec.start();
    }
    // סיום: מה שברור ונראה על המסך לפני הלחיצה נכנס מיד. כל דבר אחר נשאר כאן לתיקון.
    async function finish() {
      if (hears()) {
        const seen = shown(); await rec.stop(); if (!alive) return;
        if (!clear(rows) || !same(seen, rows)) { mode = 'paused'; if (!message) say(clear(kept(rows)) && offers(rows).length ? 'רגע לפני החיפוש: יש כאן מילה שאולי היא מוצר.' : 'רגע לפני החיפוש: לחיצה על שורה פותחת תיקון.'); draw(); title.focus({ preventScroll: true }); (list.querySelector('.odd, .ask') ?? side).scrollIntoView({ block: 'center' }); return; }
      }
      const items = ready(rows).map((r) => r.item); if (!items.length) return;
      done = true; shut(); close(); desk.addItems(items);
    }
    async function pause() { await rec?.stop(); if (alive) { mode = 'paused'; draw(); } }
    function last() {
      if (hears() && rec.partial) { rec.skip(); say('נמחק מה שנאמר עכשיו. ממשיכים.'); draw(); return; }
      const old = rows; let x = dropLast(rows), gone = kept(x.gone); while (!gone.length && x.rows.length && !x.gone.some((r) => r.joined)) { x = dropLast(x.rows); gone = kept(x.gone); }   // דיבור שלא נכנס לא נספר כ"אחרון"
      if (!gone.length && !x.gone.some((r) => r.joined)) { if (old.length) { rows = x.rows; draw(); } return; }
      rows = x.rows; ghost = null; say(`${gone.length ? 'נמחק' : 'הוחזר'}: ${(gone.length ? gone : x.gone.filter((r) => r.joined)).map((r) => (r.item ? asText(r.item) : r.said)).join(', ')}`, () => { rows = [...old, ...rows.filter((r) => !old.includes(r) && !x.rows.includes(r))]; say(''); draw(); }); draw();
    }

    // ---- שורה ----
    const swap = (r, ...fresh) => { rows = rows.flatMap((x) => (x === r ? fresh : [x])); draw(); };
    const fixed = (r, item) => ({ said: asText(item), item, why: [], whose: null, joined: null, seg: r.seg, fixed: true });
    function save(r) { const items = parse(r.draft ?? ''); swap(r, ...items.map((i) => fixed(r, i))); }
    async function toggle(r) { if (hears()) { await rec.stop(); if (!alive) return; } if (!rows.includes(r)) return draw(); const open = !r.edit; rows.forEach((x) => { x.edit = false; }); r.edit = open; r.draft = r.item ? asText(r.item) : r.said; mode = 'paused'; draw(); if (open) list.querySelector('[data-k=edit]')?.focus(); }
    // מוצר שנשמע בצד: לחיצה מכניסה אותו לרשימה, ומעכשיו המילה מוכרת
    function take(r) {
      const word = r.item.query, fresh = fixed(r, r.item); rows = rows.map((x) => (x === r ? fresh : x)); ghost = null;
      if (r.out === 'maybe' && !mine.includes(word)) { mine = [...mine, word].slice(-200); desk.store.set('mine', mine); known = vocabulary([...desk.usual(), ...mine]); }
      say(`נוסף: ${asText(r.item)}`, () => { rows = rows.map((x) => (x === fresh ? r : x)); say(''); draw(); }); draw();
    }
    function row(r, faint) {
      const name = r.item?.query ?? r.said, all = kept(rows), i = all.indexOf(r), qty = r.item ? amountText(r.item) : '', why = r.why.map((w) => WHY[w.kind]?.(w)).filter(Boolean)[0];
      const field = r.edit && h('input', { className: 'field', type: 'text', 'data-k': 'edit', value: r.draft, 'aria-label': `תיקון: ${name}`, enterkeyhint: 'done', autocomplete: 'off', oninput: () => { r.draft = field.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); save(r); } } });
      const prev = all[i - 1], words = name.split(' ');
      const chips = faint ? [] : [
        r.q && !r.item && prev?.item && !prev.item.count && !prev.item.size && h('button', { className: 'chip', onclick: () => { rows = rows.flatMap((x) => (x === prev ? [fixed(prev, { ...prev.item, count: r.q.count ?? null, size: r.q.size ?? null })] : x === r ? [] : [x])); draw(); } }, `${name} של ${prev.item.query}`),
        r.whose && prev?.item && !prev.item.count && !prev.item.size && h('button', { className: 'chip', onclick: () => { const { count, size } = r.item; rows = rows.flatMap((x) => (x === prev ? [fixed(prev, { ...prev.item, count, size })] : x === r ? [{ ...r, whose: null, fixed: true, item: { ...r.item, count: null, size: null } }] : [x])); draw(); } }, `או ${qty || 'הכמות'} של ${prev.item.query}?`),
        ...(r.extra ? [h('button', { className: 'chip', onclick: () => swap(r, fixed(r, { ...r.item, query: `${name} ${r.extra}` })) }, `לצרף: ${name} ${r.extra}`), h('button', { className: 'chip', onclick: () => swap(r, fixed(r, r.item), ...parse(r.extra).map((x) => fixed(r, x))) }, `מוצר נפרד: ${r.extra}`), h('button', { className: 'chip quiet', onclick: () => swap(r, fixed(r, r.item)) }, `רק ${name}`)] : r.why.some((w) => w.kind === 'not') ? [h('button', { className: 'chip', onclick: () => swap(r, fixed(r, r.item)) }, 'להשאיר'), h('button', { className: 'chip', onclick: () => swap(r) }, 'להוריד')] : []),
        ...(r.edit && r.item && words.length > 1 && words.length < 5 ? words.slice(1).map((_, k) => k + 1).slice(0, 2).map((c) => h('button', { className: 'chip', onclick: () => swap(r, fixed(r, { ...r.item, query: words.slice(0, c).join(' ') }), fixed(r, { query: words.slice(c).join(' '), count: null, size: null, group: null })) }, `לפצל: ${words.slice(0, c).join(' ')} | ${words.slice(c).join(' ')}`)) : []),
        r.edit && prev?.item && r.item && h('button', { className: 'chip quiet', onclick: () => { rows = rows.flatMap((x) => (x === prev ? [fixed(prev, { ...prev.item, query: `${prev.item.query} ${r.item.query}`, count: prev.item.count ?? r.item.count, size: prev.item.size ?? r.item.size })] : x === r ? [] : [x])); draw(); } }, 'לחבר לשורה שמעל')].filter(Boolean);
      return h('li', { className: [why && 'odd', !faint && r.whose && 'ask', faint && 'faint'].filter(Boolean).join(' ') },
        h('div', { className: 'line' },
          h('button', { className: 'main', disabled: faint, 'aria-expanded': faint ? null : String(!!r.edit), onclick: () => toggle(r) }, h('span', {}, h('span', { className: 'name' }, name), why && h('span', { className: 'sub bad' }, why))),
          qty && h('b', { className: 'qty' }, qty), !faint && h('button', { className: 'gone', 'aria-label': `מחיקת ${name}`, onclick: () => { const old = rows; swap(r); say(`נמחק: ${name}`, () => { rows = old; say(''); draw(); }); draw(); } }, '×')),
        field && h('div', { className: 'edit' }, field, h('button', { onclick: () => save(r) }, 'שמירה')), chips.length > 0 && h('div', { className: 'more' }, chips));
    }

    function draw() {
      if (!alive) return;
      const full = shown(), now = kept(full), n = ready(now).length, on = hears(), busy = mode === 'finishing', at = end.contains(desk.root.activeElement) ? desk.root.activeElement.dataset.k : null;
      const TITLE = { check: 'מקליטים רשימה', intro: 'מקליטים רשימה', none: 'אין כאן זיהוי דיבור', denied: 'אין גישה למיקרופון', starting: 'רגע…', listening: 'מקשיב', finishing: 'רושם…', paused: now.length ? 'זה מה ששמעתי' : 'ההקלטה נעצרה' };
      if (title.textContent !== TITLE[mode]) title.textContent = TITLE[mode];
      const text = message || (mode === 'listening' ? 'רק מוצרים וכמויות נרשמים. אפשר לעצור לחשוב.' : ''); if (status.textContent !== text) status.textContent = text;
      status.hidden = !text; back.hidden = !undo; trouble.hidden = !fault; orb.dataset.on = String(mode === 'listening'); if (!on) orb.style.removeProperty('--level');
      const field = list.querySelector('[data-k=edit]'), typing = field && field === desk.root.activeElement ? [field.selectionStart, field.selectionEnd] : null;
      list.replaceChildren(...now.map((r) => row(r, !!ghost && !rows.includes(r))));
      if (typing) { const f = list.querySelector('[data-k=edit]'); f?.focus(); f?.setSelectionRange(...typing); }
      // בצד: מה שנשמע ולא נכנס
      const asked = offers(full), chat = full.filter((r) => r.out === 'talk' || r.out === 'again').map((r) => r.said), was = side.querySelector('details')?.open ?? false, K = { not: ' (נאמר שלא צריך)', gone: ' (הורד)' }, chip = side.contains(desk.root.activeElement);
      side.hidden = !asked.length && !chat.length;
      side.replaceChildren(...[asked.length > 0 && h('h3', {}, 'לא נכנס לרשימה'), asked.length > 0 && h('p', { className: 'small soft' }, 'לחיצה מוסיפה.'),
        asked.length > 0 && h('div', { className: 'more' }, asked.map((r) => h('button', { className: 'chip', disabled: !rows.includes(r), onclick: () => take(r) }, `+ ${asText(r.item)}${K[r.out] ?? ''}`))),
        chat.length > 0 && h('details', { open: was }, h('summary', {}, 'דיבור שלא נרשם'), h('p', { className: 'small soft' }, chat.join(' · ')))].filter(Boolean));
      if (chip) (side.querySelector('button:not(:disabled)') ?? title).focus({ preventScroll: true });
      live.textContent = rec?.partial ?? ''; live.hidden = !live.textContent;
      hint.hidden = full.length > 0 || !['starting', 'listening', 'intro'].includes(mode); hint.textContent = mode === 'intro' ? `אומרים את הרשימה ברצף, למשל ${EXAMPLE}. היא תופיע כאן בשורות, ואפשר לתקן לפני החיפוש.` : `למשל: ${EXAMPLE}`;
      note.hidden = !info || mode === 'none'; if (info) note.textContent = where(info);
      const B = (k, cls, label, go, off) => h('button', { className: cls, 'data-k': k, disabled: off, onclick: go }, label), write = () => { close(); shut(); desk.write(); };
      const wipe = B('last', 'alt', 'מחיקת האחרון', last, !now.length || busy);
      const set = {
        check: () => [B('go', 'go', 'רגע…', null, true)], none: () => [B('go', 'go', 'לכתוב את הרשימה', write)],
        intro: () => [B('go', 'go', 'להתחיל להקליט', allow), B('alt', 'alt', 'לכתוב במקום', write)],
        denied: () => [B('go', 'go', 'פתיחת הגדרות הטלפון', () => engine.settings?.()), h('div', { className: 'pairs' }, B('again', 'alt', 'לנסות שוב', allow), B('alt', 'alt', 'לכתוב במקום', write))],
        paused: () => (n ? [B('go', 'go', `הוספת ${products(n)} לרשימה`, finish), h('div', { className: 'pairs' }, B('mic', 'alt', 'להמשיך להקליט', press), wipe)] : [B('mic', 'go', 'להקליט שוב', press), B('alt', 'alt', 'לכתוב במקום', write)]),
        finishing: () => [B('go', 'go', 'רגע, רושם את הסוף…', null, true)]
      }[mode] ?? (() => [n > 0 && B('go', 'go', `סיימתי, להוסיף ${products(n)}`, finish), h('div', { className: 'pairs' }, B('stop', 'alt', 'עצירה', pause), wipe)]);
      end.replaceChildren(...set().filter(Boolean));
      if (at) ([...end.querySelectorAll('[data-k]')].find((b) => b.dataset.k === at && !b.disabled) ?? title).focus({ preventScroll: true });
      if (on) roll.scrollTop = roll.scrollHeight;   // השורה החדשה תמיד נראית
    }
    async function allow() {
      mode = 'check'; say(''); draw(); desk.store.set('heard', true);
      const said = await engine.allow().catch((e) => { fault = Sal.log.fault('speech', { kind: 'denied', error: e }); return 'denied'; }); if (!alive) return;
      if (said !== 'granted') Sal.log.step('speech', { kind: said });
      if (said !== 'granted') { mode = 'denied'; say(said === 'blocked' ? 'הטלפון חסם את המיקרופון ל-Saver. מפעילים אותו בהגדרות, תחת "הרשאות", וחוזרים לכאן.' : 'בלי הרשאה למיקרופון אי אפשר להקליט. אם השאלה לא מופיעה שוב, מפעילים בהגדרות, תחת "הרשאות".'); draw(); return; }
      mode = 'paused'; press();
    }

    draw();
    info = await engine.info(lang).catch((e) => { fault = Sal.log.fault('speech', { error: e }); return null; }); if (!alive) return;
    if (!info?.available) { fault ??= Sal.log.fault('speech', { kind: 'no-service', lang }); info = null; mode = 'none'; say('בטלפון הזה אין שירות לזיהוי דיבור. אפשר להכתיב במיקרופון של המקלדת, אם יש בה, או לכתוב.'); draw(); return; }
    if (rows.length) { mode = 'paused'; draw(); return; }
    if (!info.allowed || !(await desk.store.get('heard'))) { if (alive) { mode = 'intro'; draw(); } return; }
    if (alive) { mode = 'paused'; press(); }
  }
  Object.assign((Sal.screens ??= {}), { voice }); Sal.voiceInfo = { LANGS, where };
})();
