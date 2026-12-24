// Real frame times while a mouse wheel scrolls the page, per section, in installed Chrome on this PC's GPU (under a minute).
// node tools/scroll-profile.mjs <url> [from 0..1] [to 0..1] [1 = add a script profile] [1 = phone size]
// Needs puppeteer-core; borrows the copy in Web Draft/ray32. Run one at a time, or they slow each other down.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/xxdem/Web Draft/ray32/package.json');
const puppeteer = require('puppeteer-core');
const [url, from = '0', to = '1', prof = '0', mobile = '0'] = process.argv.slice(2);
const vp = mobile === '1' ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1536, height: 960, deviceScaleFactor: 1.25 };
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run'], defaultViewport: vp });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const cdp = await page.createCDPSession();
await page.goto(url, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 6500));
const max = await page.evaluate((f) => { const m = document.documentElement.scrollHeight - innerHeight; scrollTo({ top: m * f, behavior: 'instant' }); return m; }, +from);
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => {
  const S = [...document.querySelectorAll('main > section')].map((s) => { const r = s.getBoundingClientRect(); return [s.dataset.film ? 'film-' + s.dataset.film : (s.id || s.className.split(' ').pop()), r.top + scrollY, r.bottom + scrollY]; });
  window.__f = []; let last = 0;
  requestAnimationFrame(function tick(t) { if (last) { const y = scrollY + innerHeight / 2, s = S.find((x) => y >= x[1] && y < x[2]); window.__f.push([t - last, s ? s[0] : 'footer']); } last = t; requestAnimationFrame(tick); });
});
if (prof === '1') { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
const t0 = Date.now();
while (Date.now() - t0 < 38000) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: vp.width * 0.45, y: vp.height / 2, deltaX: 0, deltaY: 90 });
  await new Promise((r) => setTimeout(r, 30));
  if ((await page.evaluate(() => scrollY)) >= max * +to - 6) break;
}
let p; if (prof === '1') p = (await cdp.send('Profiler.stop')).profile;
const f = await page.evaluate(() => window.__f);
await browser.close();
const by = {}; for (const [d, s] of f) (by[s] ??= []).push(d);
const q = (a, x) => a.slice().sort((m, n) => m - n)[Math.floor(a.length * x)];
console.log('errors', errs.length, errs[0] || '', '| seconds', ((Date.now() - t0) / 1000).toFixed(0));
for (const [s, a] of [...Object.entries(by), ['ALL', f.map((x) => x[0])]]) console.log(s.padEnd(12), 'frames', String(a.length).padStart(4), ' avg fps', (1000 * a.length / a.reduce((m, n) => m + n, 0)).toFixed(0).padStart(3), ' p50', q(a, 0.5).toFixed(1).padStart(5), ' p95', q(a, 0.95).toFixed(1).padStart(5), ' max', Math.max(...a).toFixed(0).padStart(4), ' over 34ms', a.filter((d) => d > 34).length);
if (p) {
  const self = {}, dt = p.timeDeltas; const node = new Map(p.nodes.map((n) => [n.id, n]));
  p.samples.forEach((id, i) => { const c = node.get(id).callFrame; const k = c.url.split('/').pop() + ' ' + (c.functionName || '(anon)') + ':' + (c.lineNumber + 1); self[k] = (self[k] || 0) + dt[i] / 1000; });
  Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 16).forEach(([k, v]) => console.log(v.toFixed(0).padStart(7), 'ms', k));
}
