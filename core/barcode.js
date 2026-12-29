// ברקוד אחיד, כדי לדעת שזה אותו מוצר בשתי רשתות. נטען גם בתוך דף הרשת (build-assets.mjs) וגם במסך שלנו.
// 13 ספרות עם ספרת ביקורת תקינה, או null כשאין ברקוד אמיתי: תוצרת בתפזורת, מעדנייה, וקודים פנימיים של הרשת.
(() => {
  const Sal = (globalThis.Sal ??= {});
  const sound = (d) => [...d].reduce((s, c, i) => s + c * (i % 2 ? 3 : 1), 0) % 10 === 0;   // על 13 ספרות
  function norm(value) {
    const d = String(value ?? '').trim(); if (!/^\d{8,14}$/.test(d)) return null;
    const code = d.replace(/^0+(?=\d{13}$)/, '').padStart(13, '0'); if (code.length !== 13 || !sound(code)) return null;
    // קידומות שמורות לשימוש פנימי בחנות (גם משקל ומחיר שמודפסים בקופה): אותו מספר הוא מוצר אחר בכל רשת
    if (/^(2|02|04)/.test(code) || /^00000[02]/.test(code) || /^0{8}/.test(code)) return null;
    return code;
  }
  // שופרסל מקצרת ברקוד ישראלי: P_4127329 הוא 7290004127329. קוד קצר מאוד הוא תוצרת (P_46 הוא מלפפון).
  function shufersal(code) {
    const d = String(code ?? '').match(/^P_(\d+)$/)?.[1]; if (!d || d.length < 5) return null;
    return norm(d.length <= 7 ? '729000' + d.padStart(7, '0') : d);
  }
  // רשת כותבת לפעמים ברקוד שגוי. לכן מבקשים גם מילה משותפת בשם, או אותו גודל כשאין שם להשוות.
  function same(a, b) {
    if (!a?.barcode || a.barcode !== b?.barcode) return false;
    const { words, stem, same: like } = Sal.text, list = (p) => words(`${p.name} ${p.brand ?? ''}`).map(stem).filter((w) => !/^\d/.test(w)), x = list(a), y = list(b);
    if (!x.length || !y.length || x.some((w) => y.some((v) => like(w, v)))) return true;
    const s = Sal.matcher?.packSize(a.unit), t = Sal.matcher?.packSize(b.unit); return !!s && !!t && s.unit === t.unit && s.value === t.value;
  }
  // rows: שורות של פריט אחד, לפי רשת. 'same' / 'other', או null כשאי אפשר לדעת (נשקל, או בלי ברקוד)
  function verdict(rows) {
    const picks = rows.filter((r) => r?.on && r.pick).map((r) => r.pick); if (picks.length < 2) return null;
    if (picks.every((p) => same(picks[0], p))) return 'same';
    const known = picks.filter((p) => p.barcode); return known.some((p) => known.some((q) => !same(p, q))) ? 'other' : null;
  }
  Sal.barcode = { norm, shufersal, same, verdict };
})();
