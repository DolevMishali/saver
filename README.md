# Saver: המשקלות של זיהוי המוצרים

הענף הזה מחזיק רק את קובצי המודלים, כדי שענפי הקוד יישארו קלים. הקוד מביא אותם עם `node android/get-models.mjs` ומוודא מול `android/models.json`.

- `products.onnx` איפה המוצרים, ואילו פירות וירקות (YOLOX-tiny)
- `lines.onnx` איפה יש כיתוב (PP-OCRv6 small)
- `letters.onnx`, `letters.txt` קריאת הכיתוב (paddleocr-hebrew)

הרישיונות ב-`LICENSES.txt`.
