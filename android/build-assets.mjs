// מרכיב את מסך האפליקציה לקובץ אחד: node android/build-assets.mjs [קובץ יעד]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const out = process.argv[2] ?? fileURLToPath(new URL('app/src/main/assets/index.html', import.meta.url));
const js = [`const SHOP_JS=${JSON.stringify({ shufersal: read('chains/shufersal.js'), ramilevy: read('chains/ramilevy.js') })};`,
  ...['core/text.js', 'core/parser.js', 'core/matcher.js', 'core/clarify.js', 'core/basket.js', 'core/recipe.js', 'chains/registry.js', 'chains/native.js', 'panel.js'].map(read)].join('\n');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>סל אוטומטי</title><style>html,body{margin:0;height:100%;background:#f3f5f1}</style></head><body><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
