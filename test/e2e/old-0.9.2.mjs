import { hands, ROOT } from './scenes.mjs';
// מה שהאפליקציה בגרסה 0.9.2 שמרה בפועל, אחרי רשימה עם בחירה ידנית של "חלב 3% בקבוק" בשתי הרשתות. נוצר מה-HTML של ה-APK 0.9.2 מול החנויות המדומות.
export const OLD = {
 "sal:items": "[{\"item\":{\"query\":\"חלב 3%\",\"count\":null,\"size\":null,\"group\":null},\"q\":{\"shufersal\":{\"code\":\"P_7299990000029\",\"method\":\"BY_UNIT\",\"qty\":1,\"touched\":false},\"ramilevy\":{\"code\":\"1002\",\"method\":\"BY_UNIT\",\"qty\":1,\"touched\":false}}},{\"item\":{\"query\":\"קוטג' 5%\",\"count\":null,\"size\":null,\"group\":null},\"q\":{\"shufersal\":{\"code\":\"P_7299990000036\",\"method\":\"BY_UNIT\",\"qty\":1,\"touched\":false},\"ramilevy\":{\"code\":\"1003\",\"method\":\"BY_UNIT\",\"qty\":1,\"touched\":false}}},{\"item\":{\"query\":\"ביצים L\",\"count\":2,\"size\":null,\"group\":null},\"q\":{\"shufersal\":{\"code\":\"P_7299990000043\",\"method\":\"BY_UNIT\",\"qty\":2,\"touched\":false},\"ramilevy\":{\"code\":\"1004\",\"method\":\"BY_UNIT\",\"qty\":2,\"touched\":false}}}]",
 "sal:size": "1",
 "sal:cur": "\"ramilevy\"",
 "sal:picks:shufersal": "{\"חלב 3%\":{\"name\":\"חלב 3% בקבוק\",\"brand\":\"תנובה\",\"unit\":\"2 ליטר\",\"method\":\"BY_UNIT\",\"price\":13.9,\"code\":\"P_7299990000029\",\"query\":\"חלב 3%\"}}",
 "sal:picks:ramilevy": "{\"חלב 3%\":{\"name\":\"חלב 3% בקבוק\",\"brand\":\"תנובה\",\"unit\":\"2 ליטר\",\"method\":\"BY_UNIT\",\"price\":13.5,\"code\":\"1002\",\"query\":\"חלב 3%\"}}",
 "sal:chains": "[\"shufersal\",\"ramilevy\"]"
};

// אותם צעדים במסך של 0.9.2 עצמה: מחליפים בשתי הרשתות לבקבוק של 2 ליטר, ומגדילים את הכתב
export async function oldList(p) {
  const h = hands(p), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await h.type("חלב 3%, קוטג' 5%, שני ביצים L"); await h.until(() => p.ui(ROOT + "const b=[...root.querySelectorAll('.act .go')].pop();return !!b&&!b.disabled")); await p.ui(ROOT + "root.querySelector('.round.a').click()");
  for (const i of [0, 1]) { await p.ui(ROOT + `root.querySelectorAll('.card')[${i}].click()`); await sleep(400); await p.ui(ROOT + "[...root.querySelectorAll('.list ul>li')].find((l)=>l.textContent.includes('חלב')).querySelector('[data-k=row]').click()"); await h.click('מוצר אחר'); await sleep(200); await p.ui(ROOT + "[...root.querySelectorAll('.others button')].find((b)=>b.textContent.includes('בקבוק')).click()"); await sleep(500); }
  await p.shot?.('00-old-0.9.2');
}
