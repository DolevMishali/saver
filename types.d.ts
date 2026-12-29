// טיפוסים לבדיקה בלבד (npm run types). לא נטען באפליקציה.
// Sal הוא האובייקט המשותף לכל הקבצים. כל קובץ מוסיף לו חלק, ולכן הוא פתוח כאן.
declare var Sal: any;
declare var chrome: any;
// android/build-assets.mjs כותב אותם לתוך המסך של האפליקציה
declare const PAGE_JS: string;
declare const SHOP_JS: Record<string, string>;
interface Window { $nuxt?: any }
