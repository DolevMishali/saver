// מביא את המודלים של זיהוי המוצרים (כ-19MB) לתיקיית הנכסים: node android/get-models.mjs
// הם שמורים בענף נפרד, saver-models, כדי שהקוד יישאר קל. הסכומים כאן מוודאים שנבנה בדיוק מה שנמדד.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const BRANCH = 'saver-models', at = (p) => fileURLToPath(new URL(p, import.meta.url)), sum = (b) => createHash('sha256').update(b).digest('hex');
const want = JSON.parse(readFileSync(at('models.json'), 'utf8')), dir = at('app/src/main/assets/sight/');
mkdirSync(dir, { recursive: true });
const missing = Object.entries(want).filter(([f, h]) => !existsSync(dir + f) || sum(readFileSync(dir + f)) !== h);
if (missing.length) {
  const git = (...a) => execFileSync('git', a, { cwd: at('..'), maxBuffer: 1 << 28 });
  git('fetch', '--depth=1', 'origin', BRANCH);
  for (const [f, h] of missing) {
    const b = git('show', 'FETCH_HEAD:' + f);
    if (sum(b) !== h) throw new Error(`${f}: הקובץ בענף ${BRANCH} אינו זה שרשום ב-android/models.json`);
    writeFileSync(dir + f, b);
  }
}
console.log(`models ok (${Object.keys(want).length})`);
