// בונה דף הדגמה אחד מקוד התוסף האמיתי: node demo/build.mjs <קובץ יעד>
import { readFileSync, writeFileSync } from 'node:fs';
import { fonts } from '../brand/fonts.mjs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = [...['core/text.js', 'core/log.js', 'core/trace.js', 'core/parser.js', 'core/ranges.js', 'core/request.js', 'core/matcher.js', 'core/barcode.js', 'core/clarify.js', 'core/basket.js', 'core/line.js', 'core/review.js', 'core/ledger.js', 'core/align.js', 'core/like.js', 'core/words.js', 'core/speech.js', 'core/recorder.js', 'core/live.js', 'core/labels.js', 'core/scan.js', 'core/recipe.js', 'core/art.js', 'core/version.js', 'chains/registry.js', 'chains/page.js', 'demo/chain.js', 'engines/match.js', 'engines/list.js', 'engines/compare.js', 'ui/guide.js', 'ui/style.js', 'ui/dom.js', 'ui/review.js', 'ui/settings.js', 'ui/voice.js', 'ui/photo.js', 'ui/report.js', 'ui/compare.js', 'ui/login.js', 'ui/recipe.js', 'ui/recheck.js', 'ui/fill.js', 'panel.js'].map(read)].join('\n');
writeFileSync(process.argv[2], read('demo/page.html').replace('/*FONTS*/', () => fonts).replace('/*APP*/', () => app.replace(/<\/script/gi, '<\\/script')));
