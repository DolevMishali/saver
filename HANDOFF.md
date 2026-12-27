# Saver: מסמך העברה ל-VS Code

עודכן: 27.12.2026. הקוד נמצא בריפו הזה. גרסה 0.1.0 המקורית היא ה-commit הראשון.

## המטרה

המשתמש כותב רשימת קניות בטקסט חופשי, בוחר רשת, והסל מורכב אוטומטית באתר הרשת. בסוף הוא מקבל קישור לתשלום. הזמנה ותשלום תמיד נשארים בידיו.

דוגמה: `אני רוצה פתיתים, ירקות (מלפפון עגבנייה פלפל) וחלב`

## החלטות

- שופרסל קודם. אחריה רמי לוי ויוחננוף, ואז רשתות נוספות.
- תוסף כרום (Manifest V3): הקוד רץ בתוך החיבור הקיים של המשתמש לאתר, ולכן אין שרת ואין שמירת סיסמאות.
- כל רשת היא קובץ מתאם נפרד עם אותו ממשק.
- לא לוחצים על תשלום ולא מבצעים הזמנה מהקוד.

## מצב נוכחי

| נושא | מצב |
|---|---|
| **אפליקציית אנדרואיד Saver, 0.6.0** (המוצר העיקרי) | כתובה: שופרסל ורמי לוי, השוואה, מתכונים, כניסה לחשבון מיד כשבוחרים רשת, עריכת שורות. ה-APK נבנה ב-GitHub Actions |
| רמי לוי באתר האמיתי | נבדק מהמחשב כאורח: חיפוש, מילוי סל, פתיחת חלון הכניסה. לא נבדק עם חשבון |
| שופרסל באתר האמיתי | חיפוש נבדק מהמחשב. כניסה ומילוי סל לא נבדקו. מאמולטור ב-GitHub התקבל 403, הסיבה לא ידועה |
| תוסף לשופרסל, גרסה 0.3.0 | כתוב. לחיצה על הסמל פותחת דף אפליקציה: כניסה לחשבון, חיפוש והוספה ברקע, לואדר, וקישור לתשלום |
| בדיקות יחידה לפענוח ולהתאמה | עוברות (`npm test`) |
| בדיקת התוסף מקצה לקצה | עברה בכרומיום מול אתר מדומה בלבד (0.2.0) |
| קלט קולי | נבדק עם מנוע דיבור מדומה בלבד, לא עם מיקרופון |
| נקודות הקצה של שופרסל | נבדקו באתר האמיתי, בסל אורח |
| מילוי סל בחשבון מחובר | הצליח, אבל בלחיצות על כפתורי האתר ולא דרך התוסף |
| **התוסף עצמו באתר האמיתי** | **עדיין לא נבדק** |
| יוחננוף | נחקרה בלבד, אין קוד |

בניסיון עם החשבון נוספו 5 מוצרים. הסכום היה 79.85 ₪, מתוכו 35.90 ₪ דמי משלוח. לא בוצעה הזמנה.

## מבנה הקוד

```
saver/
  manifest.json          הרשאות: storage, וגישה ל-www.shufersal.co.il
  brand/mark.mjs         הלוגו: ממנו נוצרים האייקונים ומסך הטעינה
  background.js          לחיצה על הסמל: פותחת את דף האפליקציה
  core/text.js           נרמול עברית, גזע מילה, השוואת מילים
  core/parser.js         טקסט חופשי -> [{query, count, size, group}]
  core/matcher.js        דירוג תוצאות וחישוב כמות
  core/clarify.js        שאלות חידוד, וזיכרון הבחירות
  core/recipe.js         מתכון (JSON-LD, רשימה בדף או טקסט) -> מרכיבים לחיפוש
  chains/ramilevy.js     המתאם לרמי לוי. רץ בתוך הדף (צריך $nuxt), ולכן רק באפליקציה
  core/basket.js         סכום משוער והשוואה בין רשתות
  chains/registry.js     הרשתות שמוצגות בממשק. רשת פעילה כשהמתאם שלה נטען
  app.html               דף האפליקציה
  chains/native.js       באפליקציית הטלפון: מפעיל את המתאם בחלון דפדפן פנימי
  android/               wrapper לאנדרואיד: שני WebView, בלי תלויות. ה-APK נבנה ב-GitHub Actions
  chains/remote.js       בדף האפליקציה: מעביר כל פעולה ללשונית של הרשת ומנהל כניסה
  worker.js              בלשונית הרשת: מבצע את הפעולות עם החיבור של המשתמש
  chains/shufersal.js    המתאם: search(), add()
  panel.js               הממשק (Shadow DOM, עברית, RTL)
  test/run.mjs           בדיקות יחידה
```

