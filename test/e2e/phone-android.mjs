// ה-APK עצמו, בלי שינוי, בטלפון וירטואלי שכבר דולק (adb). האתרים של הרשתות מופנים לחנויות המדומות שרצות כאן, ב-https,
// דרך קובץ הדגלים של WebView (קיים רק במכשיר פיתוח). מפעילים את המסך דרך DevTools של ה-WebView, ואת אנדרואיד דרך adb.
import { execFileSync, spawnSync } from 'node:child_process'; import { createServer } from 'node:https'; import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { HOSTS, stores } from './stores.mjs';
const PKG = 'io.github.dolevmishali.saver', FAKE = PKG + '.fakes', PORT = 8443, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let DEV = 9333, silent = 0, falls = 1;
const adb = (...a) => { const r = spawnSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28, timeout: a[0] === 'install' ? 180000 : 40000, killSignal: 'SIGKILL' }); silent = r.error?.code === 'ETIMEDOUT' ? silent + 1 : 0; if (silent === 3) { console.log('FAIL הטלפון הווירטואלי קפא ולא עונה ל-adb. המסלולים שנשארו לא רצו.'); process.exit(2); } return (r.stdout + r.stderr).trim(); };
const sh = (cmd) => adb('shell', cmd), q = (t) => `'${t.replace(/'/g, `'\\''`)}'`;
export const kind = 'android';

// חיבור אחד לכל דף
class Page {
  constructor(url) { this.url = url; this.n = 0; this.wait = new Map(); }
  open() { return new Promise((ok, no) => { setTimeout(() => { if (this.ws.readyState !== 1) { this.dead = true; no(new Error('DevTools לא נפתח')); } }, 8000); this.ws = new WebSocket(this.url); this.ws.onopen = () => ok(this); this.ws.onerror = () => no(new Error('DevTools לא ענה')); this.ws.onclose = () => { this.dead = true; for (const f of this.wait.values()) f({ error: { message: 'הדף נסגר' } }); }; this.ws.onmessage = (m) => { const d = JSON.parse(m.data); this.wait.get(d.id)?.(d); this.wait.delete(d.id); }; }); }
  // דף שנסגר לא יענה: אומרים את זה מיד, ולא מחכים 20 שניות על כל שאלה
  send(method, params = {}) { return new Promise((done, no) => { if (this.dead) { no(new Error('הדף נסגר')); return; } const id = ++this.n, t = setTimeout(() => { this.wait.delete(id); no(new Error('אין תשובה מהדף: ' + method)); }, 20000); this.wait.set(id, (d) => { clearTimeout(t); d.error ? no(new Error(d.error.message)) : done(d.result); }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async run(js) { const r = await this.send('Runtime.evaluate', { expression: `JSON.stringify((()=>{${js}})()??null)`, returnByValue: true }); if (r.exceptionDetails) throw new Error('בדף: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return JSON.parse(r.result.value ?? 'null'); }
}

async function tap(re) { sh('uiautomator dump /sdcard/u.xml >/dev/null 2>&1'); const node = sh('cat /sdcard/u.xml').split('<node').find((n) => re.test(n)), b = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (!b) return false; sh(`input tap ${(+b[1] + +b[3]) / 2 | 0} ${(+b[2] + +b[4]) / 2 | 0}`); return true; }

export async function boot(apk) {
  const shots = process.env.SHOTS ?? 'shots'; mkdirSync(shots, { recursive: true }); const net = stores(); let server = null;
  sh('wm dismiss-keyguard; settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put secure show_ime_with_hard_keyboard 0; settings put global hide_error_dialogs 1'); adb('root'); await sleep(3000); adb('wait-for-device');
  await sleep(15000); for (let i = 0; i < 3 && await tap(/text="(?:Close app|Wait)"/); i++) await sleep(2000);   // "Pixel Launcher isn't responding": הטלפון הווירטואלי עצמו איטי בהתחלה, והחלון בולע את כפתור החזרה
  {
    const dir = mkdtempSync(join(tmpdir(), 'tls-')); execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-keyout', dir + '/k', '-out', dir + '/c', '-subj', '/CN=saver-e2e', '-addext', 'subjectAltName=' + Object.keys(HOSTS).map((h) => 'DNS:' + h).join(',')], { stdio: 'ignore' });
    server = createServer({ key: readFileSync(dir + '/k'), cert: readFileSync(dir + '/c') }, async (req, res) => {
      let body = ''; for await (const c of req) body += c; const shop = HOSTS[req.headers.host?.split(':')[0]]; if (!shop) { res.writeHead(404).end(); return; }
      const a = await net.handle(shop, req.method, 'https://' + req.headers.host + req.url, req.headers, body).catch((e) => ({ status: 500, type: 'text/plain', body: String(e) })); if (!a) { res.destroy(); return; }
      res.writeHead(a.status, { 'content-type': a.type ?? 'text/plain', 'cache-control': 'no-store', ...(a.location && { location: a.location }) }).end(a.body ?? '');
    }); await new Promise((r) => server.listen(PORT, '0.0.0.0', r));
    const rules = Object.keys(HOSTS).map((h) => `MAP ${h}:443 10.0.2.2:${PORT}`).join(',');
    writeFileSync(dir + '/flags', `_ --ignore-certificate-errors "--host-resolver-rules=${rules}"\n`); adb('push', dir + '/flags', '/data/local/tmp/webview-command-line'); sh('chmod 644 /data/local/tmp/webview-command-line');
  }
  adb('uninstall', PKG); console.log('התקנה:', adb('install', '-g', apk).split('\n').at(-1), '|', sh('getprop ro.product.cpu.abilist'), '|', sh('dumpsys webviewupdate | grep -m1 "Current WebView package"'));
  if (process.env.FAKES) { console.log('שירותים מדומים:', adb('install', '-r', '-g', process.env.FAKES).split('\n').at(-1)); sh(`settings put secure voice_recognition_service ${FAKE}/.Speech`); console.log(sh(`am start -W -n ${FAKE}/.Draw`).split('\n').at(-1)); await sleep(3000); }

  let ui = null; const pages = new Map();
  const targets = async () => { try { return await (await fetch(`http://127.0.0.1:${DEV}/json`, { signal: AbortSignal.timeout(2500), headers: { connection: 'close' } })).json(); } catch { return []; } };
  async function attach() {
    adb('forward', '--remove-all'); DEV++;   // יציאה חדשה לכל תהליך, כדי לא להיתקע על חיבור לתהליך שנסגר
    for (let i = 0; i < 60; i++) {
      if (i && i % 20 === 0) { console.log('     המסך לא עלה, מפעיל שוב.', sh(`dumpsys activity activities | grep -m3 topResumed`)); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); }
      const pid = sh(`pidof ${PKG}`).split(/\s+/)[0]; if (pid) { adb('forward', `tcp:${DEV}`, `localabstract:webview_devtools_remote_${pid}`); const t = (await targets()).find((x) => x.url.startsWith('https://app.saver.invalid')); if (t) { ui = await new Page(t.webSocketDebuggerUrl).open(); for (let j = 0; j < 60; j++) { if (await ui.run("return !!document.getElementById('sal-auto')&&!document.getElementById('splash')").catch(() => false)) return; if (ui.dead) break; await sleep(250); } } }
      await sleep(500);
    }
    throw new Error('המסך של האפליקציה לא עלה. ' + adb('logcat', '-d', '-t', '40', 'AndroidRuntime:E', 'chromium:E', '*:S'));
  }
  const p = {
    kind, net, out: { errors: [], shared: [] },
    start: async () => { sh(`am start -W -n ${PKG}/.MainActivity`); await attach(); },
    ui: (js) => ui.run(js),
    // Chromium כותב את האחסון לדיסק אחרי כמה שניות, ולכן מחכים לו, ואז סוגרים כמו אנדרואיד: בלי הודעה מראש
    kill: async () => { await sleep(6000); sh(`am force-stop ${PKG}`); pages.clear(); ui = null; await sleep(500); },
    seed: async (data) => { await ui.run(`for(const [k,v] of Object.entries(${JSON.stringify(data)}))localStorage.setItem(k,v)`); },
    page: async (id, js) => { const host = Object.keys(HOSTS).find((h) => HOSTS[h] === id), t = (await targets()).find((x) => x.url.includes('//' + host)); if (!t) return null; let g = pages.get(t.id); if (!g || g.dead) { g = await new Page(t.webSocketDebuggerUrl).open().catch((e) => { console.log(`     ${id}: ${e.message} (${t.url})`); return null; }); if (!g) return null; pages.set(t.id, g); } return g.run(js).catch(() => null); },
    signIn: async () => { await p.page('shufersal', "document.getElementById('enter').click()"); },
    shown: () => ui.run("const s=Sal.log.steps.filter((x)=>x.step==='page').at(-1);return s?.kind==='open'?s.store:null"),
    back: async () => { sh('input keyevent BACK'); await sleep(500); },
    share: async (text) => { sh(`am start -W -a android.intent.action.SEND -t text/plain -n ${PKG}/.MainActivity --es android.intent.extra.TEXT ${q(text)}`); await sleep(500); },
    say: async () => { await sleep(1500); },   // המשפט נאמר על ידי שירות הדיבור המדומה (fakes/src/Speech.java)
    denyMic: async () => { await sleep(6000); /* כמו ב-kill: אנדרואיד סוגר את האפליקציה כשמבטלים הרשאה */ sh(`pm revoke ${PKG} android.permission.RECORD_AUDIO`); sh(`pm set-permission-flags ${PKG} android.permission.RECORD_AUDIO user-fixed`); await sleep(1500); await attach(); },
    small: async (on) => { sh(on ? 'wm size 720x1280; wm density 320' : 'wm size reset; wm density reset'); await sleep(2500); },
    // בוחרים בגלריה של אנדרואיד את התמונה שהאפליקציה המדומה ציירה
    takePhoto: async (h) => { await h.click('גלריה'); for (let i = 0; i < 30; i++) { await sleep(1000); if (await tap(/content-desc="[^"]*(?:Photo|photo|Media)[^"]*taken[^"]*"|content-desc="Photo[^"]*"/)) break; } await sleep(1500); await tap(/text="(?:Add|Done|Select)[^"]*"/); },
    upgrade: process.env.OLD_APK && (async () => {
      const { oldList } = await import('./old-0.9.2.mjs'); sh(`am force-stop ${PKG}`); adb('uninstall', PKG); console.log('     0.9.2:', adb('install', '-g', process.env.OLD_APK).split('\n').at(-1)); await p.start(); await oldList(p); await p.kill();
      const said = adb('install', '-r', '-g', apk).split('\n').at(-1); if (!/Success/.test(said)) throw new Error('ההתקנה מעל 0.9.2 נכשלה: ' + said); net.log.length = 0; await p.start();
    }),
    shot: async (name) => { await sleep(500); const r = spawnSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }); writeFileSync(join(shots, name + '.png'), r.stdout); },
    why: () => { const died = sh(`pidof ${PKG}`) ? '' : 'האפליקציה לא רצה. ', exits = sh(`dumpsys activity exit-info ${PKG}`); console.log('     ' + died + sh(`dumpsys activity exit-info ${PKG} | grep -E 'reason=|description=|status=' | head -6; logcat -d | grep -E 'ActivityManager: (Killing|Process) .*saver|lowmemorykiller.*saver|libc    : Fatal|Force finishing.*saver' | tail -6; cmd appops get ${FAKE} RECORD_AUDIO; dumpsys activity services ${FAKE} | grep -E 'ServiceRecord|isForeground|foregroundServiceType|WhileInUse' | head -8; logcat -d -b crash | grep -A6 fakes | head -12`).replace(/\n/g, '\n     ')); const n = exits.split('DEPENDENCY DIED').length, more = n > falls; falls = n; return more; },
    close: async () => { const crash = adb('logcat', '-d', '-b', 'crash').split('\n').filter((l) => l.includes(PKG)); if (crash.length) { console.log('     קריסה:', crash.slice(0, 4).join('\n     ')); adb('logcat', '-b', 'crash', '-c'); } }
  };
  p.tap = tap; p.sh = sh;
  return { fresh: async () => { net.reset(); ui = null; pages.clear(); sh(`am force-stop ${PKG}; pm clear ${PKG}; pm grant ${PKG} android.permission.RECORD_AUDIO; am start-foreground-service -n ${FAKE}/.Keep`); await sleep(1000); await p.start(); return p; }, close: async () => { server?.close(); server?.closeAllConnections?.(); } };
}
