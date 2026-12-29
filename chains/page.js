// משותף למתאמים: פנייה לאתר, ושגיאה שיודעת לומר ליומן מה קרה (info), בלי תוכן של הדף.
// נטען גם בתוך דף הרשת (build-assets.mjs) וגם במסך שלנו. info: רק שדות שהיומן מכיר, ראו core/log.js.
(() => {
  const Sal = (globalThis.Sal ??= {});
  const fail = (text, info) => Object.assign(new Error(text), { info });
  // איזה דף זה, במילה אחת. דף חסימה קצר, ובדף רגיל וארוך של חנות אפשר למצוא "captcha" גם כשהכול תקין.
  function look(html, url = '') {
    const t = String(html ?? ''); if (/\/login/.test(url)) return 'login';
    if (t.length > 40000) return 'other';
    return /captcha|cf-chl|challenge-platform|incapsula|imperva|datadome|perimeterx|robot|רובוט/i.test(t) ? 'bot' : /access denied|forbidden|blocked|not authorized|הגישה נחסמה|אין הרשאה/i.test(t) ? 'denied' : /maintenance|temporarily unavailable|תחזוקה/i.test(t) ? 'repair' : t.replace(/<[^>]*>/g, '').trim() ? 'other' : 'blank';
  }
  const kindOf = (r) => ({ status: r.status, type: r.headers?.get?.('content-type') ?? null, redirected: !!r.redirected || null });
  async function ask(url, options) {
    const t0 = Date.now();
    try { return await fetch(url, { ...options, signal: options?.signal ?? AbortSignal.timeout?.(25000) }); } catch (e) { throw fail(e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'האתר לא ענה בזמן. נסו שוב' : 'אין חיבור לאתר. בדקו את האינטרנט ונסו שוב', { kind: e?.name === 'TimeoutError' ? 'timeout' : 'net', ms: Date.now() - t0 }); }
  }
  async function refused(r, text) { const page = look(await r.text().catch(() => ''), r.url); return fail(text, { kind: 'http', ...kindOf(r), page }); }
  async function json(r) { const t = await r.text(); try { return JSON.parse(t); } catch { throw fail('האתר החזיר תשובה לא צפויה. נסו שוב עוד מעט', { kind: 'not-json', ...kindOf(r), page: look(t, r.url) }); } }
  Sal.site = { fail, look, ask, refused, json, kindOf };
})();