כל הקבצים חולקים את האובייקט הגלובלי `Sal`, ונטענים לפי הסדר שב-`manifest.json`. אין שלב build ואין תלויות.

### ממשק של מתאם רשת

```js
Sal.chains.<id> = {
  id, name,
  checkoutUrl,                              // דף הסיכום. רק קישור, הקוד לא פועל בו
  search(query, limit) -> Promise<Product[]>,
  add(code, method, qty) -> Promise<void>   // זורק שגיאה אם המוצר לא נכנס לסל
}

Product = {
  code, name, description, brand, unit, price,
  method,      // BY_UNIT | BY_WEIGHT | BY_PACKAGE
  sellBy,      // שיטות המכירה המותרות, למשל ['BY_WEIGHT', 'BY_UNIT']
  qtyStep,     // קפיצת כמות מחייבת בשיטה method, או null. הכמות מעוגלת כלפי מעלה
  ppu,         // מחיר ליחידת מידה
  ppuBase,     // בסיס ההשוואה, למשל "100 גרם"
  image, inStock, produce,
  inCart       // כמות שכבר בסל, או null
}
```

### התנהגות

- **פענוח:** פסיקים, שורות, `ירקות (...)`, `ירקות: ...`, ו' החיבור, `2 חלב`, `חלב x3`, `חצי קילו עגבניות`, `6 קולה 1.5 ליטר`. ב-`חלב 3%` המספר אינו כמות.
- **מוצר במשקל בלי כמות:** ירקות, פירות ועוף 1 ק"ג, בשר ודגים 500 גרם, מעדנייה 200 גרם. במעדנייה מועדפת אריזה, ומוצגות כמויות לבחירה עם מחיר לכל אחת.
- **עריכה:** שורה שלא נמצאה (וכל שורה אחרת) אפשר לנסח מחדש. החיפוש חוזר בכל הרשתות, והתיקון נזכר לפעם הבאה. כינויים נפוצים (`גמבה`) ב-`core/clarify.js`.
- **ירק במשקל:** `3 פלפל` נכנס כ-3 יחידות.
- **ביצים:** `12 ביצים` הופך למארז אחד של 12.
- **דירוג:** חפיפת מילים, המילה הראשונה בשם, סדר האתר, העדפה למוצר במשקל, והורדה לגרסאות שלא ביקשו (חריף, אורגני, נטול לקטוז ועוד).
- **התאמה לא ודאית:** מוצגת לא מסומנת.
- **זיכרון:** כל מוצר שנוסף נשמר ב-`chrome.storage.local` תחת `picks:shufersal`, ומוצע ראשון בפעם הבאה. גם בחירה בשאלת חידוד או ב"החלף" נשמרת מיד. הפורמט: `מפתח -> {code, query}`, ומחרוזת מגרסה 0.1.0 עדיין נקראת.
- **שאלות חידוד:** רק לפריט כללי (`חלב`, `שמנת`, `ביצים`, `גבינה`). הכללים ב-`core/clarify.js`.
- **אותו מוצר במשקל וגם ביחידות:** רק שורה אחת נשארת מסומנת, כי האתר דורס כמות קודמת.
- **העדפת הזול:** השוואה לפי מחיר ליחידת מידה, רק בין מוצרים דומים.

## שופרסל: ממצאים

