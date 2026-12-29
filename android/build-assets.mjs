// מרכיב את מסך האפליקציה לקובץ אחד: node android/build-assets.mjs [קובץ יעד]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svg, vector, SUN, INK } from '../brand/mark.mjs';
import { fonts } from '../brand/fonts.mjs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('app/src/main/assets/index.html', import.meta.url));
globalThis.Sal ??= {}; await import('../chains/selfpoint.js'); const selfpoint = Object.keys(globalThis.Sal.selfpoint.SHOPS);
const js = [`const SHOP_JS=${JSON.stringify({ shufersal: read('chains/shufersal.js'), ramilevy: read('chains/ramilevy.js'), ...Object.fromEntries(selfpoint.map((id) => [id, `${read('chains/selfpoint.js')}\n(globalThis.Sal.chains ??= {}).${id} = globalThis.Sal.selfpoint.make('${id}');`])) })},PAGE_JS=${JSON.stringify(read('chains/page.js') + '\n' + read('core/barcode.js'))};`,
  ...['core/text.js', 'core/log.js', 'core/trace.js', 'core/parser.js', 'core/ranges.js', 'core/request.js', 'core/matcher.js', 'core/barcode.js', 'core/clarify.js', 'core/basket.js', 'core/line.js', 'core/review.js', 'core/ledger.js', 'core/align.js', 'core/like.js', 'core/words.js', 'core/speech.js', 'core/recorder.js', 'core/live.js', 'core/labels.js', 'core/scan.js', 'core/recipe.js', 'core/art.js', 'core/version.js', 'chains/registry.js', 'chains/page.js', 'chains/selfpoint.js', 'chains/native.js', 'engines/match.js', 'engines/list.js', 'engines/compare.js', 'engines/fill.js', 'ui/guide.js', 'ui/style.js', 'ui/dom.js', 'ui/review.js', 'ui/settings.js', 'ui/voice.js', 'ui/photo.js', 'ui/report.js', 'ui/compare.js', 'ui/login.js', 'ui/recipe.js', 'ui/news.js', 'ui/fill.js', 'panel.js'].map(read)].join('\n');
if (process.argv.includes('--icon')) writeFileSync(new URL('app/src/main/res/drawable/mark.xml', import.meta.url), vector());
// מסך טעינה: אותו רקע וסמל כמו מסך הפתיחה של אנדרואיד, והמטבע נופל לשקית
const splash = `<div id="splash" role="img" aria-label="Saver">${svg({ size: 220 })}<b>${globalThis.Sal.brand.name}</b><span>מרשימה להשוואה ולקנייה</span></div>`;
const css = `#splash{position:fixed;inset:0;z-index:2147483600;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${SUN};color:${INK};font-family:Assistant,Roboto,Arial,sans-serif;transition:opacity .35s}
#splash svg{margin:-30px 0 -34px}#splash b{font:800 52px/1 Assistant,sans-serif;animation:sr .5s .35s both}#splash span{margin-top:6px;font-size:19px;font-weight:600;animation:sr .5s .5s both}
#splash .coin,#splash .ring{animation:sc .7s cubic-bezier(.3,1.5,.6,1) both}#splash .handle,#splash .bag,#splash .s{animation:sb .45s ease-out both;transform-origin:54px 80px}
#splash.off{opacity:0;pointer-events:none}@keyframes sc{from{transform:translateY(-34px);opacity:0}}@keyframes sb{from{transform:scale(.86)}}@keyframes sr{from{transform:translateY(10px);opacity:0}}@media(prefers-reduced-motion:reduce){#splash *{animation:none!important}}`;
const bye = `{const t0=Date.now();document.addEventListener('saver:ready',()=>setTimeout(()=>{const s=document.getElementById('splash');s.className='off';setTimeout(()=>s.remove(),400)},Math.max(0,650-(Date.now()-t0))))}`;
mkdirSync(dirname(out), { recursive: true });
copyFileSync(new URL('sight-licenses.txt', import.meta.url), dirname(out) + '/licenses.txt');
writeFileSync(out, `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Saver</title><style>${fonts}${css}html,body{margin:0;height:100%;background:${SUN}}</style></head><body>${splash}<script>${bye}${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
