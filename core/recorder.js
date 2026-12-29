// לולאת ההקלטה. שירותי זיהוי דיבור מפסיקים אחרי כל שקט קצר, ולכן מתחילים מחדש עד שהמשתמש עוצר.
// engine.start(lang, onDevice, cb) -> { stop, cancel }. cb מקבל: ready | level | partial | final | error (code) | left (reason).
// כאן נשמר רק טקסט. הקול עצמו לא מגיע לקוד הזה: שירות הדיבור מקליט, ומחזיר מילים.
(() => {
  const Sal = globalThis.Sal;
  const QUIET = 45000, WAIT = 2500, TRIES = 3;
  const AGAIN = new Set(['client', 'busy', 'gone']), SILENT = new Set(['no-match', 'no-speech']);

  function recorder(engine, { lang, onDevice, onstate, onpartial, onsegment, onlevel = (/** @type {number} */ level) => {}, now = Date.now, later = setTimeout, clear = clearTimeout }) {
    let state = 'idle', session = null, partial = '', heard = 0, fails = 0, timer = null, closing = null, turn = 0;
    const set = (next, reason = null) => { if (state !== next || reason) { state = next; onstate(next, reason); } };
    const show = (text) => { if (text !== partial) { partial = text; onpartial(text); } };
    const drop = () => { turn++; clear(timer); timer = null; const s = session; session = null; s?.cancel(); };
    function keep(text, confidence, cut) { show(''); if (text) { heard = now(); onsegment({ text, unclear: confidence > 0 && confidence < .5, cut }); } }

    // מפסיק הכול. מה שנשמע ועוד לא אושר על ידי השירות נשמר ומסומן כקטוע, ולא נזרק.
    function halt(reason) { const text = partial; drop(); keep(text, 0, true); const done = closing; closing = null; set('paused', reason); done?.(); }
    function begin() {
      const mine = ++turn, t0 = now(); show('');
      const on = (e) => {
        if (mine !== turn) return;   // תשובה מאוחרת של סיבוב שכבר בוטל
        if (e.type === 'ready') { if (state === 'starting') set('listening'); return; }
        if (e.type === 'level') { onlevel(e.level); return; }
        if (e.type === 'partial') { if (e.text) { heard = now(); fails = 0; show(e.text); } return; }
        if (e.type === 'left') { halt(e.reason); return; }
        session = null; turn++; clear(timer); timer = null;
        if (e.type === 'final') { keep(e.text || partial, e.confidence, !e.text); fails = 0; }
        else if (SILENT.has(e.code)) { if (partial) keep(partial, 0, true); fails = now() - t0 < 400 ? fails + 1 : 0; }   // חוזר מיד שוב ושוב: משהו תקוע
        else if (AGAIN.has(e.code)) { if (partial) keep(partial, 0, true); fails++; Sal.log?.step('speech', { kind: e.code, fails }); }
        else { halt(e.code); return; }
        if (closing) { halt(null); return; }
        if (fails >= TRIES) { halt('failed'); return; }
        if (now() - heard > QUIET) { halt('quiet'); return; }
        timer = later(begin, fails ? 300 * fails : 30);
      };
      try { session = engine.start(lang, onDevice, on); } catch (e) { Sal.log?.fault('speech', { kind: 'failed', error: e, onDevice }); halt('failed'); }
    }
    return {
      get state() { return state; }, get partial() { return partial; },
      start() { if (state === 'starting' || state === 'listening') return; drop(); closing = null; fails = 0; heard = now(); set('starting'); begin(); },
      // עצירה: מחכים לנוסח הסופי של המילים האחרונות, ולא יותר מ-2.5 שניות
      stop() {
        if (state !== 'starting' && state !== 'listening') return Promise.resolve();
        return new Promise((done) => { closing = done; clear(timer); if (!session) { halt(null); return; } set('finishing'); session.stop(); timer = later(() => halt(null), WAIT); });
      },
      // זורק את מה שנשמע עכשיו וממשיך להקשיב
      skip() { const on = state === 'starting' || state === 'listening'; drop(); show(''); if (on) { set('starting'); begin(); } },
      close() { const done = closing; closing = null; drop(); show(''); state = 'idle'; done?.(); }
    };
  }
  Sal.recorder = recorder;
})();