בסיס: `https://www.shufersal.co.il/online/he`

אלה נקודות קצה פנימיות ולא API רשמי, ולכן הן עלולות להשתנות בלי הודעה.

**חיפוש**

```
GET /search/results?q=<טקסט>&limit=20
accept: application/json
x-requested-with: XMLHttpRequest
```

מחזיר `{results, pagination, facets}`. שדות שימושיים: `code`, `name`, `price.value`, `sellingMethod.code`, `unitDescription`, `brandName`, `pricePerUnit.value`, `valueForComparison`, `unitForComparison`, `stock.stockLevelStatus.code`, `allCategoryCodes` (`A04` = פירות וירקות), `cartStatus`.

**הוספה לסל**

```
POST /cart/add?cartContext[openFrom]=SEARCH&cartContext[recommendationType]=REGULAR
content-type: application/json
CSRFToken: <התוכן של meta[name="_csrf"]>

{"productCodePost":"P_46","productCode":"P_46","sellingMethod":"BY_WEIGHT",
 "qty":1,"frontQuantity":1,"comment":"","affiliateCode":""}
```

- מחזיר HTML של הסל. מאמתים לפי `[data-entry-qty]` ו-`data-product-code`.
- **הכמות נקבעת ולא מתווספת.** הוספה של 2 למוצר שכבר בסל נותנת 2.
- מוצר במשקל אפשר להוסיף גם ב-`BY_UNIT`.
- מחיר של `BY_PACKAGE` מוצג לק"ג, ולכן אינו נכלל בסכום המשוער. כשהאריזה כתובה (`כ- 200 גרם`) מוצג לידו מחיר משוער ליחידה.
- `weightIncrement` הוא קפיצת המשקל בגרמים (100 בגבינה). הוספה של 0.2 ק"ג נבדקה בסל אורח.

**בדיקת חיבור**

`GET /my-account` מפנה ל-`/login` כשאין חיבור (נבדק ללא חשבון). מהתשובה נלקח גם `_csrf` טרי, כי הוא מתחלף בהתחברות. התוסף לא רואה ולא שומר סיסמה.

**פעולות נוספות**

- קריאת הסל: `GET /cart/load`
- הסרה: `POST /cart/update?entryNumber=<n>&qty=0`, בפורמט `application/x-www-form-urlencoded`, עם `quantity=0` ו-`CSRFToken` בגוף. לקרוא את הסל מחדש לפני כל הסרה, כדי לא להסתמך על `entryNumber` ישן.
- **קישור לתשלום:** `https://www.shufersal.co.il/online/he/cart/cartsummary`. עובד רק בדפדפן שמחובר לאותו חשבון.

## רמי לוי: ממצאים להמשך

**חיפוש**

```
POST https://www.rami-levy.co.il/api/catalog?
{"q":"מלפפון","store":"331","aggs":0}
```

- מחזיר `data[]` עם `id`, `name`, `price.price`, `prop`, `multiplication` (קפיצת כמות), `group.name`, `gs.Net_Content`, `gs.BrandName`, `images`, `available_in`.
- `prop.sw_shakil === 1` מסמן מוצר במשקל.
- 331 הוא חנות ברירת המחדל באתר.

**הוספה לסל**

- הסל מנוהל ב-Vuex ונשמר ב-`localStorage.ramilevy`, תחת `cart.items`.
- ההוספה שנבדקה: `window.$nuxt.$store.commit('cart/updateItem', {...product, amount: 2})`
- `amount` הוא הכמות הסופית.
- אחרי כל הוספה לחכות ש-`state.cart.loadingCart` יחזור ל-`false`, כי עדכון חדש מבטל את הקודם.
- content script רגיל לא רואה את `$nuxt`. צריך סקריפט עם `"world": "MAIN"` וגשר הודעות ביניהם.

**כניסה ותשלום (נבדק 27.12.2026)**

