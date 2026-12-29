// מסלולי הקנייה, מהפתיחה ועד דף התשלום. אותם מסלולים רצים על ה-HTML של ה-APK (phone-fast.mjs) ועל ה-APK עצמו בטלפון וירטואלי (phone-android.mjs).
// אף מסלול לא לוחץ על הזמנה או על תשלום. need: יכולת שקיימת רק באחד ה"טלפונים".
import assert from 'node:assert/strict';
import { barcode, idOf } from './stores.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = "const root=document.getElementById('sal-auto').shadowRoot,panel=root.querySelector('.panel'),top=root.querySelector('.veil')??root.querySelector('.stage'),B=(t)=>[...top.querySelectorAll('button,a')].filter((b)=>!b.closest('[hidden]')&&(b.textContent.includes(t)||b.getAttribute('aria-label')===t));";

export function hands(p) {
  const text = () => p.ui(ROOT + "return [...root.querySelectorAll('.stage,.veil')].map((e)=>[...e.querySelectorAll('textarea,input')].map((x)=>x.value).join(' ')+' '+e.textContent).join(' | ')");
  const until = async (what, ms = 45000) => { const t = Date.now(); for (;;) { const ok = typeof what === 'function' ? await what() : (await text()).includes(what); if (ok) return ok; if (Date.now() - t > ms) throw new Error(`לא הופיע: ${what}\nעל המסך: ${(await text()).slice(0, 900)}`); await sleep(p.kind === 'fast' ? 25 : 150); } };
  const can = (t) => p.ui(ROOT + `return B(${JSON.stringify(t)}).some((b)=>!b.disabled)`);
  // exact: הכפתור הראשון, ולא האחרון
  const click = async (t, { first = false } = {}) => { await until(() => can(t)).catch((e) => { throw new Error(`אין כפתור: ${t}\n${e.message}`); }); await p.ui(ROOT + `const b=B(${JSON.stringify(t)}).filter((b)=>!b.disabled);b.at(${first ? 0 : -1}).click()`); await sleep(40); };
  const type = (t) => p.ui(ROOT + `const a=root.querySelector('.add textarea');a.value=${JSON.stringify(t)};a.dispatchEvent(new Event('input'));root.querySelector('.act1').click()`);
  const row = (q) => p.ui(ROOT + `const li=[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes(${JSON.stringify(q)}));return li&&li.textContent`);
  const ready = () => until(() => p.ui(ROOT + "const b=root.querySelector('.dock .go');return !!b&&!b.disabled"));
  const list = async (t) => { await type(t); await ready(); };
  // הלחצן של רשת אחת במסך ההשוואה
  const offer = async (shop, t) => { await until(() => p.ui(ROOT + `return [...top.querySelectorAll('.offer')].some((o)=>o.querySelector('strong').textContent===${JSON.stringify(shop)})`)); return p.ui(ROOT + `const o=[...top.querySelectorAll('.offer')].find((o)=>o.querySelector('strong').textContent===${JSON.stringify(shop)});const b=${t ? `[...o.querySelectorAll('button')].find((b)=>b.textContent.includes(${JSON.stringify(t)}))` : 'null'};if(b){b.click();return true}return o.textContent`); };
  const faults = () => p.ui('return Sal.log.faults');
  return { text, until, can, click, type, row, ready, list, offer, faults };
}
// פותח את ההשוואה וממלא ברשת אחת, כולל כרטיסיות הבדיקה אם יש
async function fill(p, h, shop) {
  await h.click('השוואת מחירים'); await h.until('השוואה לפי מוצר').catch(() => {});
  assert.equal(await h.offer(shop, `סל ב${shop}`).catch(() => null) || await h.offer(shop, `הסל ב${shop}`), true, `אין כפתור מילוי ל${shop}`);
}
async function cards(p, h) {   // מאשר כל כרטיס, כמו משתמש שבדק
  for (let i = 0; i < 12; i++) { if (!(await h.text()).includes('רגע לפני שממלאים') && !(await h.text()).includes('למלא את הסל')) return; await p.ui(ROOT + "const b=[...root.querySelectorAll('.dock .go')].find((b)=>!b.disabled);b&&b.click()"); await sleep(120); }
}
// בפעם הראשונה יש מסך הסבר לפני ההקלטה
async function record(p, h) { await h.until(async () => /להתחיל להקליט|מקשיב|אין גישה/.test(await h.text())); if (await h.can('להתחיל להקליט')) await h.click('להתחיל להקליט'); }
const cartOf = (p, shop) => Object.fromEntries(shop === 'carrefour' ? [...[...p.net.carts.carrefour.values()].at(-1) ?? []] : p.net.carts[shop]);
const BASIC = "חלב 3% 1 ליטר, קוטג' 5%, שני ביצים L";

// פותח את השורה של רשת אחת, ומחליף בה למוצר אחר מהרשימה "מוצר אחר"
const line = (p, q, shop) => p.ui(ROOT + `[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes(${JSON.stringify(q)})).querySelectorAll('.storeLine').forEach((b)=>{if(b.textContent.startsWith(${JSON.stringify(shop)}))b.click()})`);
async function swap(p, h, q, shop, name, brand = '') {
  const li = `[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes(${JSON.stringify(q)}))`, item = `[...(${li}?.querySelectorAll('.others button')??[])].find((b)=>b.textContent.includes(${JSON.stringify(name)})&&b.textContent.includes(${JSON.stringify(brand)}))`;
  await h.ready(); await line(p, q, shop); await h.until(() => p.ui(ROOT + `const b=${item};if(b)return true;const o=[...(${li}?.querySelectorAll('button')??[])].find((b)=>b.textContent==='מוצר אחר');if(o)o.click();return false`)); await p.ui(ROOT + `${item}.click()`);
}
const pack = async (p, h, brand) => { await h.until('בחרו אריזה אחת'); await p.ui(ROOT + `[...root.querySelectorAll('.list .chip')].find((b)=>b.textContent.includes('1 ליטר')&&b.textContent.includes(${JSON.stringify(brand)})).click()`); await h.ready(); };
const later = (p) => p.ui('const now=Date.now.bind(Date);Date.now=()=>now()+180000');
const KIWI = 'קיוו', PITAYA = 'פיטא', TUNA = 'טונ';   // המפתחות שבהם נשמרת בחירה (core/text.js)

