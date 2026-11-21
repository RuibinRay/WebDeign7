/* Sanity check: every drawing builds in Node without NaN or undefined in its markup, and every shot is complete.  node tools/check.cjs */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '..');
const ctx = {};
ctx.globalThis = ctx; ctx.window = ctx;
for (const f of ['js/data.js', 'js/art.js'].concat(fs.existsSync(path.join(R, 'js/shots.js')) ? ['js/shots.js'] : [])) vm.runInNewContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx, { filename: f });
const A = ctx.LH_ART, D = ctx.LONGHAND;
let bad = 0;
const test = (name, out) => { if (/NaN|undefined/.test(out)) { bad++; console.log('BAD', name, out.match(/.{40}(NaN|undefined).{20}/)[0]); } };
D.bowls.forEach((b) => { [4, 5, 6, 7, 8].forEach((p) => test('bowlTop ' + b.id + p, A.bowlTop(b, p))); test('lift ' + b.id, A.poster({ art: 'lift', bowl: b.id })); });
['nest', 'hands', 'pot', 'bench', 'rope', 'mix', 'shop', 'counter', 'five', 'jar', 'tea', 'sides'].forEach((a) => test(a, A.poster({ art: a, bowl: 'clear', pull: 7, pulls: 8 })));
[4, 5, 6, 7, 8].forEach((p) => test('section' + p, A.section(p)));
test('tally', A.tally(3, 8)); test('steam', A.steam()); test('map', A.map()); test('wordmark', A.wordmark()); test('mark', A.mark());
if (ctx.LONGHAND_SHOTS) {
  const S = ctx.LONGHAND_SHOTS;
  S.shots.forEach((s) => { test('shot ' + s.id, A.poster(s)); if (!s.alt || !s.brief || !s.prompt || !s.aspect || !s.bg) { bad++; console.log('INCOMPLETE', s.id); } });
  console.log('shots', S.shots.length, 'films', S.films.length);
}
console.log(bad ? bad + ' problems' : 'all drawings ok');
