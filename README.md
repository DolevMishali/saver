# Saver

## התקנה
1. להוריד את הריפו לתיקייה קבועה.
2. בכרום: `chrome://extensions` ← להפעיל "מצב מפתח" ← "טעינת פריט unpacked" ← לבחור את תיקיית הריפו.
3. ללחוץ על סמל התוסף. נפתח דף האפליקציה, ומשם נכנסים לחשבון בדף של שופרסל.

## אפליקציית אנדרואיד
ב-GitHub: Actions ← Android ← הריצה האחרונה ← `Saver`. הקוד ב-`android/` וב-`chains/native.js`.

## מבנה
- `core/parser.js` טקסט חופשי לרשימת פריטים וכמויות
- `core/matcher.js` דירוג מוצרים וחישוב כמות
- `core/clarify.js` שאלות חידוד וזיכרון בחירות
- `core/basket.js` סכום משוער והשוואה בין רשתות
- `core/art.js` ציורי מוצרים, עד שמגיעה התמונה מהרשת
- `core/labels.js` ו-`core/scan.js` ממה שנקרא בתמונה למוצרים (המודלים: `node android/get-models.mjs`, רישיונות ב-`android/sight-licenses.txt`)
- `brand/` לוגו, צבעים וגופנים (רישיון OFL)
- `chains/registry.js` רשימת הרשתות בממשק
- `chains/selfpoint.js` מתאם אחד לאתרי Self Point, כרגע קרפור בניסיון
- `engines/` המנועים: מחליטים בלי להכיר את המסך. החלוקה מוסברת ב-`HANDOFF.md`
- `core/barcode.js` ו-`core/align.js` אותו מוצר בכל הרשתות לפי ברקוד
- `chains/shufersal.js` חיפוש והוספה לסל. רשת נוספת = קובץ עם אותו ממשק
- `panel.js` הממשק: דף מלא ב-`app.html`, ופאנל בתוך אתר הרשת
- `chains/remote.js` ו-`worker.js` הפעלת לשונית הרשת ברקע מתוך דף האפליקציה
- `demo/` דף הדגמה עם מוצרים מומצאים: `node demo/build.mjs <קובץ יעד>`

בדיקות: `npm test`. מסלולים מלאים מהרשימה ועד דף התשלום: `npm run e2e`