export const SCENES = {
  async 'פתיחה ראשונה: שאלה אחת, בלי כניסה, שתי רשתות, ובלי שום פנייה לקרפור'(p, h) {
    await h.until('מה צריך לקנות?'); await p.shot('01-first'); await h.list(BASIC);
    assert.match(await h.row("קוטג'"), /שופרסל/); assert.match(await h.row("קוטג'"), /רמי לוי/); assert.doesNotMatch(await h.text(), /נכנסים פעם אחת|קרפור/);
    assert.equal(p.net.calls('carrefour'), 0); await p.shot('02-list');
  },
  async 'רשימה עם מוצר עמום: השאלה ליד המוצר, והרשימה והשאלה חוזרות אחרי סגירה'(p, h) {
    await h.type("חלב 3% 1 ליטר, שמנת, קוטג' 5%"); await h.until('איזו שמנת?'); await p.shot('03-question'); await sleep(500); await p.kill(); await p.start();
    await h.until('איזו שמנת?'); assert.match(await h.text(), /קוטג/); await h.click('לבישול'); await h.until(async () => /15%|לבישול/.test(await h.row('שמנת') ?? '') && !(await h.text()).includes('איזו שמנת?')); await h.ready();
    await sleep(500); await p.kill(); await p.start(); await h.ready(); assert.match(await h.row('שמנת'), /לבישול/); assert.doesNotMatch(await h.text(), /איזו שמנת\?/);
  },
  async 'אותו מוצר לפי ברקוד: סלים מלאים, מי זול ובכמה, והמשלוח בתוך הסכום'(p, h) {
    await h.list(BASIC); await h.click('השוואת מחירים'); await h.until('רמי לוי זול ב-1.50 ₪, כולל משלוח'); const t = await h.text(); await p.shot('04-compare');
    assert.match(t, /שופרסל77\.90 ₪ כולל משלוחרמי לוי76\.40 ₪ כולל משלוח/); assert.match(t, /בכל השורות זה בדיוק אותו מוצר, לפי ברקוד/); assert.match(t, /76\.40 ₪כולל משלוח · מוצרים 40\.50 ₪ \+ משלוח 35\.90 ₪/); assert.match(t, /מינימום לא ידוע/);
    await h.click('השוואה לפי מוצר'); await h.until('אותו מוצר בדיוק'); await p.shot('05-matrix');
  },
  async 'משלוח לא ידוע ברשת אחת: כתוב "לפני משלוח" ליד הסכום, ואין הכרזה מי זול בלי לומר את זה'(p, h) {
    await p.ui("Sal.registry.find((c)=>c.id==='ramilevy').delivery=null"); await h.list(BASIC); await h.click('השוואת מחירים'); await h.until('רמי לוי זול ב-1.50 ₪, לפני משלוח'); const t = await h.text();
    assert.match(t, /שופרסל42\.00 ₪ לפני משלוחרמי לוי40\.50 ₪ לפני משלוחלא ידוע כמה עולה המשלוח ברמי לוי/); assert.doesNotMatch(t, /77\.90/); assert.match(t, /40\.50 ₪מוצרים בלבד, לפני משלוח/); 
    await h.click('השוואה לפי מוצר'); await h.until('זול ב-1.50 ₪, לפני משלוח');
  },
  async 'אחרי המילוי: מוצרים, משלוח וסך לתשלום כמו בסל של האתר, ומה ששונה נאמר'(p, h) {
    p.net.carts.ramilevy.set(idOf('ramilevy', 'פסטה פנה'), 2); await h.list(BASIC); p.net.raised["קוטג' 5%"] = 6.8; await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('סך הכול לתשלום בסל באתר'); const t = await h.text(); await p.shot('26-site-total');
    assert.match(t, /סך הכול לתשלום בסל באתר88\.40₪מוצרים52\.50 ₪משלוח35\.90 ₪/); assert.match(t, /יש גם מה שלא מילאתי עכשיו: פסטה פנה/); assert.match(t, /מחיר שונה באתר: קוטג' 5% 6\.80 ₪, וכאן 5\.80 ₪/);
  },
  async 'הסל באתר לא נקרא: נשאר סכום משוער עם משלוח, ולא סכום שלא מסתדר'(p, h) {
    p.net.oddTotal = 50; await h.list(BASIC); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסכום הסופי באתר'); assert.match(await h.text(), /סך הכול משוער, כולל משלוח76\.40₪מוצרים40\.50 ₪משלוח35\.90 ₪/);
  },
  async 'מתכון: כל המצרכים נמצאים, המוצר הפשוט נבחר, ומה שלא סומן לא נכנס לרשימה ולא לסל'(p, h) {
    const has = (q) => p.ui(ROOT + `const b=[...top.querySelectorAll('.ing')].find((b)=>b.textContent.includes(${JSON.stringify(q)}));return b&&[b.getAttribute('aria-checked'),b.disabled,b.textContent]`);
    await h.click('ממתכון'); await p.ui(ROOT + "top.querySelector('textarea').value=['כוס וחצי קמח רגיל','כפית ושלושת רבעי אבקת אפייה','3 כפות סוכר','חצי כפית מלח','ביצה, טרופה','3 כפות (45 גרם) חמאה מומסת','כוס-כוס ורבע חלב'].join('\\n')"); await h.click('למצוא את המרכיבים'); await h.until('מורידים את הסימון'); await p.shot('27-recipe');
    for (const [q, on] of [['קמח חיטה לבן', 'true'], ['אבקת אפייה', 'true'], ['סוכר לבן', 'false'], ['מלח שולחן', 'false'], ['ביצים L', 'true'], ['חמאה', 'true'], ['חלב 3%', 'true']]) { const b = await has(q); assert.ok(b, `חסר: ${q}`); assert.equal(b[0], on, q); }
    assert.doesNotMatch(await h.text(), /מלח לימון|סוכר וניל|קמח תופח|לא נמצא בסופר/);
    await h.click('הוספת 5 מוצרים לרשימה'); await h.ready(); assert.equal(await p.ui('return JSON.parse(localStorage.getItem("sal:items")??"[]").length||null') ?? 5, 5); const t = await h.text(); assert.doesNotMatch(t, /מלח|סוכר/);
    // השאלות מופיעות אחת אחרי השנייה, כל אחת כשהחיפוש שלה נגמר
    for (let i = 0; i < 60; i++) { const t = await h.text(); if (/איזה חלב/.test(t)) await h.click('3%', { first: true }); else if (/איזו אריזה להשוות/.test(t) && await h.can('1 ליטר · ')) await h.click('1 ליטר · ', { first: true }); else if (/איזה גודל ביצים/.test(t) && await h.can('L')) await h.click('L', { first: true }); else if (!/מחפש|בודקים מחיר|בחרו|ממתין לבחירה/.test(t)) break; await sleep(300); }
    await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until(async () => /הסל מוכן|הסל התמלא/.test(await h.text())); const cart = cartOf(p, 'ramilevy'); for (const q of ['מלח שולחן', 'מלח לימון', 'סוכר לבן', 'סוכר וניל']) assert.equal(cart[idOf('ramilevy', q)], undefined, q); assert.equal(cart[idOf('ramilevy', 'קמח חיטה לבן')], 1); assert.equal(cart[idOf('ramilevy', 'חמאה')], 1); assert.equal(Object.keys(cart).length, 5);
  },
  async 'סוכר ונייר טואלט בשלוש רשתות: אותה חברה ואותו גודל בכולן, גם כשכל רשת מציעה קודם משהו אחר'(p, h) {
    p.net.sizes = true; await h.click('הגדרות'); await h.click('קרפור', { first: true }); await h.until('בניסיון. אם משהו לא עובד'); await p.back(); await h.list('סוכר, נייר טואלט');
    await h.until(async () => /קרפור1 · 5\.10/.test(await h.row('סוכר')) && /שופרסל1 · 39\.90 ₪רמי לוי1 · 37\.90 ₪קרפור1 · 40\.30/.test(await h.row('נייר טואלט')));
    assert.match(await h.row('סוכר'), /אותה חברה ואותו גודל/); assert.match(await h.row('נייר טואלט'), /אותה חברה ואותו גודל/); assert.doesNotMatch(await h.text(), /אריזות שונות|צנצנת/); await p.shot('28-like-home');
    await h.click('השוואת מחירים'); await h.until('2 מוצרים מאותה חברה ובאותו גודל'); const t = await h.text(); assert.match(t, /רמי לוי זול ב-2\.20 ₪, כולל משלוח/); assert.match(t, /42\.60 ₪/); assert.match(t, /קרפור81\.30 ₪ כולל משלוח · מתחת למינימום/); await h.click('השוואה לפי מוצר'); await h.until('המוצרים ברי השוואה, אבל בקרפור הסל קטן ממינימום ההזמנה'); await p.shot('29-like-matrix');
  },
  async 'אין אותו גודל: מחיר ליחידה, לא נכלל בהכרזה, וגודל לא ידוע הוא לא "בסדר"'(p, h) {
    p.net.sizes = true; await h.list("קוטג' 5%, מגבונים לחים, ספריי ניקוי"); await h.until(async () => (await h.row('מגבונים')).includes('אריזות שונות'));
    assert.match(await h.row('מגבונים'), /שופרסל 72 .*רמי לוי 64 .*שופרסל 0\.20 ₪ · רמי לוי 0\.10 ₪/); assert.match(await h.row('ספריי'), /הגודל לא ידוע/); assert.doesNotMatch(await h.row("קוטג'"), /אריזות|גודל/); await p.shot('30-unlike-home');
    await h.click('השוואת מחירים'); await h.until('רמי לוי זול ב-0.10 ₪ ב-1 מתוך 3 מוצרים'); const t = await h.text(); assert.match(t, /לא נכלל בסכומים, באף רשת \(2\):מגבונים לחים: אריזות שונותספריי ניקוי: הגודל לא ידוע/); assert.match(t, /שופרסל5\.90 ₪ לפני משלוחרמי לוי5\.80 ₪ לפני משלוח/); await p.shot('31-unlike-compare');
    await h.click('השוואה לפי מוצר'); await h.until('לא נכלל בסכומים, באף רשת: מגבונים לחים (אריזות שונות), ספריי ניקוי (הגודל לא ידוע). במה שנמכר אחרת בכל רשת מוצג מחיר ליחידה'); assert.match(await h.text(), /0\.20ליחידה|0\.20למגבון/); await p.shot('32-unlike-matrix');
  },
  async 'שני חצאי קילו מול קילו: אותה כמות בשתי הרשתות, והכפתורים שומרים עליה'(p, h) {
    p.net.sizes = true; await h.list('פסטה קצרה'); await h.until(async () => /שופרסל2 · 10\.00 ₪רמי לוי1 · 9\.00/.test(await h.row('פסטה'))); assert.match(await h.row('פסטה'), /אותה חברה ואותו גודל \(שופרסל 2 × 500 גרם · רמי לוי 1 ק"ג\)/);
    await h.click('+', { first: true }); await h.until(async () => /שופרסל4 · 20\.00 ₪רמי לוי2 · 18\.00/.test(await h.row('פסטה')));
  },
  async 'גודל שכתבו ברשימה קובע בכל הרשתות'(p, h) {
    p.net.sizes = true; await h.list('נייר טואלט 24 גלילים'); await h.until(async () => /שופרסל1 · 29\.90/.test(await h.row('נייר טואלט'))); const t = await h.row('נייר טואלט'); assert.match(t, /אריזות שונות/); assert.match(t, /לגליל/);
  },
  async 'מוצר של יצרן אחר בכל רשת: אומרים את זה בשורה ובהשוואה, ומשווים כי הגודל אותו גודל'(p, h) {
    await h.list("קוטג' 5%, לחם אחיד"); await h.click('השוואת מחירים'); await h.until('מוצר אחד באותו גודל של חברה אחרת'); const t = await h.text(); assert.match(t, /רמי לוי זול ב-0\.30 ₪, כולל משלוח/);
    await h.click('השוואה לפי מוצר'); await h.click('להשוות את אותו מוצר'); await h.until('לא מצאתי את אותו מוצר');
  },
  async 'שני מוצרים שחסרים ברשת אחת יוצאים מהסכום בשתיהן: 180 מול 180, ולא 180 מול 210'(p, h) {
    await h.list('שמן זית, נייר טואלט, סבון כלים, ספוגים'); await h.click('השוואת מחירים'); await h.until('אותו מחיר ב-2 מתוך 4 מוצרים'); const t = await h.text(); await p.shot('06-partial');
    assert.match(t, /שופרסל180\.00 ₪ לפני משלוחרמי לוי180\.00 ₪ לפני משלוח/); assert.match(t, /באף רשת \(2\):סבון כלים: לא נמצא בשופרסלספוגים: לא נמצא בשופרסל/); assert.match(t, /כל הסל כאן, 4 מתוך 4: 245\.90 ₪ כולל משלוח/); assert.match(t, /מה שיש לו מחיר כאן, 2 מתוך 4: 215\.90 ₪/); assert.doesNotMatch(t, /סל מלא ב|זול ב/);
  },
  // ---- כל רשת מוכרת אחרת: בתפזורת, חבילה שנשקלת בחנות, או יחידה (p.net.scale) ----
  async 'הרשימה של דולב: חבילה שנשקלת ברשת אחת וקילו באחרת. שתיהן בסכום, לפי אותו משקל, והסכום מסומן כמשוער'(p, h) {
    p.net.scale = true; await h.list('קיווי, אגס נאשי, פתיבר, טחינה גולמית, לחם אחיד'); const r = await h.row('קיווי'); await p.shot('40-scale-home');
    assert.match(r, /שופרסל1 · כ-19\.90 ₪ · 19\.90 ₪ לק"גרמי לוי1 ק"ג · 9\.90 ₪/); assert.match(r, /חבילה שנשקלת בשופרסל, המחיר הסופי לפי המשקל\. משווים לפי 1 ק"ג בכל רשת/); assert.match(r, /לק"ג: שופרסל 19\.90 ₪ · רמי לוי 9\.90 ₪\. זול יותר ברמי לוי/); assert.doesNotMatch(await h.text(), /ייקבע בשקילה|נדרשת בדיקה/);
    await h.click('השוואת מחירים'); await h.until('רמי לוי זול בכ-16.39 ₪, כולל משלוח'); const t = await h.text(); await p.shot('41-scale-compare');
    assert.match(t, /שופרסלכ-99\.69 ₪ כולל משלוחרמי לוי83\.30 ₪ כולל משלוח/); assert.match(t, /קיווי: נשקל בחנות, ולכן הסכום משוער\./); assert.doesNotMatch(t, /79\.79|43\.89|לא נכלל בסכומים|אי אפשר לקבוע/);
    await h.click('השוואה לפי מוצר'); await h.until('רמי לוי זול בכ-16.39 ₪'); assert.match(await h.text(), /כ-19\.90/); await p.shot('42-scale-matrix');
  },
  async 'דיווח ממסך ההשוואה: מהטקסט לבדו רואים מה כל רשת החזירה, איך כל מוצר נמכר ומה היה בסכום'(p, h) {
    p.net.scale = true; await h.list('קיווי, גבינה צהובה, לחם אחיד'); await h.click('השוואת מחירים'); await h.until('השוואה לפי מוצר'); await h.click('משהו לא נכון? דיווח'); await h.until('זה בדיוק מה שישותף'); const text = () => p.ui(ROOT + "return root.querySelector('.preview').textContent"), r = await text(); await p.shot('47-report-compare');
    assert.match(r, /גבינה צהובה: לא בסכום המושווה, המשקל לא ידוע בכל הרשתות/); assert.match(r, /קיווי: בסכום המושווה/); assert.match(r, /שופרסל: "קיווי ארוז", קטיף, כ 10 יחידות, 19\.9 לק"ג, חבילה שנשקלת בחנות.*סכום כ-19\.9 \(משוער לפי 1000 גרם\)/); assert.match(r, /"קיווי" \d+ תוצאות/); assert.match(r, /by_kilo_content=1/); assert.ok(r.indexOf('ההשוואה:') < r.indexOf('תקלות ביומן')); assert.ok(r.length < 9000);
    await h.click('פירוט ההשוואה'); assert.doesNotMatch(await text(), /קיווי ארוז|19\.9/); if (p.kind === 'fast') { await h.click('לשתף'); assert.equal(p.out.shared.at(-1), await text()); }
  },
  async 'דיווח אחרי מילוי ומשורה אחת: מה חישבנו מול מה שבסל באתר, ולמה נבחר המוצר'(p, h) {
    p.net.carts.ramilevy.set(idOf('ramilevy', 'פסטה פנה'), 2); await h.list("קוטג' 5%, לחם אחיד"); await p.ui(ROOT + "[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes('לחם')).querySelector('[data-k=row]').click()"); await h.click('משהו לא נכון?'); await h.until('פירוט השורה'); const text = () => p.ui(ROOT + "return root.querySelector('.preview').textContent"); assert.match(await text(), /לחם אחיד: בסכום המושווה/); assert.match(await text(), /נבחר כי: /); assert.doesNotMatch(await text(), /קוטג/); await p.back();
    p.net.raised["קוטג' 5%"] = 6.8; await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('סך הכול לתשלום בסל באתר'); await h.click('משהו לא נכון? דיווח'); await h.until('זה בדיוק מה שישותף'); const r = await text(); await p.shot('48-report-fill'); assert.match(r, /המילוי ברמי לוי: נכנסו 2/); assert.match(r, /חישבנו: מוצרים 13, משלוח 35\.9/); assert.match(r, /רק באתר: "פסטה פנה", כמות 2/); assert.match(r, /קוטג' 5%".*באתר: כמות 1, מחיר 6\.8/);
  },
  async 'בכיוון ההפוך: החבילה שנשקלת היא ברמי לוי, והקילו בשופרסל'(p, h) {
    p.net.scale = true; await h.list('קילו חזה עוף, לחם אחיד'); assert.match(await h.row('חזה עוף'), /שופרסל1 ק"ג · 39\.90 ₪רמי לוי1 · כ-44\.90 ₪ · 44\.90 ₪ לק"ג/); await h.click('השוואת מחירים'); await h.until('שופרסל זול בכ-4.00 ₪, כולל משלוח'); assert.match(await h.text(), /שופרסל82\.60 ₪ כולל משלוחרמי לויכ-86\.60 ₪ כולל משלוח/);
  },
  async 'שלוש רשתות: חבילה מול שתי תפזורות, ומה שאין ברשת אחת יוצא מהסכום בשלושתן'(p, h) {
    await p.seed({ 'sal:chains': '["shufersal","ramilevy","carrefour"]' }); await p.kill(); await p.start(); p.net.scale = true; await h.list('קיווי, פתיבר, קילו חזה עוף'); await h.click('השוואת מחירים'); await h.until('רמי לוי זול בכ-3.60 ₪ ב-2 מתוך 3 מוצרים'); const t = await h.text(); await p.shot('43-scale-three');
    assert.match(t, /שופרסלכ-29\.80 ₪ לפני משלוחרמי לוי18\.80 ₪ לפני משלוחקרפור22\.40 ₪ לפני משלוח/); assert.match(t, /באף רשת \(1\):חזה עוף: לא נמצא בקרפור/);
  },
  async 'משקל שכתוב על החבילה קודם למשקל של הרשת השנייה, גם כשרק באחת מהן הוא כתוב'(p, h) {
    p.net.scale = true; await h.list('פילה סלמון, 200 גרם פסטרמה'); assert.match(await h.row('סלמון'), /שופרסל1 · כ-49\.50 ₪ · 99\.00 ₪ לק"גרמי לוי1 · כ-44\.50 ₪ · 89\.00 ₪ לק"ג/); assert.match(await h.row('פסטרמה'), /שופרסל1 · כ-14\.00 ₪ .*רמי לוי200 גרם · 12\.40 ₪/);
    await h.click('השוואת מחירים'); await h.until('רמי לוי זול בכ-6.60 ₪, כולל משלוח');
  },
  async 'משקל שלא ידוע באף רשת: המוצר מחוץ לסכום בשתיהן, אומרים את זה, ורואים איפה קילו זול'(p, h) {
    p.net.scale = true; await h.list('גבינה צהובה, לחם אחיד'); const r = await h.row('גבינה'); assert.match(r, /שופרסל1 · 55\.00 ₪ לק"גרמי לוי1 · 60\.00 ₪ לק"ג/); assert.match(r, /המשקל לא ידוע, ולכן לא משווים סכום/); assert.match(r, /זול יותר בשופרסל/);
    await h.click('השוואת מחירים'); await h.until('רמי לוי זול ב-1.00 ₪ ב-1 מתוך 2 מוצרים'); assert.match(await h.text(), /גבינה צהובה: המשקל לא ידוע בכל הרשתות/); await p.shot('44-scale-unknown'); await h.click('השוואה לפי מוצר'); await h.until('55.00לק"ג');
  },
  async '"2 קיווי": שתי חבילות מול שני פירות אינן אותו דבר, ולא מעריכים אחת לפי השנייה'(p, h) {
    p.net.scale = true; await h.list('2 קיווי, לחם אחיד'); await h.click('השוואת מחירים'); await h.until('ב-1 מתוך 2 מוצרים'); assert.match(await h.text(), /קיווי: המשקל לא ידוע בשופרסל/);
  },
  async 'אחרי המילוי הסכום הוא של האתר, והאומדן לא נכנס אליו'(p, h) {
    p.net.scale = true; p.net.signedIn = true; await h.list('קיווי, פתיבר'); await fill(p, h, 'שופרסל'); await cards(p, h); await h.until('סך הכול לתשלום בסל באתר65.70₪'); assert.doesNotMatch(await p.ui(ROOT + "return root.querySelector('.sack').textContent"), /כ-/);
  },
  async 'רמי לוי: מהרשימה לסל ולדף התשלום, כאורח ובלי הזמנה'(p, h) {
    await h.list(`${BASIC}, חצי קילו עגבניה`); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); await p.shot('07-done-ramilevy');
    assert.deepEqual(cartOf(p, 'ramilevy'), { [idOf('ramilevy', 'חלב 3% קרטון')]: 1, [idOf('ramilevy', "קוטג' 5%")]: 1, [idOf('ramilevy', 'ביצים L')]: 2, [idOf('ramilevy', 'עגבנייה')]: .5 });
    await h.click('לבדיקת הסל באתר רמי לוי'); await h.until(async () => await p.shown() === 'ramilevy'); await h.until(() => p.page('ramilevy', "return document.getElementById('modal')?.textContent.includes('חלון הכניסה')")); assert.match(await p.page('ramilevy', "return document.getElementById('cart').textContent"), new RegExp(`${idOf('ramilevy', 'ביצים L')}:2`)); await p.shot('08-ramilevy-site');
    await p.back(); await h.until('הסל מוכן'); assert.equal(p.net.log.filter((c) => /order|payment/.test(c.path)).length, 0);
  },
  async 'שופרסל: כניסה באתר רק לפני המילוי, ואז הסל ודף הסיכום'(p, h) {
    await h.list(BASIC); await fill(p, h, 'שופרסל'); await cards(p, h); await h.until('נכנסים פעם אחת לשופרסל'); assert.equal(p.net.carts.shufersal.size, 0); await h.click('כניסה באתר שופרסל'); await h.until(async () => await p.shown() === 'shufersal'); await h.until(() => p.page('shufersal', "return !!document.getElementById('enter')")); await p.shot('09-shufersal-login'); await p.signIn();
    await h.until('הסל מוכן', 60000); assert.deepEqual(cartOf(p, 'shufersal'), { [idOf('shufersal', 'חלב 3% קרטון')]: 1, [idOf('shufersal', "קוטג' 5%")]: 1, [idOf('shufersal', 'ביצים L')]: 2 });
    await h.until('סך הכול לתשלום בסל באתר77.90₪מוצרים42.00 ₪משלוח35.90 ₪'); await h.click('לבדיקת הסל באתר שופרסל'); await h.until(() => p.page('shufersal', "return document.getElementById('cart')?.textContent.includes(':2')")); await p.shot('10-shufersal-cart'); await p.back();
  },
  async 'שופרסל: מוותרים על הכניסה, או סוגרים את דף הכניסה, והרשימה נשארת'(p, h) {
    await h.list(BASIC); await fill(p, h, 'שופרסל'); await cards(p, h); await h.click('כניסה באתר שופרסל'); await h.until(async () => await p.shown() === 'shufersal'); await sleep(1800); await p.back(); await h.until('הכניסה לא הושלמה', 60000); await h.click('להמשיך ברמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.shufersal.size, 0); assert.equal(p.net.carts.ramilevy.size, 3);
    assert.ok((await h.faults()).some((f) => f.step === 'login' && f.kind === 'unfinished')); await h.click('חזרה לרשימה'); await h.until('הרשימה שלי');
  },
  async 'בחשבון כבר יש חלב בסל: שואלים לפני שמחליפים כמות'(p, h) {
    p.net.carts.shufersal.set(idOf('shufersal', 'ביצים L'), 5); p.net.signedIn = false; await h.type(BASIC); await h.ready(); await fill(p, h, 'שופרסל'); await h.until(async () => /כבר יש בסל|נכנסים פעם אחת/.test(await h.text())); assert.match(await h.text(), /כבר יש בסל שלכם באתר \(5\)\. הכמות תוחלף/); assert.equal(p.net.carts.shufersal.get(idOf('shufersal', 'ביצים L')), 5); await h.click('להחליף את הכמות'); await cards(p, h); await h.click('כניסה באתר שופרסל'); await h.until(() => p.page('shufersal', "return !!document.getElementById('enter')")); await p.signIn(); await h.until(async () => { await cards(p, h); return (await h.text()).includes('הסל מוכן'); }, 60000); assert.equal(p.net.carts.shufersal.get(idOf('shufersal', 'ביצים L')), 2);
  },
  async 'המוצר הרגיל אזל: כרטיס בדיקה, דילוג, והשאר נכנס'(p, h) {
    await h.list(BASIC); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); p.net.carts.ramilevy.clear(); p.net.soldOut.add("קוטג' 5%"); await p.ui("localStorage.setItem('sal:items','[]')"); await p.kill(); await p.start(); await h.type(BASIC); await h.until(async () => /לא זמין/.test(await h.row("קוטג'") ?? '')); await h.ready();
    await h.click('השוואת מחירים'); assert.equal(await h.offer('רמי לוי', 'הסל ברמי לוי'), true); await h.until('אזל ברמי לוי'); await p.shot('24-soldout'); await h.click('לדלג'); await cards(p, h); await h.until(async () => /הסל מוכן|הסל התמלא חלקית/.test(await h.text())); assert.equal(p.net.carts.ramilevy.size, 2); assert.match(await h.text(), /דילגתם: קוטג/);
  },
  async 'שורה ברשימה: כמות בשתי הרשתות, עריכה, הסרה וביטול'(p, h) {
    await h.list("קוטג' 5%, ביצים L"); await h.click("עוד קוטג' 5%"); await h.until(async () => /2 · 11\.80/.test(await h.row("קוטג'")) && /2 · 11\.60/.test(await h.row("קוטג'"))); await h.click('פחות ביצים L'); await h.until(async () => !(await h.row('ביצים'))); await h.click('ביטול'); await h.until(async () => !!(await h.row('ביצים')));
    await p.ui(ROOT + "[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes('ביצים')).querySelector('[data-k=row]').click()"); await h.click('עריכה'); await p.ui(ROOT + "root.querySelector('[data-k=edit]').value='טחינה גולמית'"); await h.click('חיפוש'); await h.until(async () => /11\.90/.test(await h.row('טחינה') ?? '')); assert.equal(await h.row('ביצים'), null);
  },
  async 'מבצע: שלוש יחידות ב-7 ₪ עם זוג ב-10 ₪ הן 17 ₪, ומועדון שלא אומת לא מוריד מחיר'(p, h) {   // האתרים לא מוסרים היום מבצע מאומת, ולכן המבצע מוזרק לתשובת החיפוש
    const promo = (club) => p.ui(`for(const id of ['shufersal','ramilevy']){const c=Sal.chains[id],s=c.search0??=c.search;c.search=async(q)=>(await s(q)).map((x)=>({...x,price:7,promo:{qty:2,price:10,from:0,until:Date.now()+9e6,verified:true,club:${club}}}))}`);
    await promo(false); await h.list('3 פסטה פנה'); await h.click('השוואת מחירים'); await h.until('17.00 ₪'); await p.shot('25-promo'); await p.back(); await h.click('ניקוי הרשימה'); await promo(true); await h.list('3 פסטה פנה'); await h.click('השוואת מחירים'); await h.until('הטבת מועדון לא אומתה'); assert.match(await h.text(), /21\.00 ₪/); assert.doesNotMatch(await h.text(), /17\.00 ₪/);
  },
  async 'הכי זול: כל רשת בוחרת לפי מחיר ליחידה, בלי ליישר לפי ברקוד'(p, h) { await h.click('הכי זול'); await h.list("קוטג' 5%, לחם אחיד"); assert.match(await h.row("קוטג'"), /5\.90/); await sleep(400); await p.kill(); await p.start(); await h.ready(); assert.equal(await p.ui('return JSON.parse(localStorage.getItem("sal:cheap"))'), true); },
  async 'אין אינטרנט לרשת אחת: אומרים, ונסיון חוזר מצליח'(p, h) { p.net.broken.shufersal = true; await h.type("קוטג' 5%"); await h.until(async () => /החיפוש נכשל/.test(await h.row("קוטג'") ?? ''), 90000); p.net.broken = {}; await p.ui(ROOT + "[...root.querySelectorAll('.storeLine')].find((b)=>b.textContent.includes('לנסות שוב')).click()"); await h.until(async () => /5\.90/.test(await h.row("קוטג'") ?? ''), 90000); },
  async 'הגדרות: רשת שהוסרה נשארת מחוץ להשוואה, יציאה מחשבון, ומחיקת הכול'(p, h) {
    await h.click('הגדרות'); await h.click('שופרסל', { first: true }); await sleep(300); await p.kill(); await p.start(); await h.list("קוטג' 5%"); assert.doesNotMatch(await h.row("קוטג'"), /שופרסל/); p.net.signedIn = true; await h.click('הגדרות'); await h.click('יציאה מהחשבון בשופרסל'); await h.until(/fast/.test(p.kind) ? 'יצאתם מהחשבון בשופרסל' : async () => /יצאתם מהחשבון בשופרסל|לא הצלחתי לצאת/.test(await h.text()), 60000);
    await h.click('למחוק את כל הנתונים'); await h.click('למחוק הכול'); await h.until('מה צריך לקנות?'); assert.equal(await p.ui('return JSON.parse(localStorage.getItem("sal:items")??"[]").length'), 0); await h.list("קוטג' 5%"); assert.match(await h.row("קוטג'"), /שופרסל/);
  },
  async 'קרפור בניסיון: מדליקים בהגדרות, שלוש רשתות בהשוואה, מילוי, והסל נפתח באתר'(p, h) {
    await h.click('הגדרות'); await h.until('בניסיון, וכבויה'); await h.click('קרפור', { first: true }); await h.until('בניסיון. אם משהו לא עובד'); await p.shot('11-settings'); await p.back(); await h.list(`${BASIC}, טחינה גולמית`);
    await h.click('השוואת מחירים'); await h.until('בכל השורות זה בדיוק אותו מוצר'); const t = await h.text(); await p.shot('12-three'); assert.match(t, /מינימום 200\.00 ₪/); assert.match(t, /משלוח 35\.90 ₪/); assert.match(t, /מתחת למינימום/); assert.match(t, /רמי לוי זול ב-2\.50 ₪, כולל משלוח/);
    assert.equal(await h.offer('קרפור', 'סל בקרפור'), true); await cards(p, h); await h.until('הסל מוכן'); assert.deepEqual(cartOf(p, 'carrefour'), { [idOf('carrefour', 'חלב 3% קרטון')]: 1, [idOf('carrefour', "קוטג' 5%")]: 1, [idOf('carrefour', 'ביצים L')]: 2, [idOf('carrefour', 'טחינה גולמית')]: 1 });
    assert.equal(p.net.carts.carrefour.size, 1); await h.click('לבדיקת הסל באתר קרפור'); await h.until(async () => await p.shown() === 'carrefour'); await h.until(() => p.page('carrefour', "return document.getElementById('cart')?.textContent.includes(':2')")); await p.shot('13-carrefour-site'); await p.back();
  },
  async 'אתר שחוסם: עוצרים בלי לעקוף, הרשת השנייה ממשיכה, והיומן יודע'(p, h) {
    p.net.refuse.carrefour = 403; await p.seed({ 'sal:chains': '["ramilevy","carrefour"]' }); await p.kill(); await p.start(); await h.type("קוטג' 5%"); await h.until(async () => /החיפוש נכשל/.test(await h.row("קוטג'") ?? ''), 90000);
    const n = p.net.calls('carrefour', /products/); await sleep(1500); assert.equal(p.net.calls('carrefour', /products/), n); assert.ok(n <= 4, `${n} פניות`); const f = (await h.faults()).find((x) => x.store === 'carrefour' && !x.quiet && x.step === 'search'); assert.equal(f.status, 403); assert.equal(f.page, 'bot'); await p.shot('14-blocked');
    await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 1);
  },
  async 'היומן: התקלה מופיעה, והדיווח כולל סטטוס ורשת בלי תוכן של הדף'(p, h) {
    p.net.refuse.shufersal = 403; await h.type("קוטג' 5%"); await h.until(async () => /החיפוש נכשל/.test(await h.row("קוטג'") ?? ''), 90000); await h.click('הגדרות'); await h.click('יומן התקלות'); await h.until('שופרסל'); await p.shot('15-log'); await h.click('דיווח על תקלה'); await h.until('זה בדיוק מה שישותף');
    const r = await p.ui(ROOT + "return root.querySelector('.preview').textContent"); assert.match(r, /403/); assert.match(r, /שופרסל/); assert.doesNotMatch(r, /challenge-platform|<title>|רק רגע/); await p.shot('16-report');
    if (p.kind === 'fast') { await h.click('לשתף'); assert.equal(p.out.shared.length, 1); }
  },
  async 'מילוי שנקטע: עצירה באמצע, ואז המשך בלי כפילות'(p, h) {
    await h.list(`${BASIC}, פסטה פנה, שמן זית, נייר טואלט`); p.net.slow.ramilevy = 500; await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until(() => p.net.carts.ramilevy.size >= 2, 60000); await h.click('עצירה'); await h.until('המילוי נעצר'); const n = p.net.carts.ramilevy.size; assert.ok(n < 6, `${n} נכנסו`); p.net.slow = {};
    await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 6); assert.equal(cartOf(p, 'ramilevy')[idOf('ramilevy', 'ביצים L')], 2);
  },
  async 'האפליקציה נסגרת באמצע מילוי: הרשימה נשמרת, ומה שנכנס לא נכנס פעמיים'(p, h) {
    await h.list(`${BASIC}, פסטה פנה, שמן זית, נייר טואלט`); p.net.slow.ramilevy = 600; await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until(() => p.net.carts.ramilevy.size >= 2, 60000); await p.kill(); p.net.slow = {}; await p.start();
    await h.until('הרשימה שלי'); await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 6); assert.equal(cartOf(p, 'ramilevy')[idOf('ramilevy', 'ביצים L')], 2);
  },
  async 'מוצר שהאתר משמיט: נאמר במפורש, השאר נכנס, והיומן יודע'(p, h) {
    p.net.drop.add(idOf('ramilevy', "קוטג' 5%")); await h.list(BASIC); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל התמלא חלקית'); assert.match(await h.text(), /לא נכנסו לסל: קוטג/); assert.equal(p.net.carts.ramilevy.size, 2); assert.ok((await h.faults()).some((f) => f.step === 'fill' && f.kind === 'not-added'));
  },
  async 'בחירה שלי לא מוחלפת: מוצר אחר שבחרתי נשאר אחרי סגירה, גם כשיש ברקוד משותף אחר'(p, h) {
    await h.type('חלב 3%'); await h.until('2 ליטר'); await p.ui(ROOT + "const b=[...root.querySelectorAll('.list .chip')].find((b)=>b.textContent.includes('2 ליטר'));b.click()"); await h.until(async () => /13\.90/.test(await h.row('חלב') ?? '') && /13\.50/.test(await h.row('חלב') ?? '')); await sleep(500); await p.kill(); await p.start(); await h.ready(); assert.match(await h.row('חלב'), /13\.50/);
  },
  async 'תוצרת טרייה: עגבנייה במשקל בשתי הרשתות, ולא נחשבת זהה לפי ברקוד'(p, h) { await h.list('חצי קילו עגבניה'); assert.match(await h.row('עגבני'), /3\.45/); await h.click('השוואת מחירים'); await h.until('השוואת מחירים'); assert.doesNotMatch(await h.text(), /אותו מוצר, לפי ברקוד/); },
  async 'בחירה ישנה שגויה: "קיווי" הוא הפרי בשתי הרשתות, בלי שאלה, והבחירה השגויה לא עוברת לרשת השנייה'(p, h) {
    p.net.shelf = true; await p.seed({ 'sal:picks:ramilevy': JSON.stringify({ [KIWI]: { name: 'משקה קיווי', brand: 'פריגת', unit: '1.5 ליטר', method: 'BY_UNIT', price: 7.9, barcode: barcode('משקה קיווי'), code: idOf('ramilevy', 'משקה קיווי'), query: 'קיווי' } }) }); await p.kill(); await p.start();
    await h.list('קיווי'); const t = await h.row('קיווי'); assert.match(t, /שופרסל1 ק"ג · 12\.90/); assert.match(t, /רמי לוי1 ק"ג · 9\.90/); assert.doesNotMatch(t, /משקה|נעלי|דרושה בחירה/);
  },
  async 'בחירה ישנה במוצר מסוג אחר לא נבחרת לבד: שואלים, ומי שעונה "משקה קיווי" מקבל שורה של משקה קיווי בשתי הרשתות'(p, h) {
    p.net.shelf = true; const drink = { [KIWI]: { name: 'משקה קיווי', brand: 'פריגת', unit: '1.5 ליטר', method: 'BY_UNIT', price: 7.9, barcode: barcode('משקה קיווי'), code: idOf('ramilevy', 'משקה קיווי'), query: 'קיווי', own: true } };
    await p.seed({ 'sal:picks:ramilevy': JSON.stringify(drink) }); await p.kill(); await p.start(); await h.list('קיווי'); assert.match(await h.row('קיווי'), /רמי לוידרושה בחירה/); await h.click('רמי לוי', { first: true }).catch(() => {}); await line(p, 'קיווי', 'רמי לוי'); await h.until('למה התכוונתם?');
    await p.ui(ROOT + "[...root.querySelectorAll('.list .chip')].find((b)=>b.textContent==='משקה קיווי').click()"); await h.until(async () => /שופרסל1 · 8\.90 ₪רמי לוי1 · 7\.90/.test(await h.row('קיווי')));
  },
  async 'רשת שכותבת "פטרוזליה": נמצאת לבד, בלי שאלה, גם כשכתבו "פטרוזיליה"'(p, h) {
    p.net.shelf = true; await h.list('פטרוזיליה'); const row = await h.row('פטרוז'); assert.match(row, /רמי לוי1 · 5\.80 ₪/); assert.doesNotMatch(row, /רמי לוילא נמצאה|רמי לוידרושה/);
  },
  // ---- מוצרים ארוזים (p.net.packed) ----
  async 'טונה רגילה אזלה ונשארה רק טונה לחתול: שואלים, ושום דבר לא נכנס לבד'(p, h) {
    p.net.packed = true; p.net.soldOut.add('טונה בשמן זית');
    await h.list('טונה'); const row = await h.row('טונה');
    assert.match(row, /שופרסלדרושה בחירה/); assert.match(row, /רמי לוידרושה בחירה/); assert.doesNotMatch(row, /4\.50|4\.40/);
  },
  async 'בחירה ישנה שגויה במוצר ארוז: "טונה" שנשמרה כטונה לחתול מתחלפת בטונה, אותו מוצר בשתי הרשתות'(p, h) {
    p.net.packed = true; const cat = { name: 'טונה לחתול', brand: 'לה קט', unit: '85 גרם', method: 'BY_UNIT', price: 4.4, barcode: barcode('טונה לחתול'), code: idOf('ramilevy', 'טונה לחתול'), query: 'טונה' };
    await p.seed({ 'sal:picks:ramilevy': JSON.stringify({ [TUNA]: cat }) }); await p.kill(); await p.start();
    await h.list('טונה'); assert.match(await h.row('טונה'), /טונה בשמן זית.*שופרסל1 · 7\.90 ₪רמי לוי1 · 7\.50/);
  },
  // ---- בדיקה חוזרת לפני המילוי. later: עברו שלוש דקות מאז החיפוש ----
  async 'מחיר עלה מאז החיפוש, גם בפחות מעשירית: הסכום לפני ואחרי מוצג לפני שמשהו נכנס לסל'(p, h) {
    await h.list(BASIC); p.net.moved.ramilevy = { "קוטג' 5%": 6.1 }; await later(p); await fill(p, h, 'רמי לוי'); await h.until('הסל עלה מ-40.50 ₪ ל-40.80 ₪'); await p.shot('50-news-price');
    assert.match(await h.text(), /קוטג' 5%5\.80 ₪, ועכשיו 6\.10 ₪/); assert.equal(p.net.carts.ramilevy.size, 0);
    await h.click('להמשיך ברמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 3);
  },
  async 'שום דבר לא השתנה, או שהחיפוש היה עכשיו: ממלאים ישר, ובלי חיפוש מיותר'(p, h) {
    await h.list(BASIC); const n = p.net.calls('ramilevy', /catalog/); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.calls('ramilevy', /catalog/), n);
    await h.click('שכחתי משהו'); await h.ready(); await later(p); await h.click('השוואת מחירים'); await h.offer('רמי לוי', 'סל ברמי לוי'); await h.until('הסל מוכן'); assert.equal(p.net.calls('ramilevy', /catalog/), n);   // הכול כבר בסל, ואין מה לבדוק
  },
  async 'מוצר אזל מאז החיפוש: נאמר לפני המילוי, ואחריו שואלים רק עליו'(p, h) {
    await h.list(BASIC); p.net.soldOut.add("קוטג' 5%"); await later(p); await fill(p, h, 'רמי לוי'); await h.until('מוצר אחד כבר לא זמין'); assert.match(await h.text(), /קוטג' 5%אזל/); assert.equal(p.net.carts.ramilevy.size, 0); await p.shot('51-news-gone');
    await h.click('לבדיקת מה שחסר'); await h.until('1 מתוך 1 לבדיקה'); await h.click('לדלג'); await h.until('למלא סל ברמי לוי'); await h.click('למלא סל ברמי לוי'); await h.until('הסל התמלא חלקית'); assert.equal(p.net.carts.ramilevy.size, 2);
  },
  async 'הסניף התחלף מאז החיפוש: אומרים איזה סניף, לפני המילוי'(p, h) {
    await h.list(BASIC); p.net.branch = 412; await later(p); await p.page('ramilevy', "window.$nuxt.$store.getters['cart/getStoreId']=412"); await fill(p, h, 'רמי לוי'); await h.until('הסניף התחלף: 331, ועכשיו 412'); assert.equal(p.net.carts.ramilevy.size, 0);
    await h.click('להמשיך ברמי לוי'); await cards(p, h); await h.until('הסל מוכן');
  },
  async 'האתר לא ענה בבדיקה החוזרת: המוצרים נשארים, ואפשר לנסות שוב או להמשיך לפי המחיר הקודם'(p, h) {
    await h.list(BASIC); await later(p); p.net.noSearch = true; await fill(p, h, 'רמי לוי'); await h.until('לא הצלחתי לבדוק שוב'); assert.match(await h.text(), /לא נבדקו שוב: .*קוטג'/); assert.equal(p.net.carts.ramilevy.size, 0); await p.shot('52-news-missed');
    p.net.noSearch = false; await h.click('לבדוק שוב'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 3);
  },
  async 'האתר לא ענה, וממשיכים לפי המחיר הקודם: כל המוצרים עדיין ברשימה ונכנסים'(p, h) {
    await h.list(BASIC); await later(p); p.net.noSearch = true; await fill(p, h, 'רמי לוי'); await h.until('לא הצלחתי לבדוק שוב'); await h.click('להמשיך לפי המחיר הקודם'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 3);
  },
  async 'הרשת הזולה התחלפה: מאמתים גם את השנייה, ושואלים איפה למלא'(p, h) {
    await h.list(BASIC); p.net.moved.ramilevy = { 'ביצים L': 15.9 }; await later(p); await fill(p, h, 'רמי לוי'); await h.until('עכשיו שופרסל זול ב-2.50 ₪'); const t = await h.text(); assert.match(t, /הסל עלה מ-40\.50 ₪ ל-44\.50 ₪/); assert.match(t, /כולל משלוח\. איפה למלא\?/); await p.shot('53-news-flip');
    assert.equal(p.net.carts.ramilevy.size, 0); p.net.signedIn = true; await h.click('למלא בשופרסל'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(p.net.carts.ramilevy.size, 0); assert.equal(p.net.carts.shufersal.size, 3);
  },
  async 'תקלה באמצע הבדיקה: לא מציעים לעבור רשת עד שהכול אומת, ואחרי ניסיון נוסף כן'(p, h) {
    await h.list(BASIC); p.net.moved.ramilevy = { 'ביצים L': 15.9 }; p.net.noSearch = 'קוטג'; await later(p); await fill(p, h, 'רמי לוי'); await h.until('לא נבדקו שוב: קוטג'); assert.match(await h.text(), /הסל עלה מ-40\.50/); assert.doesNotMatch(await h.text(), /עכשיו שופרסל זול/);
    p.net.noSearch = false; await h.click('לבדוק שוב'); await h.until('עכשיו שופרסל זול ב-2.50 ₪'); assert.equal(p.net.carts.ramilevy.size, 0);
  },
  async 'מחיר שהשתנה אחרי הכניסה לחשבון: מוצג גם כשהחיפוש היה עכשיו'(p, h) {
    await h.list(BASIC); p.net.moved.shufersal = { "קוטג' 5%": 6.2 }; await fill(p, h, 'שופרסל'); await cards(p, h); await h.until('נכנסים פעם אחת לשופרסל'); await h.click('כניסה באתר שופרסל'); await h.until(() => p.page('shufersal', "return !!document.getElementById('enter')")); await p.signIn();
    await h.until('הסל עלה מ-42.00 ₪ ל-42.30 ₪'); assert.equal(p.net.carts.shufersal.size, 0);
  },
  // ---- החלפה למוצר אחר (p.net.swap) ----
  async 'חלב הוחלף במטרנה ברשת אחת: כל השורה עוברת למטרנה, גם האפשרויות וגם הרשת השנייה, ו"חלב" הבא הוא שוב חלב'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await swap(p, h, 'חלב', 'רמי לוי', 'מטרנה גולד שלב 2'); await h.until(async () => /שופרסל1 · 79\.90 ₪רמי לוי1 · 76\.30/.test(await h.row('מטרנה') ?? '')); await p.shot('45-swap');
    const r = await h.row('מטרנה'); assert.doesNotMatch(r, /חלב|אריזה|הגודל לא ידוע/); await h.click('השוואת מחירים'); await h.until('בכל השורות זה בדיוק אותו מוצר'); await p.back(); await sleep(500); await p.kill(); await p.start(); await h.ready(); assert.match(await h.row('מטרנה'), /שופרסל1 · 79\.90 ₪רמי לוי1 · 76\.30/);
    await h.click('ניקוי הרשימה'); await h.type('חלב 3%'); await h.until(async () => /רמי לוי1 · 6\.90/.test(await h.row('חלב') ?? '')); assert.doesNotMatch(await h.text(), /76\.30/);
  },
  async 'החלפה למוצר אחר מהרשת השנייה, וביטול מחזיר את השורה כמו שהייתה'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await swap(p, h, 'חלב', 'שופרסל', 'מטרנה גולד שלב 2'); await h.until('השורה עברה מחלב 3% למטרנה גולד שלב 2'); await h.click('ביטול'); await h.until(async () => /שופרסל1 · 7\.10 ₪רמי לוי1 · 6\.90/.test(await h.row('חלב') ?? '')); assert.doesNotMatch(await h.text(), /79\.90|76\.30/);
    await swap(p, h, 'פסטה', 'שופרסל', 'רוטב לפסטה'); await h.until(async () => /שופרסל1 · 14\.90 ₪רמי לוי1 · 13\.90/.test(await h.row('רוטב לפסטה') ?? '')); assert.equal(await h.row('פסטה פנה'), null);
  },
  async 'חברה אחרת בלבד: הבקשה נשארת חלב, והרשת השנייה עוברת לאותה חברה'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await swap(p, h, 'חלב', 'רמי לוי', 'חלב 3% קרטון', 'טרה'); await h.until(async () => /שופרסל1 · 6\.80 ₪רמי לוי1 · 6\.60/.test(await h.row('חלב') ?? '')); assert.doesNotMatch(await h.text(), /השורה עברה|לעדכן את כל השורה/);
    await sleep(500); await p.kill(); await p.start(); await h.ready(); assert.match(await h.row('חלב'), /שופרסל1 · 6\.80 ₪רמי לוי1 · 6\.60/);
  },
  async 'חלב שלא באריזות המוצעות: הבקשה נשארת, האריזות הישנות נעלמות, והרשת השנייה עוברת לאותו מוצר'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await swap(p, h, 'חלב', 'שופרסל', 'חלב 3% בשקית'); await h.until(async () => /שופרסל1 · 6\.20 ₪רמי לוי1 · 5\.90/.test(await h.row('חלב') ?? '')); assert.doesNotMatch(await h.row('חלב'), /שינוי האריזה|קרטון/);
    await sleep(500); await p.kill(); await p.start(); await h.ready(); assert.match(await h.row('חלב'), /שופרסל1 · 6\.20 ₪רמי לוי1 · 5\.90/);
  },
  async 'גודל אחר בלבד: הבקשה והכמות נשארות, ושתי הרשתות באותו גודל'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await h.click('עוד חלב 3% קרטון'); await h.until(async () => /שופרסל2 · 14\.20/.test(await h.row('חלב') ?? '')); await swap(p, h, 'חלב', 'רמי לוי', 'חלב 3% בקבוק'); await h.until(async () => /שופרסל2 · 27\.80 ₪רמי לוי2 · 27\.00/.test(await h.row('חלב') ?? ''));
  },
  async 'כמות אחרת או מוצר כמעט זהה לא נחשבים החלפה: בלי שאלה, והבקשה נשארת'(p, h) {
    p.net.scale = true; await h.type('סלמון, 200 גרם פסטרמה'); await h.until('למה התכוונתם?'); for (const shop of ['שופרסל', 'רמי לוי']) { await line(p, 'סלמון', shop); await h.until(() => p.ui(ROOT + "const b=[...root.querySelectorAll('.list .chip')].find((b)=>b.textContent==='פילה סלמון');if(b)b.click();return !!b")); await sleep(300); }
    await h.until(async () => /שופרסל1 · כ-49\.50 ₪.*רמי לוי1 · כ-44\.50/.test(await h.row('סלמון') ?? '')); assert.doesNotMatch(await h.text(), /לעדכן את כל השורה|השורה עברה/);
  },
  async 'החלפה בכרטיס שלפני המילוי: כשלא ברור שואלים שם, ולא מאשרים לבד'(p, h) {
    p.net.swap = true; await p.seed({ 'sal:prefs': '{"all":true}' }); await p.kill(); await p.start(); await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await fill(p, h, 'רמי לוי'); await h.until('רגע לפני שממלאים'); await h.click('מוצר אחר'); await h.until('משקה סויה'); await h.click('משקה סויה'); await h.until('לעדכן את כל השורה?'); await h.click('כן, לחפש משקה סויה'); await h.until(async () => !/לעדכן/.test(await h.text())); for (let i = 0; i < 4 && !(await h.text()).includes('הרשימה שלי'); i++) { await p.back(); await sleep(200); } await h.until(async () => /שופרסל1 · 12\.90 ₪רמי לוי1 · 11\.90/.test(await h.row('משקה סויה') ?? ''));
  },
  async 'לא ברור אם זה עדיין חלב: שואלים, ולפי התשובה השורה נשארת או עוברת'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await swap(p, h, 'חלב', 'רמי לוי', 'משקה סויה'); await h.until('משקה סויה במקום חלב 3%: לעדכן את כל השורה?'); await p.shot('46-swap-ask'); await h.click('לא, זה עדיין חלב 3%'); await h.until(async () => /רמי לוי1 · 11\.90/.test(await h.row('משקה סויה') ?? '') && !/לעדכן/.test(await h.text()));
    await sleep(500); await h.click('ניקוי הרשימה'); await h.type('חלב 3%'); await h.until(async () => /רמי לוי1 · 11\.90/.test(await h.row('חלב') ?? await h.row('משקה סויה') ?? ''));   // אישר, ולכן זה המוצר הרגיל שלו
  },
  async 'החלב כבר בסל באתר, והשורה עברה למטרנה: האזהרה על מה שנשאר עולה, והמטרנה נכנסת'(p, h) {
    p.net.swap = true; await h.type('חלב 3%, פסטה פנה'); await pack(p, h, 'תנובה'); await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); await p.back(); await swap(p, h, 'חלב', 'רמי לוי', 'מטרנה גולד שלב 2'); await h.until(async () => /רמי לוי1 · 76\.30/.test(await h.row('מטרנה') ?? '')); await h.until('עדיין בסל באתר רמי לוי, ולא ברשימה: חלב 3% קרטון');
    await h.ready(); await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(cartOf(p, 'ramilevy')[idOf('ramilevy', 'מטרנה גולד שלב 2')], 1); assert.match(await h.text(), /נשאר בסל באתר, ולא ברשימה שלכם: חלב 3% קרטון/);
  },
  async 'רבים שהאתר לא מבין: "אגסים" נמצאים כאגס, ו"בננות אורגניות" שואלות במקום לבחור מעדן'(p, h) {
    p.net.shelf = true; await h.list('אגסים, בננות אורגניות'); assert.match(await h.row('אגס'), /שופרסל1 ק"ג · 11\.90 ₪רמי לוי1 ק"ג · 9\.90/); const t = await h.row('בננות אורגניות'); assert.match(t, /דרושה בחירה/); assert.doesNotMatch(t, /מעדן/); assert.match(t, /בננה/);
  },
  async 'פרי שלא כתוב בקוד: רשת אחת מראה אותו על המדף, ובשנייה לא נבחר לבד מוצר מעובד'(p, h) {
    p.net.shelf = true; await h.list('פיטאיה'); await h.until(async () => /רמי לוידרושה בחירה/.test(await h.row('פיטאיה'))); assert.match(await h.row('פיטאיה'), /שופרסל1 ק"ג · 29\.90/);
  },
  async 'בחירה ישנה שלא ברור אם היא שגויה: שואלים פעם אחת, והתשובה נשמרת'(p, h) {
    p.net.shelf = true; await p.seed({ 'sal:chains': '["shufersal"]', 'sal:picks:shufersal': JSON.stringify({ [PITAYA]: { name: 'פיטאיה מסוכרת', unit: '200 גרם', method: 'BY_UNIT', price: 19.9, code: 'P_1', query: 'פיטאיה' } }) }); await p.kill(); await p.start();
    await h.type('פיטאיה'); await h.until('למה התכוונתם?'); await p.ui(ROOT + "[...root.querySelectorAll('.chip')].find((b)=>b.textContent==='פיטאיה').click()"); await h.until(async () => /29\.90/.test(await h.row('פיטאיה')) && !/דרושה בחירה/.test(await h.row('פיטאיה')));
    const kept = (await p.ui("return JSON.parse(localStorage.getItem('sal:picks:shufersal'))"))[PITAYA]; assert.equal(kept.own, true); assert.equal(kept.name, 'פיטאיה');
  },
  async 'שדרוג מ-0.9.2: הרשימה, הבחירה הזכורה, גודל הכתב והרשתות נשארים'(p, h) {
    if (!p.upgrade) { const { OLD } = await import('./old-0.9.2.mjs'); await p.seed(OLD); await p.kill(); await p.start(); } else await p.upgrade();
    await h.until('הרשימה שלי'); await h.ready(); const t = await h.text(); assert.match(t, /קוטג/); assert.match(await h.row('חלב'), /13\.50|13\.90/); assert.equal(await p.ui("return document.getElementById('sal-auto').shadowRoot.querySelector('.panel').dataset.size"), '1'); assert.match(t, /חיפוש ב־?\s*שופרסל\s*·\s*רמי לוי|שופרסל\s*·\s*רמי לוי/); assert.doesNotMatch(t, /קרפור/); assert.equal(p.net.calls('carrefour'), 0);
    await fill(p, h, 'רמי לוי'); await cards(p, h); await h.until('הסל מוכן'); assert.equal(cartOf(p, 'ramilevy')[idOf('ramilevy', 'חלב 3% בקבוק')], 1);
  },
  async 'הקלטה: רק המוצרים שנאמרו נכנסים לרשימה'(p, h) {
    await h.click('הקלטת רשימה'); await record(p, h); await p.say('אז אני צריך', 'אז אני צריך קוטג\' 5% ושני ביצים L'); await h.until("קוטג'"); await p.shot('17-voice'); await h.click('סיימתי'); await h.until('הרשימה שלי'); await h.ready(); assert.match(await h.row("קוטג'"), /5\.80/); assert.match(await h.row('ביצים'), /27\.80/); assert.doesNotMatch(await h.text(), /אני צריך/);
  },
  async 'סירוב למיקרופון: אפשר להמשיך להקליד, והרשימה לא נפגעת'(p, h) {
    await h.list("קוטג' 5%"); await p.denyMic?.(); await h.click('הקלטת רשימה'); await record(p, h); await h.until('אין גישה למיקרופון'); await p.shot('17b-no-mic'); await p.back(); await h.list('ביצים L'); const t = await h.text(); assert.match(t, /קוטג/); assert.match(t, /ביצים/);
  },
  async 'תמונה: מה שזוהה מוצג לאישור, ורק מה שאושר נכנס'(p, h) {
    if (p.kind === 'android') await p.ui('Sal.camera.limit=170000');   // הטלפון הווירטואלי מתרגם את הזיהוי ממעבד אחר ולכן איטי. באפליקציה המגבלה היא 45 שניות, והיא נבדקת במסלול הבא
    await h.click('מוצרים מתמונה'); await p.takePhoto(h); const t0 = Date.now(); await h.until('זה מה שמצאתי', 180000); if (p.kind === 'android') console.log(`     הזיהוי לקח ${((Date.now() - t0) / 1000).toFixed(0)} שניות בטלפון הווירטואלי`); await p.shot('18-photo'); assert.match(await h.text(), /פסטה/); assert.equal(await p.ui('return JSON.parse(localStorage.getItem("sal:items")??"[]").length'), 0); if (await h.can('כן, נכון')) await h.click('כן, נכון'); await h.click('לרשימה'); await h.until('הרשימה שלי'); assert.match(await h.text(), /פסטה/);
  },
  async 'צילום של Javel: נמצאת אקונומיקה סנו, וברשת שאין בה כתוב מה חיפשנו'(p, h) {
    if (p.kind === 'fast') { await p.ui("Sal.camera.look=async()=>({turn:0,ms:[1,1,1],items:[{k:26,s:.9,b:[.2,.1,.8,.9]}],texts:[{t:'JAVEL',c:.96,x:.5,y:.4,w:.4,h:.12}]})"); await h.click('מוצרים מתמונה'); await p.takePhoto(h); await h.until('זה מה שמצאתי'); assert.match(await h.text(), /אקונומיקה סנו ג'אבל/); await h.click('לרשימה'); }
    else await h.list('Javel');
    const at = async (shop) => { await p.ui(ROOT + `[...root.querySelectorAll('.storeLine')].find((b)=>b.textContent.startsWith(${JSON.stringify(shop)})).click()`); await sleep(80); };
    await h.ready(); await at('רמי לוי'); assert.match(await h.row('JAVEL'), /16\.90/); await at('שופרסל'); await p.shot('18c-javel'); assert.match(await h.text(), /חיפשנו: .*"אקונומיקה סנו"/);
    await h.list("קוטג' 5%"); await h.until('נדרשת בדיקה של פריט אחד בהשוואה');
  },
  async "כותבים ז'אוול ביד: נמצא אותו מוצר, וכתוב מה חיפשנו"(p, h) {
    await h.list("ז'אוול"); await p.ui(ROOT + "[...root.querySelectorAll('.storeLine')].find((b)=>b.textContent.startsWith('רמי לוי')).click()"); await sleep(80); const t = await h.text(); assert.match(t, /סנו JAVEL אקונומיקה/); assert.match(t, /חיפשנו: "אקונומיקה סנו ג'אבל"/);
  },
  async 'תמונה שהזיהוי שלה איטי, או שמבטלים אותו: הודעה ברורה, והרשימה נשמרת'(p, h) {
    await h.list("קוטג' 5%"); p.hold?.(true); await p.ui('Sal.camera.limit=600'); await h.click('מוצרים מתמונה'); await p.takePhoto(h); await h.until('לוקח יותר מדי זמן', 60000); assert.ok((await h.faults()).some((f) => f.step === 'photo' && f.kind === 'slow')); await p.ui('Sal.camera.limit=60000'); await p.takePhoto(h); await h.until('מזהה מוצרים'); await p.shot('18b-photo-wait'); await h.click('ביטול'); await h.until('הזיהוי בוטל'); await p.back(); p.hold?.(false); await h.list('ביצים L'); const t = await h.text(); assert.match(t, /קוטג/); assert.match(t, /ביצים/);
  },
  async 'שיתוף רשימה מוואטסאפ לאפליקציה: נכנסת כטיוטה, ולא נשלח חיפוש לפני אישור'(p, h) { await h.until('מה צריך לקנות?'); const n = p.net.calls('ramilevy', /catalog/); await p.share("חלב 3% 1 ליטר\nקוטג' 5%"); await h.until("קוטג' 5%"); await sleep(400); assert.equal(p.net.calls('ramilevy', /catalog/), n); await p.ui(ROOT + "root.querySelector('.act1').click()"); await h.ready(); assert.match(await h.text(), /הרשימה שלי/); },
  async 'שליחה לאישור: טקסט בלבד, ונאמר שאין מעקב אישורים'(p, h) { await h.list(BASIC); await h.click('שיתוף'); await h.until('אין מעקב אישורים מקוון'); const t = await h.text(); assert.match(t, /רשימה לאישור · 3 פריטים/); assert.match(t, /אומדן/); assert.doesNotMatch(t, /https?:|נשלח בהצלחה/); await p.shot('19-share'); },
  async 'תנאי שימוש ופרטיות בלי חשבון ובכתב גדול מאוד: קריאים, בלי גלילה לצד, וחוזרים לרשימה'(p, h) {
    await p.ui(ROOT + "const b=root.querySelector('.round.a');b.click();b.click()"); for (const doc of ['תנאי שימוש', 'מדיניות פרטיות', 'הצהרת נגישות']) { await h.click(doc); await h.until('טיוטת פיתוח'); if (p.kind !== 'fast') assert.equal(await p.ui(ROOT + "const s=root.querySelector('.sheet');return s.scrollWidth<=s.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1"), true, doc); await p.shot('20-' + { 'תנאי שימוש': 'terms', 'מדיניות פרטיות': 'privacy', 'הצהרת נגישות': 'access' }[doc]); await h.click('חזרה לרשימה'); await h.until('מה צריך לקנות?'); }
  },
  async 'שלוש רשתות במסך קטן ובכתב גדול מאוד: שום דבר לא נחתך לצד'(p, h) {
    await p.seed({ 'sal:chains': '["shufersal","ramilevy","carrefour"]', 'sal:size': '2' }); await p.kill(); await p.start(); await p.small?.(true); try { await h.list("קוטג' 5%, לחם אחיד, חצי קילו עגבניה"); const ok = () => p.ui(ROOT + "return [...top.querySelectorAll('*')].filter((e)=>e.clientWidth&&e.scrollWidth>e.clientWidth+2&&!e.closest('.quick')&&getComputedStyle(e).overflowX!=='visible').map((e)=>e.className+': '+e.textContent.slice(0,40))"); await p.shot('21-small-list'); if (p.kind !== 'fast') assert.deepEqual(await ok(), []); await h.click('השוואת מחירים'); await h.until('השוואה לפי מוצר'); await p.shot('22-small-compare'); if (p.kind !== 'fast') assert.deepEqual(await ok(), []); await h.click('השוואה לפי מוצר'); await h.until('אותו מוצר בדיוק'); await p.shot('23-small-matrix'); if (p.kind !== 'fast') assert.deepEqual(await ok(), []); } finally { await p.small?.(false); }
  }
};
// ---- הסל באתר אחרי שינויים ברשימה. כל מסלול רץ בכל רשת בנפרד ----
const SHOP = { shufersal: 'שופרסל', ramilevy: 'רמי לוי', carrefour: 'קרפור' }, MILK = 'חלב 3% קרטון', CREAM = 'שמנת מתוקה 38%';
const bag = (p, shop) => (shop === 'carrefour' ? [...p.net.carts.carrefour.values()].at(-1) : p.net.carts[shop]);
async function only(p, h, shop) { p.net.signedIn = true; await p.seed({ 'sal:chains': JSON.stringify([shop]) }); await p.kill(); await p.start(); }
// ממלא ומחכה למסך הסיום. exact: המילוי עצמו, בלי לאשר כרטיסיות
async function refill(p, h, shop, ask = false) { await h.until(async () => { if (await p.ui(ROOT + "return !!top.querySelector('.offer')")) return true; await h.ready(); await p.ui(ROOT + "if(!top.querySelector('.offer'))root.querySelector('.dock .go')?.click()"); await sleep(150); return false; }); await p.ui(ROOT + "[...top.querySelectorAll('.offer button')].find((b)=>/סל ב/.test(b.textContent)).click()"); if (ask) return; await cards(p, h); await h.until(async () => { await cards(p, h); return /הסל מוכן|הסל התמלא חלקית|הסל לא התמלא/.test(await h.text()); }, 60000); await sleep(250); }
const again = async (h) => { await h.click('חזרה לרשימה'); await h.until('הרשימה שלי'); };
const openRow = (p, q) => p.ui(ROOT + `const li=[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes(${JSON.stringify(q)}));if(!li.querySelector('.more'))li.querySelector('[data-k=row]').click()`);
async function rewrite(p, h, q, to) { await openRow(p, q); await h.click('עריכה'); await p.ui(ROOT + `root.querySelector('[data-k=edit]').value=${JSON.stringify(to)}`); await h.click('חיפוש'); await sleep(60); await h.ready(); }
async function leave(p, h, q) { await openRow(p, q); await h.click('הסרה'); await h.until(async () => !(await h.row(q))); }
// המשתמש משנה את הסל באתר עצמו. ברמי לוי הדף מחזיק עותק משלו
async function onSite(p, shop, name, qty) {
  const c = idOf(shop, name), cart = bag(p, shop); if (qty) cart.set(c, qty); else cart.delete(c);
  if (shop === 'ramilevy') await p.page(shop, `const s=window.$nuxt.$store.state.cart.items;${qty ? `s['${c}']={id:${+c},amount:${qty},name:${JSON.stringify(name)},price:{price:1},prop:{}}` : `delete s['${c}']`};return 1`);
}
const CART = {
  async 'מחליפים מוצר אחרי מילוי: הישן נשאר בסל, ואומרים את זה ברשימה ובסיום'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await again(h); await rewrite(p, h, 'חלב', CREAM); await h.until(`ולא ברשימה: ${MILK}`); await p.shot('40-left-home');
    await refill(p, h, shop); const t = await h.text(); await p.shot('41-left-done'); assert.match(t, /נשאר בסל באתר, ולא ברשימה שלכם: חלב 3% קרטון/); const cart = bag(p, shop); assert.equal(cart.size, 4); assert.equal(cart.get(idOf(shop, 'ביצים L')), 2); assert.equal(cart.get(idOf(shop, CREAM)), 1); assert.doesNotMatch(t, /לא מילאתי עכשיו/);
  },
  async 'מסירים מוצר וסוגרים את האפליקציה: האזהרה חוזרת, וביטול מוריד אותה'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await again(h); await leave(p, h, 'ביצים'); await h.until('ולא ברשימה: ביצים L (2)'); await h.click('ביטול'); await h.until(async () => !(await h.text()).includes('ולא ברשימה')); await leave(p, h, 'ביצים'); await sleep(450);
    await p.kill(); await p.start(); await h.ready(); await h.until('ולא ברשימה: ביצים L (2)'); await refill(p, h, shop); assert.match(await h.text(), /נשאר בסל באתר, ולא ברשימה שלכם: ביצים L \(2\)/);
  },
  async 'נסגרת באמצע מילוי ואז מחליפים: מה שכבר נכנס לא נשכח ולא מוכפל'(p, h, shop) {
    await h.list(`${BASIC}, פסטה פנה, שמן זית`); p.net.slow[shop] = 400; await refill(p, h, shop, true); await cards(p, h); await h.until(() => (bag(p, shop)?.size ?? 0) >= 2, 60000); await p.kill(); p.net.slow = {}; await p.start(); await h.ready();
    await rewrite(p, h, 'שמן זית', CREAM); await refill(p, h, shop); const cart = bag(p, shop), t = await h.text(); assert.ok(cart.has(idOf(shop, 'שמן זית'))); assert.match(t, /נשאר בסל באתר, ולא ברשימה שלכם: שמן זית/); assert.equal(cart.get(idOf(shop, 'ביצים L')), 2); assert.equal(cart.size, 6);
  },
  async 'יום אחרי המילוי: המוצר שהוסר עדיין בסל, והאפליקציה בודקת באתר ואומרת'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await again(h); await sleep(400); await p.ui(`const k='sal:cart:${shop}',b=JSON.parse(localStorage.getItem(k));for(const x of Object.values(b)){x.at-=24*36e5;x.seen=x.at}localStorage.setItem(k,JSON.stringify(b))`); await p.kill(); await p.start(); await h.ready();
    await leave(p, h, 'חלב'); await h.until(`עדיין בסל באתר ${SHOP[shop]}, ולא ברשימה: ${MILK}`); await onSite(p, shop, MILK, 0); await refill(p, h, shop); assert.doesNotMatch(await h.text(), /נשאר בסל באתר/); assert.equal(bag(p, shop).size, 2);
  },
  async 'משנים כמות וממלאים שוב: הכמות מוחלפת ולא מצטברת'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await again(h); await h.click('עוד ביצים L'); await refill(p, h, shop); assert.equal(bag(p, shop).get(idOf(shop, 'ביצים L')), 3); await again(h); await refill(p, h, shop); assert.equal(bag(p, shop).get(idOf(shop, 'ביצים L')), 3); assert.equal(bag(p, shop).size, 3); assert.doesNotMatch(await h.text(), /נשאר בסל באתר|הסרתם באתר/);
  },
  async 'מוחקים באתר: לא מוסיפים שוב בלי לשאול, לא סופרים אותו, וכפתור אחד מחזיר'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await onSite(p, shop, MILK, 0); await again(h); await refill(p, h, shop); const t = await h.text(); await p.shot('42-gone'); assert.equal(bag(p, shop).has(idOf(shop, MILK)), false); assert.match(t, /הסרתם באתר, ולכן לא הוספתי שוב: חלב 3% קרטון/); assert.match(t, /2 מוצרים מחכים/);
    await h.click('להוסיף שוב'); await h.until('3 מוצרים מחכים'); assert.equal(bag(p, shop).get(idOf(shop, MILK)), 1); assert.doesNotMatch(await h.text(), /הסרתם באתר/);
  },
  async 'מוחקים באתר את המוצר הישן: אין אזהרה על מה שכבר לא שם'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await onSite(p, shop, MILK, 0); await again(h); await leave(p, h, 'חלב'); await refill(p, h, shop); assert.doesNotMatch(await h.text(), /נשאר בסל באתר|חלב/);
  },
  async 'מה שהמשתמש שם בסל בעצמו לא נחשב שלנו, גם כשהוא באותה כמות'(p, h, shop) {
    await h.list("קוטג' 5%"); await refill(p, h, shop); await onSite(p, shop, 'פסטה פנה', 2); await onSite(p, shop, MILK, 1); await again(h); await h.list('חלב 3% 1 ליטר'); await refill(p, h, shop); await again(h); await leave(p, h, 'חלב'); await refill(p, h, shop);
    assert.doesNotMatch(await h.text(), /נשאר בסל באתר/); assert.equal(bag(p, shop).get(idOf(shop, 'פסטה פנה')), 2); assert.equal(bag(p, shop).get(idOf(shop, MILK)), 1);
  },
  async 'המשתמש הוסיף באתר חמישה אחרי החיפוש: שואלים לפני שמחליפים כמות'(p, h, shop) {
    await h.list("קוטג' 5%"); await refill(p, h, shop); await again(h); await h.list('ביצים L'); await onSite(p, shop, 'ביצים L', 5); await refill(p, h, shop, true); await h.until(async () => { const t = await h.text(); if (t.includes('כבר יש בסל שלכם באתר (5)')) return true; if (/הכול נראה תקין/.test(t)) { await p.ui(ROOT + "[...root.querySelectorAll('.dock .go')].find((b)=>!b.disabled)?.click()"); await sleep(120); } return false; }); assert.equal(bag(p, shop).get(idOf(shop, 'ביצים L')), 5); await h.click('להשאיר 5'); await cards(p, h); await h.until(async () => { await cards(p, h); return /הסל מוכן|הסל התמלא חלקית/.test(await h.text()); }); assert.equal(bag(p, shop).get(idOf(shop, 'ביצים L')), 5); assert.doesNotMatch(await h.text(), /נשאר בסל באתר/);
  },
  async 'שינו כמות באתר: לא דורסים אותה, ואומרים מה יש שם'(p, h, shop) {
    await h.list(BASIC); await refill(p, h, shop); await onSite(p, shop, 'ביצים L', 6); await again(h); await refill(p, h, shop); assert.equal(bag(p, shop).get(idOf(shop, 'ביצים L')), 6); assert.match(await h.text(), /כמות שונה באתר: ביצים L 6, וכאן 2/);
    await again(h); await h.click('עוד ביצים L'); await refill(p, h, shop, true); await h.until('כבר יש בסל שלכם באתר (6)');
  },
  async 'אחרי הזמנה הסל ריק: ממלאים הכול מחדש, ובלי אזהרות על הסל הקודם'(p, h, shop) {
    await h.list(`${BASIC}, פסטה פנה`); await refill(p, h, shop); for (const n of [MILK, "קוטג' 5%", 'ביצים L', 'פסטה פנה']) await onSite(p, shop, n, 0); await again(h); await leave(p, h, 'פסטה'); await refill(p, h, shop); assert.equal(bag(p, shop).size, 3); const t = await h.text(); assert.match(t, /הסל מוכן/); assert.doesNotMatch(t, /נשאר בסל באתר|הסרתם באתר/);
  }
};
for (const [name, go] of Object.entries(CART)) for (const shop of Object.keys(SHOP)) SCENES[`סל, ${SHOP[shop]}: ${name}`] = async (p, h) => { await only(p, h, shop); await go(p, h, shop); };
SCENES['סל, שופרסל: הסל באתר לא נקרא: אומרים מה הכנסנו ולבדוק שם, ולא טוענים שזה עדיין שם'] = async (p, h) => {
  await only(p, h, 'shufersal'); await h.list(BASIC); await refill(p, h, 'shufersal'); await again(h); p.net.unread = true; await leave(p, h, 'חלב'); await h.until('וכבר לא ברשימה: חלב 3% קרטון'); await refill(p, h, 'shufersal'); const t = await h.text(); assert.match(t, /לא הצלחתי לקרוא את הסל/); assert.doesNotMatch(t, /נשאר בסל באתר/);
};
SCENES['סל, שופרסל: האתר הכניס מוצר אבל התשובה אבדה: הוא לא נחשב חסר ולא נכנס פעמיים'] = async (p, h) => {
  await only(p, h, 'shufersal'); p.net.lost.add(idOf('shufersal', "קוטג' 5%")); await h.list(BASIC); await refill(p, h, 'shufersal'); const t = await h.text(); assert.match(t, /הסל מוכן/); assert.match(t, /3 מוצרים מחכים/); assert.equal(bag(p, 'shufersal').get(idOf('shufersal', "קוטג' 5%")), 1);
};
SCENES['סל, שופרסל: התשובה על המוצר האחרון אבדה: הוא נחשב, והאזהרה עליו נשארת'] = async (p, h) => {
  await only(p, h, 'shufersal'); p.net.lost.add(idOf('shufersal', MILK)); await h.list(BASIC); await refill(p, h, 'shufersal'); const t = await h.text(); assert.match(t, /הסל מוכן/); assert.match(t, /3 מוצרים מחכים/);
  await again(h); await leave(p, h, 'חלב'); await h.until('ולא ברשימה: חלב 3% קרטון');
};
export { barcode, idOf, sleep, ROOT };
