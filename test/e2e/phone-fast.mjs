// "טלפון" מהיר בלי אנדרואיד: ה-index.html של ה-APK עצמו בתוך jsdom, עם SaverNative מדומה. כל אתר רשת הוא חלון נפרד עם אחסון משלו.
import { JSDOM, VirtualConsole } from 'jsdom';
import { HOSTS, stores } from './stores.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), PAGES = { shufersal: 'https://www.shufersal.co.il', ramilevy: 'https://www.rami-levy.co.il', carrefour: 'https://www.carrefour.co.il' };
export const kind = 'fast';
export async function phone(html, { device = {}, photo = null, mic = 'granted' } = {}) {
  const net = stores(), disk = { ui: {}, shops: {} }, out = { shared: [], copied: [], errors: [] }; let ui, shops = {}, shown = null, shared = null, voice = null, alive = true, held = false;
  const keep = (id) => { const w = shops[id]?.window; if (w && w.location.href !== 'about:blank') disk.shops[id] = { ...w.localStorage }; };
  async function open(id, url, tries = 0) {
    const u = new URL(url), r = await net.handle(id, 'GET', u.href).catch(() => null); if (!alive) return;
    if (r?.status === 302 && tries < 4) return open(id, new URL(r.location, u).href, tries + 1);
    keep(id); shops[id]?.window.close(); const vc = new VirtualConsole();
    if (r && r.status >= 400) ui.window.__saverFault?.('page', { store: id, kind: 'http', status: r.status });
    shops[id] = new JSDOM(r?.body ?? '', { url: u.href, runScripts: 'dangerously', virtualConsole: vc, beforeParse(w) {
      for (const [k, v] of Object.entries(disk.shops[id] ?? {})) w.localStorage.setItem(k, v);
      w.performance.getEntriesByType = () => [];
      w.fetch = async (to, o = {}) => { let at = new URL(to, w.location.href), a = null; const headers = Object.fromEntries(Object.entries(o.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])); for (let i = 0; i < 4; i++) { a = await net.handle(HOSTS[at.host] ?? id, i ? 'GET' : o.method ?? 'GET', at.href, headers, o.body); if (a?.status !== 302) break; at = new URL(a.location, at); } if (!a) throw new TypeError('Failed to fetch'); return { ok: a.status < 300, status: a.status, url: at.href, redirected: false, headers: new Map([['content-type', a.type]]), text: async () => a.body, json: async () => JSON.parse(a.body) }; };
    } });
  }
  const N = {
    eval: (id, n, js) => setTimeout(async () => { if (!alive) return; if (!shops[id]) shops[id] = new JSDOM('', { url: 'about:blank', runScripts: 'outside-only' }); let v = null; try { v = shops[id].window.eval(js); } catch { v = null; } ui.window.__saver?.(n, v ?? null); }, 2),
    load: (id, url) => setTimeout(() => open(id, url), 10), show: (id) => { shown = id; }, hide: () => { shown = null; }, signOut: (id) => { shops[id]?.window.close(); delete shops[id]; delete disk.shops[id]; net.signedIn = false; },
    shared: () => { const s = shared; shared = null; return s; }, device: () => JSON.stringify({ app: 'e2e', ...device }), crashes: () => '[]', share: (t) => out.shared.push(t), copy: (t) => out.copied.push(t), fetchPage() {}, appSettings() {},
    voiceInfo: (n) => setTimeout(() => ui.window.__saver(n, { available: true, allowed: mic === 'granted', onDevice: true, service: 'בדיקה' })), voiceAllow: (n) => setTimeout(() => ui.window.__saver(n, mic)),
    voiceStart: (turn) => { voice = { turn }; setTimeout(() => ui.window.__saverVoice({ type: 'ready', turn })); }, voiceStop: (turn) => setTimeout(() => ui.window.__saverVoice({ type: 'error', code: 'no-match', turn })), voiceCancel() {},
    photo: (n) => setTimeout(() => ui.window.__saver(n, { preview: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' })), photoWaiting: (n) => setTimeout(() => ui.window.__saver(n, null)), photoLook: (n) => { if (!held) setTimeout(() => ui.window.__saver(n, photo ?? { error: 'look' }), 20); }, photoDrop() {}
  };
  async function start() {
    alive = true; const vc = new VirtualConsole(); vc.on('jsdomError', (e) => { if (!/Could not parse CSS|Not implemented/.test(e.message)) out.errors.push(e.message + (e.detail?.stack ?? '')); });
    ui = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.saver.invalid/', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.SaverNative = N; w.Element.prototype.scrollIntoView = () => {}; w.Image = class { width = 400; height = 300; set src(v) { setTimeout(() => this.onload?.()); } }; w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true }); for (const [k, v] of Object.entries(disk.ui)) w.localStorage.setItem(k, v); } });
    await sleep(60);
  }
  const p = {
    kind, net, out, start, ui: async (js) => { const v = ui.window.eval(`JSON.stringify((()=>{${js}})()??null)`); return JSON.parse(v); },
    // הריגה: מה שנשמר עד עכשיו נשאר, ושום דבר לא רץ אחריה
    kill: async () => { disk.ui = { ...ui.window.localStorage }; for (const id of Object.keys(shops)) { keep(id); shops[id].window.close(); } shops = {}; shown = null; alive = false; ui.window.close(); },
    seed: async (data) => { Object.assign(disk.ui, data); if (alive) for (const [k, v] of Object.entries(data)) ui.window.localStorage.setItem(k, v); }, storage: async () => ({ ...ui.window.localStorage }),
    page: async (id, js) => { const w = shops[id]?.window; return w ? JSON.parse(w.eval(`JSON.stringify((()=>{${js}})()??null)`)) : null; },
    signIn: async () => { await net.handle('shufersal', 'POST', PAGES.shufersal + '/online/he/login'); await open('shufersal', PAGES.shufersal + '/online/he/'); },
    shown: async () => shown, back: async () => { if (shown) { shown = null; ui.window.__saverClosed(); } else ui.window.__saverBack(); },
    share: async (text) => { shared = text; ui.window.__saverShared(); },
    say: async (partial, final) => { while (!voice) await sleep(20); const { turn } = voice; voice = null; ui.window.__saverVoice({ type: 'partial', text: partial, turn }); await sleep(20); ui.window.__saverVoice({ type: 'final', text: final, confidence: .8, turn }); },
    hold: (on) => { held = on; }, shot: async () => {}, close: async () => { alive = false; for (const s of Object.values(shops)) s.window.close(); ui?.window.close(); }
  };
  return p;
}
