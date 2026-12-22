// Renders the looped L mark (cobalt on porcelain) to higgsfield/refs/mark.png: the reference for the mark painted in the last bowl.
// Free: nothing is generated. Run: node tools/mark-ref.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import sharp from 'sharp';
const ctx = { console };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['js/data.js', 'js/art.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
const svg = ctx.LH_ART.mark({ bg: '#FDFCF8', fg: '#1F3BB8' }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" ');
await sharp(Buffer.from(svg)).flatten({ background: '#FDFCF8' }).png().toFile('higgsfield/refs/mark.png');
console.log('saved higgsfield/refs/mark.png');
