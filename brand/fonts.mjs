// גופני העיצוב (רישיון OFL, בתיקיית fonts), מוטמעים בדף. ב-Karantina הספרות 8 ו-0 כמעט זהות, ולכן ספרות תמיד ב-Assistant.
import { readFileSync } from 'node:fs';
export const fonts = [['Karantina', 'karantina', 700], ['Assistant', 'assistant', '400 800']].flatMap(([family, f, weight]) => [['he', 'U+0590-05FF,U+200C-2010,U+20AA'], ['la', f === 'karantina' ? 'U+0000-002D,U+003A-00FF' : 'U+0000-00FF,U+2212']].map(([part, range]) =>
  `@font-face{font-family:${family};font-weight:${weight};unicode-range:${range};src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${f}-${part}.woff2`, import.meta.url)).toString('base64')})}`)).join('');
