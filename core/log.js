// יומן תקלות. נשמר רק במכשיר, ושום דבר לא נשלח מכאן. איך כותבים אליו: HANDOFF.md, "יומן תקלות".
// הכלל: מספרים וכן/לא עוברים. טקסט עובר רק בשדות שברשימה כאן, ואחרי scrub. כל טקסט בשדה אחר נזרק.
// מוצרים (items) ומה שנשמע בהקלטה (heard) נשמרים בנפרד מהשאר, כדי שהדיווח יוכל להשמיט אותם.
(() => {
  const Sal = (globalThis.Sal ??= {});
  const HOUR = 36e5, MAX = { faults: 60, steps: 40, heard: 3, marks: 2 }, AGE = { faults: 336 * HOUR, steps: 48 * HOUR, heard: 48 * HOUR, marks: 48 * HOUR }, BYTES = 60000, TRAIL = 8, SAME = 6e5, NAMES = 12;

  // ---- ניקוי ----
  const GONE = '[הוסר]';
  // plain: טקסט של המשתמש (שם מוצר, דיבור). בו מרכאות הן ק"ג ומ"ל, לא ציטוט מתוך דף.
  function scrub(text, max = 200, plain = false) {
    return String(text ?? '').slice(0, 2000)
      .replace(/<[a-z!/][\s\S]*$/i, GONE)                                                  // מהתגית הראשונה והלאה זה כבר תוכן של דף
      .replace(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, GONE)                                   // מייל
      .replace(/\b(https?:\/\/)(?:[^\s/@]*@)?([\w.-]+)[^\s"')]*/gi, '$1$2')               // מכתובת נשאר רק שם האתר
      .replace(/((?:[\w-]*(?:csrf|token|cookie|session|passw|pwd|secret|auth|otp|pin|cvv|api[_-]?key|code)[\w-]*|סיסמ[^\s:=]*|קוד)["']?\s*[:=]\s*)(?:bearer\s+)?["']?[^\s"',;]+/gi, `$1${GONE}`)
      .replace(/((?:password|סיסמה|הסיסמה)(?:\s+שלי)?\s+(?:is|היא)\s+)\S+/gi, `$1${GONE}`)
      .replace(/(cookie\s*[:=]\s*)[^\n]+/gi, `$1${GONE}`)
      .replace(/\bbearer\s+\S+/gi, GONE)
      .replace(/(["'`])((?:(?!\1).)*)\1/g, (all, q, inside) => (plain || /^[\w$.<>-]{0,24}$/.test(inside) ? all : `${q}…${q}`))   // ציטוט מתוך תשובה של אתר
      .replace(/[\w+/=-]{16,}/g, (w) => (/\d/.test(w) || w.length > 27 ? GONE : w))       // אסימון או מזהה
      .replace(/\+?\d(?:[\s.-]?\d){6,}/g, GONE)                                            // טלפון, תעודת זהות, כרטיס
      .replace(/\s+/g, ' ').trim().slice(0, max);
  }
  const frame = (f) => { const m = String(f).match(/^\s*(?:at\s+)?(?:async\s+)?([\w$.<>]*)[^\w$]*.*?:(\d+)(?::(\d+))?\)?\s*$/); return m && [/^https?$/.test(m[1]) ? '' : m[1].slice(-48), m[3] ? `${m[2]}:${m[3]}` : m[2]].filter(Boolean).join(' '); };
  const frames = (v) => (Array.isArray(v) ? v : String(v ?? '').split('\n').slice(1)).map(frame).filter(Boolean).slice(0, 6);
  const word = (v) => (/^[a-z][a-z0-9-]{0,23}$/.test(v) ? v : null);
  const FIELDS = {
    kind: word, page: word, lang: (v) => (/^[a-z]{2}(-[A-Z]{2})?$/.test(v) ? v : null),
    store: (v) => (Sal.registry?.some((c) => c.id === v) ? v : null),
    site: (v) => (/^[\w-]+(\.[\w-]+)+$/.test(v) ? String(v).toLowerCase().slice(0, 80) : null),
    type: (v) => String(v).toLowerCase().match(/^[a-z]+\/[a-z0-9.+-]{1,40}/)?.[0] ?? null,
    name: (v) => (/^[A-Z]\w{2,60}$/.test(v) ? v : null),                                   // סוג של שגיאה, למשל TypeError
    service: (v) => scrub(v, 40), error: (v) => scrub(v?.message ?? v), where: frames
  };
  const itemOf = (i) => { const o = typeof i === 'string' ? { q: i } : i ?? {}, out = {}; for (const k of ['q', 'name']) if (o[k]) out[k] = scrub(o[k], 80, true); if (/^[\w-]{1,24}$/.test(o.code ?? '')) out.code = String(o.code); return out.q || out.name ? out : null; };
  function tidy(data) {
    const { item, items, error, ...rest } = data ?? {}, out = {}, foreign = error instanceof Error && !(/** @type {any} */ (error).info);   // שגיאה שלא אנחנו ניסחנו: צריך גם איפה היא קרתה
    const all = { ...(error?.info && typeof error.info === 'object' ? error.info : {}), ...(foreign ? { name: error.name, where: error.stack } : {}), ...rest, ...(error != null ? { error } : {}) };
    for (const [k, v] of Object.entries(all)) {
      if (v == null || v === '' || k === 'items' || k === 'item') continue;
      if (Object.hasOwn(FIELDS, k)) { const x = FIELDS[k](v); if (x?.length) out[k] = x; }
      else if (/^[a-z][a-zA-Z]{0,15}$/.test(k) && (typeof v === 'boolean' || (Number.isFinite(v) && Math.abs(v) < 1e7))) out[k] = typeof v === 'number' ? +v.toFixed(3) : v;
    }
    const list = [...(items ?? []), ...(item ? [item] : [])].map(itemOf).filter(Boolean);
    return { data: out, items: list };
  }

  // ---- שמירה ----
  let faults = [], steps = [], heard = [], marks = [], seq = 0, disk = null, where = 'log', timer = null, now = Date.now;
  function trim() {
    const t = now(), young = (list, k) => list.filter((x) => t - x.t < AGE[k] && x.t - t < HOUR).slice(-MAX[k]);
    faults = young(faults, 'faults'); steps = young(steps, 'steps'); heard = young(heard, 'heard'); marks = young(marks, 'marks');
    while (faults.length > 1 && JSON.stringify(faults).length > BYTES) faults.shift();
  }
  const shape = () => ({ v: 1, faults, steps, heard, marks });
  function flush() { clearTimeout(timer); timer = null; if (!disk) return; trim(); try { Promise.resolve(disk.set(where, shape())).catch(() => {}); } catch { /* היומן לא מפיל את האפליקציה */ } }
  const save = () => { if (disk) timer ??= setTimeout(flush, 300); };
  const safe = (fn) => (...a) => { try { return fn(...a); } catch { return null; } };   // תקלה ביומן עצמו לא עוצרת את מי שכתב

  // צעד רגיל: לא תקלה, רק מה קרה לפניה. בלי שמות של מוצרים.
  const step = safe((what, data) => { steps.push({ t: now(), step: word(what) ?? 'app', ...tidy(data).data }); if (steps.length > MAX.steps * 2) steps = steps.slice(-MAX.steps); save(); });
  // תקלה. אותה תקלה ששבה תוך עשר דקות נספרת באותה שורה, עם המוצרים שלה. quiet: נפתרה לבד. מחזיר מזהה לדיווח.
  const fault = safe((what, input) => {
    const { quiet, at, ...rest } = input ?? {}, { data, items } = tidy(rest), t = Number.isFinite(at) ? at : now(), name = word(what) ?? 'app';
    if (globalThis.navigator?.onLine === false) data.offline = true;
    const same = (x) => ['kind', 'store', 'error', 'status', 'asked', 'got', 'site', 'page'].every((k) => x[k] === data[k]) && String(x.where) === String(data.where);
    const old = [...faults].reverse().find((x) => x.step === name && !!x.quiet === !!quiet && t - x.t < SAME && t >= x.t && same(x));
    if (old) { old.n = (old.n ?? 1) + 1; old.t = t; for (const i of items) if (!old.items?.some((x) => x.q === i.q && x.code === i.code)) { if ((old.items ??= []).length < NAMES) old.items.push(i); else old.more = (old.more ?? 0) + 1; } save(); return old.id; }
    const f = { id: `${t.toString(36)}-${++seq}`, t, step: name, v: Sal.version, ...data, ...(quiet && { quiet: true }), ...(items.length && { items: items.slice(0, NAMES), ...(items.length > NAMES && { more: items.length - NAMES }) }), trail: steps.filter((s) => s.t <= t).slice(-TRAIL) };
    let i = faults.length; while (i > 0 && faults[i - 1].t > t) i--; faults.splice(i, 0, f); save(); return f.id;
  });
  // מה נשמע ואיך פורק. נשמר בנפרד, ומצורף לדיווח רק כשמסמנים.
  const hear = safe(({ said, rows }) => { const text = (l, n) => (l ?? []).map((x) => scrub(x, 200, true)).filter(Boolean).slice(-n); const s = text(said, 30); if (s.length) { heard.push({ t: now(), said: s, rows: text(rows, 60) }); heard = heard.slice(-MAX.heard); save(); } });

  // ההשוואה האחרונה והמילוי האחרון, בשורות של core/trace.js. נשמר אחד מכל סוג, בנפרד, ומצורף לדיווח רק כשמסמנים.
  const mark = safe((what, lines) => { const l = (lines ?? []).map((x) => String(x).slice(0, 400)); if (!l.length) return; marks = [...marks.filter((m) => m.what !== what), { t: now(), what, lines: l }].slice(-MAX.marks); save(); });

  // מחברים לאחסון. מה שנרשם לפני כן נשמר אחרי מה שכבר היה שם.
  async function open(store, key = 'log') {
    where = key; const old = await Promise.resolve(store.get(key)).catch(() => null), list = (k) => (Array.isArray(old?.[k]) ? old[k].filter((x) => x && Number.isFinite(x.t)) : []);
    faults = [...list('faults'), ...faults]; steps = [...list('steps'), ...steps]; heard = [...list('heard'), ...heard]; marks = [...list('marks').filter((m) => Array.isArray(m.lines) && !marks.some((x) => x.what === m.what)), ...marks]; disk = store; trim();
    return list('steps').at(-1)?.t ?? null;
  }
  function clear() { const old = [faults, steps, heard, marks]; faults = []; steps = []; heard = []; marks = []; clearTimeout(timer); timer = null; const gone = disk?.del ? Promise.resolve(disk.del(where)).catch(() => {}) : null; return { gone, undo: () => { [faults, steps, heard, marks] = [[...old[0], ...faults], [...old[1], ...steps], [...old[2], ...heard], [...old[3].filter((m) => !marks.some((x) => x.what === m.what)), ...marks]]; flush(); } }; }

  // שגיאות JavaScript במסך שלנו בלבד, לא בדפים של הרשתות
  let watched = false;
  function watch(w = globalThis) {
    if (watched || !w.addEventListener) return; watched = true;
    w.addEventListener('error', (e) => { if (e.message && !/ResizeObserver loop/.test(e.message)) fault('screen', { kind: 'script', error: e.error ?? e.message, ...(!e.error && e.lineno && { where: [`at (x:${e.lineno}:${e.colno})`] }) }); });
    w.addEventListener('unhandledrejection', (e) => fault('screen', { kind: 'promise', error: e.reason ?? 'promise' }));
    w.addEventListener('pagehide', flush); w.addEventListener('offline', () => step('app', { kind: 'offline' })); w.addEventListener('online', () => step('app', { kind: 'online' }));
    w.document?.addEventListener('visibilitychange', () => { step('app', { kind: w.document.hidden ? 'away' : 'back' }); if (w.document.hidden) flush(); });
  }
  if (globalThis.location?.host === 'app.saver.invalid' || globalThis.location?.protocol === 'chrome-extension:') watch();

  // ---- במילים ----
  const STEP = { search: 'חיפוש', login: 'כניסה לחשבון', logout: 'יציאה מהחשבון', fill: 'מילוי הסל', checkout: 'דף התשלום', speech: 'הקלטה', photo: 'צילום', recipe: 'מתכון', page: 'טעינת האתר', storage: 'שמירה במכשיר', screen: 'המסך של Saver', app: 'האפליקציה', view: 'מסך', list: 'הרשימה', review: 'בדיקה לפני מילוי' };
  const KIND = { http: 'האתר סירב לבקשה', net: 'אין חיבור לאתר', dns: 'האתר לא נמצא ברשת', ssl: 'החיבור לאתר לא מאובטח', timeout: 'האתר לא ענה בזמן', load: 'האתר לא נטען', replaced: 'הדף התחלף באמצע', 'not-json': 'האתר החזיר דף במקום נתונים', shape: 'מבנה לא מוכר בתשובת האתר', 'no-app': 'האתר נטען חלקית',
    notfound: 'המוצר לא נמצא', cart: 'לא הצלחתי לקרוא את הסל באתר', limit: 'הגבלת כמות של הרשת', 'not-added': 'האתר לא הוסיף את המוצר', qty: 'האתר שינה את הכמות', left: 'מוצרים שלא נכנסו לסל', unfinished: 'הכניסה לא הושלמה', unread: 'לא נמצאו מרכיבים בדף', crash: 'האפליקציה קרסה', native: 'האפליקציה קרסה', stuck: 'האפליקציה נתקעה', memory: 'הטלפון סגר את האפליקציה מחוסר זיכרון', renderer: 'חלון הדפדפן קרס',
    script: 'שגיאה בקוד', promise: 'שגיאה בקוד', full: 'לא הצלחתי לשמור', 'no-service': 'אין שירות לזיהוי דיבור', denied: 'אין הרשאה למיקרופון', blocked: 'אין הרשאה למיקרופון', 'too-many': 'שירות הדיבור עמוס', 'service-permission': 'לשירות הדיבור אין גישה למיקרופון', 'failed-out': 'היציאה לא הצליחה', network: 'אין חיבור לשירות הדיבור', server: 'שירות הדיבור לא עונה', failed: 'ההקלטה נכשלה', language: 'השפה לא נתמכת בשירות הדיבור', audio: 'המיקרופון לא זמין',
    look: 'זיהוי המוצרים נכשל', slow: 'זיהוי המוצרים לקח יותר מדי זמן', read: 'התמונה לא נפתחה', camera: 'לא נמצאה אפליקציית מצלמה או גלריה' };
  const DONE = { start: 'התחלה', end: 'סיום', open: 'נפתח', closed: 'נסגר', ok: 'הצליח', added: 'נוספו מוצרים', stopped: 'נעצר', away: 'יציאה מהאפליקציה', back: 'חזרה לאפליקציה', offline: 'אין אינטרנט', online: 'יש אינטרנט', changed: 'השתנה', home: 'הרשימה', settings: 'הגדרות', review: 'בדיקה לפני מילוי', fill: 'הסל מתמלא', done: 'סיום', log: 'יומן תקלות', shared: 'נפתח שיתוף דיווח', copied: 'דיווח הועתק', seen: 'התמונה נבדקה', cancel: 'בוטל', granted: 'יש הרשאה למיקרופון', client: 'סיבוב נקטע', busy: 'המיקרופון תפוס', gone: 'השירות נותק' };
  const PAGE = { bot: 'דף שבודק אם זה רובוט', denied: 'דף חסימה', login: 'דף כניסה', repair: 'דף תחזוקה', blank: 'דף ריק' };
  const shopName = (id) => Sal.registry?.find((c) => c.id === id)?.name ?? id;
  const title = (f) => [STEP[f.step] ?? f.step, f.store && shopName(f.store), f.site].filter(Boolean).join(', ');
  const cause = (f) => [f.error && f.kind !== 'crash' ? f.error : KIND[f.kind] ?? f.kind ?? '', PAGE[f.page]].filter(Boolean).join('. ');
  const SKIP = new Set(['id', 't', 'step', 'v', 'store', 'site', 'error', 'items', 'more', 'trail', 'n', 'quiet', 'where', 'kind', 'ms']);
  const seconds = (ms) => `${(ms / 1000).toFixed(1)} שניות`;
  const extra = (f) => [f.kind, ...Object.entries(f).filter(([k]) => !SKIP.has(k)).map(([k, v]) => `${k}=${v}`), f.ms != null && seconds(f.ms), f.where?.length && `[${f.where.join(' < ')}]`].filter(Boolean).join(', ');
  const two = (n) => String(n).padStart(2, '0'), clock = (t) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; }, date = (t) => { const d = new Date(t); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
  const when = (t) => (date(t) === date(now()) ? clock(t) : `${date(t).replace(/\.\d+$/, '')} ${clock(t)}`);
  const line = (s) => `${clock(s.t)} ${[STEP[s.step] ?? s.step, s.store && shopName(s.store)].filter(Boolean).join(' ')}: ${[DONE[s.kind] ?? KIND[s.kind] ?? s.kind, ...Object.entries(s).filter(([k]) => !SKIP.has(k)).map(([k, v]) => `${k}=${v}`), s.ms != null && seconds(s.ms)].filter(Boolean).join(', ')}`;
  const names = (f) => { const l = (f.items ?? []).map((i) => (i.name && i.name !== i.q ? `${[i.q, i.name].filter(Boolean).join(' → ')}` : i.q ?? i.name) + (i.code ? ` (${i.code})` : '')); return l.length && l.join(' | ') + (f.more ? ` ועוד ${f.more}` : ''); };

  // הטקסט שמשתפים. מה שמוחזר כאן הוא מה שמוצג על המסך לפני השיתוף, מילה במילה.
  // focus: השורות של מה שמדווחים עליו (core/trace.js). הן קודם לכול, וכשאין מקום מקצרים את השאר ואומרים מה קוצר.
  function report({ text = '', about = null, focus = null, items = true, list = null, speech = false, info = {} } = {}) {
    trim(); const dev = Sal.device ?? {}, plain = (v) => String(v ?? '').replace(/[^\p{L}\p{N} .,()_+-]/gu, '').slice(0, 60), first = faults.find((f) => f.id === about), rest = [...faults].reverse().filter((f) => f !== first);
    const head = ['דיווח על תקלה ב-Saver', `${date(now())}, ${clock(now())}`, '', `מה קרה: ${text.trim().slice(0, 2000) || '(לא נכתב)'}`, '', `גרסה: ${Sal.version}${dev.build ? ` (${plain(dev.build)})` : ''}`,
      dev.model && `טלפון: ${plain(dev.maker)} ${plain(dev.model)}, אנדרואיד ${plain(dev.android)} (API ${plain(dev.sdk)})`, (dev.webview || dev.browser) && `דפדפן: ${plain(dev.webview || dev.browser)}`,
      ...Object.entries(info).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].filter((x) => x != null && /** @type {any} */ (x) !== false);
    if (focus?.length) head.push('', ...focus);
    const path = (f) => (f?.trail ?? []).map(line).join(' > ');
    const one = (f, i, l) => [`${i + 1}. ${when(f.t)} ${title(f)}: ${cause(f)}${f.n > 1 ? ` (${f.n} פעמים)` : ''}${f.quiet ? ' (נפתר לבד)' : ''}`,
      f.items?.length && (items ? `   מוצרים: ${names(f)}` : `   מוצרים: ${f.items.length + (f.more ?? 0)}, השמות לא צורפו`), extra(f) && `   פרטים: ${extra(f)}`, f.v && f.v !== Sal.version && `   בגרסה ${f.v}`, i < 3 && path(f) && (i && path(f) === path(l[i - 1]) ? '   לפני כן: אותם צעדים' : `   לפני כן: ${path(f)}`)].filter(Boolean).join('\n');
    const tail = [list && ['', `הרשימה (${list.length}):`, ...list.map((x) => `- ${x}`)], speech && heard.length && ['', 'מה נשמע בהקלטות:', ...heard.flatMap((x) => [`${when(x.t)} "${x.said.join(' / ')}"`, `   פורק ל: ${x.rows.join(' | ') || '(כלום)'}`])]].filter(Boolean).flat();
    const chosen = [first, ...rest].filter(Boolean);
    for (let n = Math.min(chosen.length, 15); ; n--) {
      const body = [...head, '', chosen.length ? `תקלות ביומן: ${chosen.length}${n < chosen.length ? `, מוצגות ${n}` : ''}` : 'תקלות ביומן: אין', ...chosen.slice(0, n).map(one), ...(steps.length ? ['', 'הצעדים האחרונים:', ...steps.slice(-12).map(line)] : []), ...tail].join('\n');
      if (body.length < 9000) return body; if (n <= 1) { const cut = '\n(נחתך כאן: הדיווח ארוך מדי)'; return body.slice(0, 9000 - cut.length - 1) + cut; }
    }
  }

  Sal.log = { step, fault, hear, mark, last: (what) => { trim(); return marks.find((m) => m.what === what) ?? null; }, get marks() { trim(); return [...marks].reverse(); }, open, clear, flush, watch, scrub, report, title, cause, extra, names, when, line, get faults() { trim(); return [...faults].reverse(); }, get steps() { return steps; }, get heard() { trim(); return heard; }, get count() { trim(); return faults.filter((f) => !f.quiet).length; }, set clock(f) { now = f; } };
})();
