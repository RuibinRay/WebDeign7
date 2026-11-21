/*
 * The brushed Chinese characters (Ma Shan Zheng) are loaded as a tiny subset: only the characters the
 * site actually shows. This script collects them from js/data.js (every `cn` field) plus the few written
 * in the pages, and rewrites the Google Fonts link in every HTML file. Run it after changing a `cn` name:
 *
 *   node tools/fonts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {};
ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8'), ctx);
const D = ctx.LONGHAND;

let text = '拉面一清二白三红四绿五黄正';
for (const list of [D.pulls, D.bowls, D.sides, D.drinks, D.extras, D.five]) for (const it of list) text += (it.cn || '') + (it.n && typeof it.n === 'string' ? it.n : '');
const chars = [...new Set([...text].filter((c) => c.charCodeAt(0) > 0x2e7f))].sort().join('');
const param = 'family=Ma+Shan+Zheng&text=' + encodeURIComponent(chars);

let n = 0;
for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith('.html'))) {
  const file = path.join(ROOT, f), src = fs.readFileSync(file, 'utf8');
  const out = src.replace(/family=Ma\+Shan\+Zheng&text=[^&"]*/g, param);
  if (out !== src) { fs.writeFileSync(file, out); n++; }
}
console.log(`  ${chars.length} characters: ${chars}\n  updated ${n} page(s)`);
