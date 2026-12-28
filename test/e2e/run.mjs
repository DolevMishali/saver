// npm run e2e: כל המסלולים על ה-HTML שנכנס ל-APK. npm run e2e -- --apk Saver.apk: אותם מסלולים על ה-APK עצמו, בטלפון וירטואלי שכבר דולק (adb).
// --part 1/3: שליש מהמסלולים, כדי להריץ במקביל. npm run e2e -- כניסה: רק מסלולים שהשם שלהם מכיל "כניסה".
import { execFileSync } from 'node:child_process'; import { existsSync, mkdtempSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { SCENES, hands } from './scenes.mjs';
const args = process.argv.slice(2), at = args.indexOf('--apk'), apk = at >= 0 ? args.splice(at, 2)[1] : null, slice = args.indexOf('--part'), [part, parts] = slice >= 0 ? args.splice(slice, 2)[1].split('/').map(Number) : [1, 1], only = args.filter((a) => !a.startsWith('--')), here = (f) => fileURLToPath(new URL(f, import.meta.url));
// מה שהזיהוי בטלפון מחזיר (Sight.java): אריזה אחת ברורה, ואחת שלא בטוח מה היא. נתונים מומצאים, לא תמונה אמיתית.
const word = (t, x, y, h = .06, c = .95) => ({ t, c, x, y, w: .3, h });
const SEEN = { turn: 0, ms: [50, 300, 400], items: [{ k: 26, s: .9, b: [.05, .1, .45, .9] }, { k: 26, s: .9, b: [.55, .1, .95, .9] }], texts: [word('פסטה', .25, .4, .12), word('פנה', .25, .55, .08), word('500 גרם', .25, .8), word('תה', .75, .4, .05, .62)] };
let open, lanes = 8, close = async () => {};
if (apk) { const { boot } = await import('./phone-android.mjs'); const x = await boot(apk); open = x.fresh; close = x.close; lanes = 1; }
else {
  const { phone } = await import('./phone-fast.mjs'), out = join(mkdtempSync(join(tmpdir(), 'saver-')), 'index.html'); execFileSync('node', [here('../../android/build-assets.mjs'), out]); const html = readFileSync(out, 'utf8');
  open = async (name) => { const p = await phone(html, { mic: /סירוב/.test(name) ? 'denied' : 'granted', photo: SEEN }); p.takePhoto = async (h) => h.click('לצלם'); await p.start(); return p; };
}
process.on('unhandledRejection', (e) => { stray.push(e); }); const stray = [];
const names = Object.keys(SCENES).filter((n) => !only.length || only.some((o) => n.includes(o))).filter((_, i) => i % parts === part - 1), bad = [], again = new Set(); let next = 0;
await Promise.all(Array.from({ length: lanes }, async () => {
  while (next < names.length) {
    const name = names[next++], t0 = Date.now(); let p, late = 0;
    try { await Promise.race([(async () => { p = await open(name); await SCENES[name](p, hands(p)); })(), new Promise((_, no) => { late = setTimeout(() => no(new Error('המסלול נתקע יותר מארבע דקות')), 240000); })]); if (p.out?.errors.length) throw new Error('שגיאה בדף: ' + p.out.errors[0]); console.log(`ok   ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }
    catch (e) { bad.push(name); console.log(`FAIL ${name}\n     ${String(e.stack ?? e).split('\n').slice(0, 9).join('\n     ')}`); await p?.shot?.('fail-' + bad.length).catch(() => {}); if (p?.why?.() && !again.has(name)) { again.add(name); bad.pop(); names.push(name); console.log('     שירות של אנדרואיד נפל וסגר איתו את האפליקציה, לא באשמתה. המסלול ירוץ שוב בסוף, פעם אחת.'); } }
    finally { clearTimeout(late); await p?.close?.(); }
  }
}));
for (const e of stray) { bad.push('שגיאה שאף אחד לא תפס'); console.log('FAIL שגיאה שאף אחד לא תפס\n    ', String(e?.stack ?? e).slice(0, 600)); }
await close(); console.log(`\n${names.length - again.size - bad.filter((b) => names.includes(b)).length} מתוך ${names.length - again.size} עברו${bad.length ? '. נכשלו:\n' + bad.join('\n') : ''}`); process.exit(bad.length ? 1 : 0);
