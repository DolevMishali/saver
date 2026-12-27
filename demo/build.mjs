// בונה דף הדגמה אחד מקוד התוסף האמיתי: node demo/build.mjs <קובץ יעד>
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let panel = read('panel.js');
if (!panel.includes('location.reload()')) throw new Error('panel.js השתנה: אין location.reload()');
panel = panel.replace('location.reload()', 'Sal.demo.showCart()').replace(/(?:globalThis\.)?chrome(?=\?\.|\.storage)/g, 'Sal.fakeChrome');
const app = [...['core/text.js', 'core/parser.js', 'core/matcher.js', 'core/clarify.js', 'core/basket.js', 'chains/registry.js', 'demo/chain.js'].map(read), panel].join('\n');
writeFileSync(process.argv[2], read('demo/page.html').replace('/*APP*/', () => app.replace(/<\/script/gi, '<\\/script')));
