// בונה דף הדגמה אחד מקוד התוסף האמיתי: node demo/build.mjs <קובץ יעד>
import { readFileSync, writeFileSync } from 'node:fs';
import { svg } from '../brand/mark.mjs';
import { fonts } from '../brand/fonts.mjs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = [...['core/text.js', 'core/parser.js', 'core/matcher.js', 'core/clarify.js', 'core/basket.js', 'core/recipe.js', 'core/art.js', 'chains/registry.js', 'demo/chain.js'].map(read), `Sal.logo=${JSON.stringify(svg({ size: 112 }))};`, read('panel.js')].join('\n');
writeFileSync(process.argv[2], read('demo/page.html').replace('/*FONTS*/', () => fonts).replace('/*APP*/', () => app.replace(/<\/script/gi, '<\\/script')));