- סל אורח נשמר, ולפי קוד האתר מתמזג לחשבון בכניסה. לכן נכנסים רק בתשלום.
- אורח שנכנס ל-`/he/dashboard/checkout` מועבר ל-`/he/dashboard/information`. במקום זה: `$nuxt.$root.$emit('OpenLoginModal', {name: 'dashboard-checkout'})`.
- תמונות: `https://img.rami-levy.co.il` + `images.small`. מחובר: `state.authuser.user`.

**פתוח**

- `פלפל` מחזיר קודם פלפל שחור. כנראה צריך העדפה לקבוצת `ירקות` או חיפוש שני.
- `פלפל` עם `amount: 1.5` נשמר כ-2, כי המוצר נמכר ביחידות.
- לא נבדקו: כתובת התמונות, קישור התשלום, חשבון מחובר.

## יוחננוף: ממצאים להמשך

האתר בנוי על Magento GraphQL: `https://api.yochananof.co.il/graphql`. אין introspection.

**חיפוש**

```graphql
query($s: String) {
  products(search: $s, pageSize: 20) {
    items {
      sku name brand item_unit by_kilo stock_status
      categories { name }
      small_image { url }
      baseprice_product_amount baseprice_product_unit
      baseprice_reference_amount baseprice_reference_price baseprice_reference_unit
      stock_item_config { min_sale_qty max_sale_qty qty_increments }
      price_range { minimum_price { final_price { value } } }
    }
  }
}
```

`by_kilo` שווה 1 למוצר במשקל. קפיצת הכמות נמצאת ב-`qty_increments`.

**הוספה לסל**

```graphql
mutation($c: String!, $i: [CartItemInput!]!) {
  addProductsToCart(cartId: $c, cartItems: $i) {
    cart { items { uid quantity product { sku name } } }
    user_errors { code message }
  }
}
```

- פריט: `{sku: "695", quantity: 1.5}`. נבדק בסל אורח, עם `cartId` מתוך `localStorage.cartId`.
- לפי קוד האתר, מוצר שכבר בסל מתעדכן דרך `updateCartItems` עם `cart_item_uid`. לא נבדק.
- משתמש מחובר: האתר שולח `Authorization: Bearer <token>` ו-`Store: <storeId>`. לא נמצא היכן נשמר הטוקן ואיך מתקבל הסל של משתמש מחובר.
- קישור התשלום לא נבדק.

## הצעדים הבאים

1. לטעון את התוסף ב-`chrome://extensions` (מצב מפתח, טעינת unpacked) ולבדוק אותו באתר שופרסל עם חשבון מחובר ורשימה קצרה.
2. ~~קישור לדף התשלום במסך הסיום.~~ בוצע ב-0.2.0.
3. לתקן התאמות שגויות שיתגלו, ולהוסיף לכל אחת בדיקה ב-`test/run.mjs`.
4. בחירת רשת: תיבות הסימון וההשוואה מוכנות. עדיין צריך לחבר ריצה מול כמה רשתות: `panel.js` עובד עם `Sal.chains.shufersal`, ו-`background.js` ו-`manifest.json` מכירים רק את שופרסל.
5. ~~קפיצת כמות ומכירה לפי יחידות בממשק המתאם.~~ בוצע ב-0.2.0 (`qtyStep`, `sellBy`).
6. לכתוב את המתאמים לרמי לוי וליוחננוף.

## ניקיון שנשאר

בדפדפן המובנה של אפליקציית Claude נשארו פריטי בדיקה בסלי אורח: ברמי לוי (חלב ופלפל שחור) וביוחננוף (1.5 ק"ג מלפפון). כדאי לרוקן אותם לפני התחברות לחשבון שם.

## הודעת פתיחה לצ'אט ב-VS Code

> קרא את HANDOFF.md ואת הקוד בתיקייה. זה תוסף כרום שממלא סל קניות מרשימה. התחל מצעדים 1 ו-2: עזור לי לבדוק את התוסף באתר שופרסל האמיתי, והוסף קישור לדף התשלום במסך הסיום. אל תבצע הזמנה או תשלום. אחר כך נמשיך לרמי לוי וליוחננוף.
