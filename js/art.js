/*
 * LONGHAND: everything drawn in code.
 *
 *   word      the wordmark, written as ONE continuous strand (a list of points, so it can be pulled straight)
 *   mark      the looped "L" from that strand: favicon, nav, stamps
 *   bowlTop   a bowl seen from above, built from the same data as the 3D bowl (broth, toppings, pull)
 *   poster    the stand-in for a photo that does not exist yet, by art type
 *   nest, section, steam, tally, seam, map: the small brand drawings
 *
 * Nothing here is an image file. Change js/data.js and the drawings follow.
 */
(function (root) {
  var D = root.LONGHAND;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (a, b, t) { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var f1 = function (n) { return (Math.round(n * 10) / 10).toString(); };
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  var hash = function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };

  var C = {
    cobalt: '#2140C4', deep: '#131F5E', night: '#0B1236', flour: '#F6F2E9', porcelain: '#FDFCF8', ink: '#101737',
    wheat: '#F0D48A', dough: '#E5C674', chili: '#EE4318', chiliDeep: '#B92D0A', broth: '#D9A441', herb: '#3F8F4F', steel: '#C9CEDA',
  };

  /* ───────────── the wordmark: one strand ─────────────
     Each letter is a run of pen positions (x right, y up; x-height 100, baseline 0). A letter starts where
     the one before it ended, so the whole word is a single unbroken line. A centripetal Catmull-Rom spline
     through the positions gives the handwriting its curves. */
  var GLYPHS = {
    L: { adv: 140, pts: [[18, 112], [64, 176], [98, 208], [90, 229], [66, 210], [52, 120], [40, 42], [22, 8], [-5, 10], [0, 36], [34, 27], [80, 2], [114, 4], [140, 20]] },
    o: { adv: 96, pts: [[22, 58], [50, 95], [36, 100], [14, 72], [11, 34], [34, 2], [60, 22], [68, 60], [54, 92], [74, 84], [96, 88]] },
    nh: { adv: 100, pts: [[16, 98], [28, 80], [30, 6], [32, 48], [50, 96], [65, 74], [67, 18], [77, 3], [100, 20]] },
    g: { adv: 100, pts: [[24, 60], [54, 93], [38, 100], [13, 70], [11, 32], [33, 2], [57, 24], [65, 70], [66, 97], [66, 26], [61, -44], [42, -90], [17, -84], [8, -58], [30, -22], [66, 4], [100, 20]] },
    h: { adv: 94, pts: [[20, 70], [40, 150], [46, 205], [34, 220], [24, 198], [22, 110], [22, 5], [24, 46], [42, 96], [57, 75], [59, 18], [69, 3], [94, 20]] },
    a: { adv: 100, pts: [[24, 60], [54, 93], [38, 100], [13, 70], [11, 32], [33, 2], [57, 24], [65, 70], [67, 97], [67, 26], [76, 4], [100, 20]] },
    n: { adv: 106, pts: [[9, 58], [22, 96], [33, 78], [35, 6], [37, 48], [55, 96], [70, 74], [72, 18], [82, 3], [106, 20]] },
    d: { adv: 150, pts: [[24, 60], [54, 93], [38, 100], [13, 70], [11, 32], [33, 2], [57, 24], [65, 70], [70, 150], [72, 214], [69, 150], [68, 28], [78, 4], [104, 14], [150, 44], [206, 58], [262, 44]] },
  };
  var WORD = ['L', 'o', 'nh', 'g', 'h', 'a', 'n', 'd'];
  var SLANT = 0.2;

  function bezier(p1, b1, b2, p2, n, out) {
    for (var i = 1; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([
        u * u * u * p1[0] + 3 * u * u * t * b1[0] + 3 * u * t * t * b2[0] + t * t * t * p2[0],
        u * u * u * p1[1] + 3 * u * u * t * b1[1] + 3 * u * t * t * b2[1] + t * t * t * p2[1],
      ]);
    }
  }
  function spline(P, per, segs) {
    var out = [P[0].slice()], n = P.length;
    for (var i = 0; i < n - 1; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
      var d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), d3 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
      var a1 = Math.sqrt(d1), a2 = Math.sqrt(d2), a3 = Math.sqrt(d3), b1, b2;
      if (a1 < 1e-4) b1 = p1; else {
        var k1 = 3 * a1 * (a1 + a2);
        b1 = [(d1 * p2[0] - d2 * p0[0] + (2 * d1 + 3 * a1 * a2 + d2) * p1[0]) / k1, (d1 * p2[1] - d2 * p0[1] + (2 * d1 + 3 * a1 * a2 + d2) * p1[1]) / k1];
      }
      if (a3 < 1e-4) b2 = p2; else {
        var k2 = 3 * a3 * (a3 + a2);
        b2 = [(d3 * p1[0] - d2 * p3[0] + (2 * d3 + 3 * a3 * a2 + d2) * p2[0]) / k2, (d3 * p1[1] - d2 * p3[1] + (2 * d3 + 3 * a3 * a2 + d2) * p2[1]) / k2];
      }
      bezier(p1, b1, b2, p2, per, out);
      if (segs) segs.push([b1, b2, p2]);
    }
    return out;
  }
  /* points spaced evenly along a polyline */
  function resample(P, count) {
    var L = [0];
    for (var i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    var total = L[L.length - 1], out = [], j = 1;
    for (var k = 0; k < count; k++) {
      var want = (k / (count - 1)) * total;
      while (j < L.length - 1 && L[j] < want) j++;
      var t = (want - L[j - 1]) / ((L[j] - L[j - 1]) || 1);
      out.push([lerp(P[j - 1][0], P[j][0], t), lerp(P[j - 1][1], P[j][1], t)]);
    }
    out.length_ = total;
    return out;
  }
  function buildWord(letters, tail) {
    var pen = [], x = 0;
    letters.forEach(function (ch, i) {
      var g = GLYPHS[ch], pts = g.pts;
      if (tail === false && i === letters.length - 1) pts = pts.slice(0, -3);
      pts.forEach(function (p) { pen.push([x + p[0] + p[1] * SLANT, -p[1]]); });
      x += g.adv;
    });
    var segs = [], raw = spline(pen, 10, segs), minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    raw.forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    raw.forEach(function (p) { p[0] -= minX; p[1] -= minY; });
    var q = function (p) { return f1(p[0] - minX) + ' ' + f1(p[1] - minY); };
    var d = 'M' + q(pen[0]) + segs.map(function (c) { return 'C' + q(c[0]) + ' ' + q(c[1]) + ' ' + q(c[2]); }).join('');
    return { raw: raw, d: d, w: maxX - minX, h: maxY - minY, base: -minY };
  }
  var word = buildWord(WORD);
  word.pts = resample(word.raw, 520);
  word.len = word.pts.length_;

  var pathOf = function (pts) { return 'M' + pts.map(function (p) { return f1(p[0]) + ' ' + f1(p[1]); }).join('L'); };
  /* the wordmark as an SVG: a strand, with a darker edge so it reads as a noodle and not a line */
  function wordmark(o) {
    o = o || {};
    var pad = 16, sw = o.weight || 15;
    var d = word.d;
    return '<svg class="wordmark" viewBox="' + [-pad, -pad, f1(word.w + pad * 2), f1(word.h + pad * 2)].join(' ') + '" role="img" aria-label="Longhand" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      (o.edge ? '<path d="' + d + '" stroke="' + o.edge + '" stroke-width="' + (sw + 5) + '"/>' : '') +
      '<path d="' + d + '" stroke="' + (o.color || 'currentColor') + '" stroke-width="' + sw + '"/></svg>';
  }
  /* the mark: the capital L of the strand, in a bowl-round disc */
  var markL = (function () {
    var g = buildWord(['L'], true);
    return { d: g.d, w: g.w, h: g.h };
  })();
  function mark(o) {
    o = o || {};
    var s = 150 / markL.h, tx = (256 - markL.w * s) / 2 - 6, ty = (256 - markL.h * s) / 2;
    return '<svg viewBox="0 0 256 256" aria-hidden="true"><circle cx="128" cy="128" r="124" fill="' + (o.bg || C.chili) + '"/>' +
      '<g transform="translate(' + f1(tx) + ' ' + f1(ty) + ') scale(' + s.toFixed(3) + ')" fill="none" stroke="' + (o.fg || C.flour) + '" stroke-width="' + f1(17 / s) + '" stroke-linecap="round" stroke-linejoin="round"><path d="' + markL.d + '"/></g></svg>';
  }

  /* ───────────── small helpers for the drawings ───────────── */
  var TAU = Math.PI * 2;
  function curveD(P) {
    var segs = [];
    spline(P, 1, segs);
    return 'M' + f1(P[0][0]) + ' ' + f1(P[0][1]) + segs.map(function (c) { return 'C' + f1(c[0][0]) + ' ' + f1(c[0][1]) + ' ' + f1(c[1][0]) + ' ' + f1(c[1][1]) + ' ' + f1(c[2][0]) + ' ' + f1(c[2][1]); }).join('');
  }
  var svg = function (w, h, body, cls) { return '<svg class="' + (cls || 'draw') + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" preserveAspectRatio="xMidYMid ' + (/cover/.test(cls || '') ? 'slice' : 'meet') + '">' + body + '</svg>'; };
  var el = function (tag, a) { var o = '<' + tag; for (var k in a) o += ' ' + k + '="' + a[k] + '"'; return o + '/>'; };

  /* noodles seen from above: loops whose count and width come from the number of pulls */
  var N2D = { 4: { n: 6, w: 23 }, 5: { n: 10, w: 10.5 }, 6: { n: 15, w: 6.2 }, 7: { n: 20, w: 4.3 }, 8: { n: 30, w: 2.7 } };
  function swirl(pull, R0, seed, cx, cy) {
    var cfg = N2D[pull] || N2D[7], R = rng(seed), out = '';
    for (var i = 0; i < cfg.n; i++) {
      var th0 = R() * TAU, dir = R() < 0.5 ? -1 : 1, turns = 0.8 + R() * 0.9, f = 1.2 + R() * 1.6, ph = R(), pts = [];
      for (var k = 0; k <= 14; k++) {
        var t = k / 14, th = th0 + dir * t * turns * TAU, r = R0 * (0.05 + 0.88 * Math.abs(Math.sin(Math.PI * (t * f + ph))));
        pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
      }
      var d = curveD(pts);
      out += '<path d="' + d + '" stroke="#B48428" stroke-width="' + f1(cfg.w + 2.2) + '"/><path d="' + d + '" stroke="#EDC25A" stroke-width="' + cfg.w + '"/>';
    }
    return '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' + out + '</g>';
  }

  /* toppings from above. The same sector logic as the 3D bowl, so 2D and 3D agree on what sits where. */
  function tops2d(bowl, seed, cx, cy) {
    var R = rng(seed), out = '', soup = !!bowl.broth;
    var sect = bowl.tops.filter(function (t) { return ['chili', 'herb', 'peanut'].indexOf(t) < 0; });
    var arc = function (type, count, rad, spread, fn) {
      var a0 = (sect.indexOf(type) / Math.max(1, sect.length)) * TAU + 0.6;
      for (var i = 0; i < count; i++) {
        var a = a0 + ((i - (count - 1) / 2) / Math.max(1, count - 1)) * spread;
        out += fn(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, a, i);
      }
    };
    var scat = function (count, rMax, fn) { for (var i = 0; i < count; i++) { var a = R() * TAU, r = Math.sqrt(R()) * rMax; out += fn(cx + Math.cos(a) * r, cy + Math.sin(a) * r, a, i); } };
    var rect = function (x, y, w, h, rot, fill, rx) { return '<rect x="' + f1(-w / 2) + '" y="' + f1(-h / 2) + '" width="' + w + '" height="' + h + '" rx="' + (rx || 3) + '" fill="' + fill + '" transform="translate(' + f1(x) + ' ' + f1(y) + ') rotate(' + f1(rot) + ')"/>'; };
    var oval = function (x, y, rx, ry, rot, fill, extra) { return '<ellipse rx="' + f1(rx) + '" ry="' + f1(ry) + '" fill="' + fill + '" transform="translate(' + f1(x) + ' ' + f1(y) + ') rotate(' + f1(rot) + ')"' + (extra || '') + '/>'; };
    var j = function (k) { return (R() - 0.5) * k; }, deg = function (a) { return (a * 180) / Math.PI; };
    bowl.tops.forEach(function (type) {
      if (type === 'radish') arc(type, 5, 82, 1.5, function (x, y) { return oval(x, y, 19, 19, 0, '#FBFAF4', ' stroke="#D9D6C8" stroke-width="1.5"') + oval(x, y, 11, 11, 0, 'none', ' stroke="#E6E3D6" stroke-width="1"'); });
      else if (type === 'beef') arc(type, 5, 66, 1.35, function (x, y, a, i) { return rect(x, y, 52, 29, deg(a) + 70, i % 2 ? '#8A5536' : '#6E3F27', 7); });
      else if (type === 'chunk') arc(type, 6, 62, 1.5, function (x, y) { return rect(x + j(14), y + j(14), 23, 23, R() * 90, '#5E2F1B', 5); });
      else if (type === 'lamb') arc(type, 8, 58, 2.0, function (x, y, a, i) { return rect(x + j(30), y + j(30), 36, 21, R() * 180, i % 3 ? '#8C5A3E' : '#5F3423', 6); });
      else if (type === 'mince') scat(34, 54, function (x, y) { return oval(x, y, 4 + R() * 3, 4 + R() * 2, R() * 180, '#70432B'); });
      else if (type === 'mushroom') arc(type, 5, 70, 1.4, function (x, y, a, i) { return oval(x, y, 25, 15, deg(a) + 90, i % 2 ? '#CDAE84' : '#A97B4C'); });
      else if (type === 'egg') arc(type, 9, 58, 3.2, function (x, y, a, i) { return oval(x + j(30), y + j(30), 15 + R() * 8, 11 + R() * 6, R() * 180, i % 3 ? '#F5C63F' : '#FBE48A'); });
      else if (type === 'tomato') arc(type, 6, 84, 3.4, function (x, y, a) { return oval(x, y, 19, 10.5, deg(a) + 90, '#D7381C'); });
      else if (type === 'tofu') arc(type, 6, 74, 1.3, function (x, y, a, i) { return rect(x, y, 36, 11, deg(a) + 60 + (i % 2) * 24, '#EBD79C', 3); });
      else if (type === 'greens') arc(type, 3, 76, 0.9, function (x, y, a) { return oval(x, y, 30, 15, deg(a), '#2E7A3C') + oval(cx + (x - cx) * 0.7, cy + (y - cy) * 0.7, 15, 8, deg(a), '#DDEBC4'); });
      else if (type === 'cucumber') arc(type, 12, 62, 1.4, function (x, y, a, i) { return rect(x + j(26), y + j(26), 38, 4.4, R() * 180, i % 4 ? '#B5D99A' : '#3F8F4F', 2); });
      else if (type === 'pepper') arc(type, 7, 62, 1.8, function (x, y) { return rect(x + j(30), y + j(30), 36, 8, R() * 180, '#4E9A3F', 4); });
      else if (type === 'onion') arc(type, 7, 58, 2.2, function (x, y) { var r = R() * 360; return '<path d="M-14 0A14 14 0 0 1 14 0" fill="none" stroke="#F1E4EC" stroke-width="4" stroke-linecap="round" transform="translate(' + f1(x + j(30)) + ' ' + f1(y + j(30)) + ') rotate(' + f1(r) + ')"/>'; });
      else if (type === 'peanut') scat(16, 90, function (x, y) { return oval(x, y, 6, 4.4, R() * 180, '#DDB87C'); });
      else if (type === 'chili') {
        scat(soup ? 11 : 7, soup ? 134 : 84, function (x, y) { var r = 8 + R() * 15; return oval(x, y, r, r * (0.7 + R() * 0.4), R() * 180, '#D9340E', ' opacity=".88"'); });
        scat(44, soup ? 136 : 92, function (x, y) { return rect(x, y, 4, 3, R() * 180, '#8E1D08', 1); });
      } else if (type === 'herb') {
        scat(30, 66, function (x, y, a, i) { return oval(x, y, 8.5, 4.6, R() * 180, i % 2 ? '#3F8F4F' : '#2C6B3A'); });
        scat(13, 84, function (x, y) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="3.6" fill="none" stroke="#8DC063" stroke-width="2.4"/>'; });
      }
    });
    return out;
  }
  /* the rim: porcelain, a brushed line, and the three-strand band that is also painted on the 3D bowl */
  function rim(cx, cy, r) {
    var band = '', k, i;
    for (k = 0; k < 3; k++) {
      var pts = [];
      for (i = 0; i <= 168; i++) { var th = (i / 168) * TAU, rr = r - 15 + (k - 1) * 2.4 + Math.sin(th * 14 + k * 0.7) * 3.4; pts.push(f1(cx + Math.cos(th) * rr) + ' ' + f1(cy + Math.sin(th) * rr)); }
      band += '<path d="M' + pts.join('L') + 'Z" fill="none" stroke="#1F3BB8" stroke-width="' + f1(1.9 - k * 0.3) + '" opacity="' + f1(0.95 - k * 0.12) + '"/>';
    }
    return el('circle', { cx: cx, cy: cy, r: r, fill: '#FDFCF8' }) + el('circle', { cx: cx, cy: cy, r: r - 2.5, fill: 'none', stroke: '#1F3BB8', 'stroke-width': 2.4 }) + band +
      el('circle', { cx: cx, cy: cy, r: r - 27, fill: '#F1EEE3' }) + el('circle', { cx: cx, cy: cy, r: r - 30, fill: 'none', stroke: '#1F3BB8', 'stroke-width': 1.6, opacity: 0.8 });
  }
  /* a bowl from above. o.stage: 'empty' | 'noodles' | undefined (the finished bowl) */
  function bowlTop(bowl, pull, o) {
    o = o || {};
    var seed = hash(bowl.id) + (pull || bowl.pull) * 97, cx = 200, cy = 200, soup = !!bowl.broth, body = '';
    if (o.shadow !== false) body += '<ellipse cx="206" cy="214" rx="186" ry="182" fill="#060B26" opacity=".2"/>';
    body += rim(cx, cy, 190);
    if (soup && o.stage !== 'empty' && o.stage !== 'noodles') body += el('circle', { cx: cx, cy: cy, r: 152, fill: bowl.broth, opacity: 0.93 }) + el('circle', { cx: cx, cy: cy, r: 152, fill: 'none', stroke: '#fff', 'stroke-width': 3, opacity: 0.22 });
    if (o.stage !== 'empty') body += swirl(pull || bowl.pull, soup ? 120 : 128, seed, cx, cy);
    if (!o.stage) body += tops2d(bowl, seed + 5, cx, cy);
    if (o.stage === 'empty' && o.mark) {
      var ms = 64 / markL.h;
      body += '<g transform="translate(' + f1(cx - markL.w * ms / 2 - 3) + ' ' + f1(cy - 32) + ') scale(' + ms.toFixed(3) + ')" fill="none" stroke="#1F3BB8" stroke-width="' + f1(7 / ms) + '" stroke-linecap="round" stroke-linejoin="round"><path d="' + markL.d + '"/></g>';
    }
    return svg(400, 400, body, 'draw draw--bowl');
  }
  function nest(pull) { return svg(300, 300, swirl(pull, 126, 40 + pull, 150, 150), 'draw draw--nest'); }
  /* cross-sections of the five widths, to scale with each other */
  function section(pull) {
    var p = D.pullByN[pull], n = { 4: 3, 5: 5, 6: 7, 7: 9, 8: 13 }[pull], w = { 4: 34, 5: 15, 6: 9, 7: 6.4, 8: 3.6 }[pull], h = p.shape === 'flat' ? (pull === 4 ? 7 : 5) : w, gap = { 4: 8, 5: 6, 6: 5, 7: 4.4, 8: 3.6 }[pull];
    var total = n * w + (n - 1) * gap, x = (140 - total) / 2, out = '';
    for (var i = 0; i < n; i++) { out += '<rect x="' + f1(x) + '" y="' + f1(20 - h / 2) + '" width="' + w + '" height="' + h + '" rx="' + f1(Math.min(w, h) / 2) + '" fill="currentColor"/>'; x += w + gap; }
    return svg(140, 40, out, 'draw draw--section');
  }

  /* 正: the five-stroke tally mark used to count in Chinese kitchens. n strokes drawn out of `total`. */
  var ZHENG = [[4, 6, 36, 6], [20, 6, 20, 34], [20, 20, 34, 20], [9, 18, 9, 34], [2, 34, 38, 34]];
  function tally(n, total) {
    var out = '', all = total || n, groups = Math.ceil(all / 5);
    for (var g = 0; g < groups; g++) for (var i = 0; i < 5; i++) {
      var idx = g * 5 + i;
      if (idx >= all) break;
      var s = ZHENG[i];
      out += '<line x1="' + (s[0] + g * 48) + '" y1="' + s[1] + '" x2="' + (s[2] + g * 48) + '" y2="' + s[3] + '" opacity="' + (idx < n ? 1 : 0.22) + '"/>';
    }
    return '<svg class="tally" viewBox="0 0 ' + (groups * 48 - 8) + ' 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round">' + out + '</svg>';
  }

  /* each wisp is its own <svg>, so the browser can hand its motion to the GPU. Animating <path>s inside one
     svg restyled and laid out the page on every frame, on screen or not. `soft` bakes the blur into the strokes. */
  function steam(n, soft) {
    var out = '';
    for (var i = 0; i < (n || 3); i++) {
      var d = 'd="M' + (30 + i * 34) + ' 118c-16-18 14-30 0-52s14-30 2-52"';
      out += '<svg class="steam__w" style="animation-delay:' + f1(-i * 1.3) + 's" viewBox="0 0 130 124" fill="none" stroke="currentColor" stroke-linecap="round">' +
        (soft ? '<path stroke-width="10" opacity=".28" ' + d + '/><path stroke-width="7" opacity=".4" ' + d + '/><path stroke-width="4" opacity=".6" ' + d + '/>' : '<path stroke-width="5" ' + d + '/>') + '</svg>';
    }
    return '<span class="steam" aria-hidden="true">' + out + '</span>';
  }

  /* ───────────── stand-ins for photographs ───────────── */
  function handsArt(pulls) {
    var body = '', n = pulls ? 34 : 1, x0 = 96, x1 = 504, y = 118, i;
    for (i = n - 1; i >= 0; i--) {
      var s = n === 1 ? 0 : i / (n - 1), m = (pulls ? 26 + s * 250 : 60) * 1.333, y0 = y + (s - 0.5) * 22, th = pulls ? 2.6 : 22;
      var d = 'M' + x0 + ' ' + f1(y0) + 'C' + (x0 + 110) + ' ' + f1(y0 + m) + ' ' + (x1 - 110) + ' ' + f1(y0 + m) + ' ' + x1 + ' ' + f1(y0);
      body += '<path d="' + d + '" stroke="#0A1030" stroke-opacity=".4" stroke-width="' + f1(th + 2.6) + '"/><path d="' + d + '" stroke="#F0D48A" stroke-width="' + th + '"/>';
    }
    [x0, x1].forEach(function (x) { body += '<rect x="' + (x - 17) + '" y="' + (y - 52) + '" width="34" height="104" rx="17" fill="#F6F2E9" stroke="#0B1236" stroke-width="5"/>'; });
    return svg(600, 420, '<g fill="none" stroke-linecap="round">' + body + '</g>');
  }
  function liftArt(bowl) {
    var R = rng(hash(bowl.id) + 3), strands = '', i;
    for (i = 0; i < 11; i++) {
      var x0 = 150 + R() * 100, x1 = 196 + R() * 26, w = (R() - 0.5) * 50;
      var d = 'M' + f1(x0) + ' 352C' + f1(x0 + w) + ' 290 ' + f1(x1 - w * 0.5) + ' 210 ' + f1(x1) + ' 132';
      strands += '<path d="' + d + '" stroke="#B48428" stroke-width="7.4"/><path d="' + d + '" stroke="#EDC25A" stroke-width="5"/>';
    }
    var wave = [], k;
    for (k = 0; k <= 60; k++) wave.push(f1(52 + k * 4.95) + ' ' + f1(384 + Math.sin(k * 0.9) * 4));
    return svg(400, 500,
      '<ellipse cx="200" cy="474" rx="150" ry="14" fill="#060B26" opacity=".22"/>' +
      '<path d="M44 350C56 420 110 466 156 470h88c46-4 100-50 112-120z" fill="#FDFCF8"/>' +
      '<path d="M' + wave.join('L') + '" fill="none" stroke="#1F3BB8" stroke-width="3"/><path d="M50 372h300M58 398h284" stroke="#1F3BB8" stroke-width="2" opacity=".8"/>' +
      '<ellipse cx="200" cy="350" rx="156" ry="26" fill="#FDFCF8" stroke="#1F3BB8" stroke-width="3"/>' +
      '<ellipse cx="200" cy="352" rx="136" ry="19" fill="' + (bowl.broth || '#E9D9A6') + '"/>' +
      '<g fill="none" stroke-linecap="round">' + strands + '</g>' +
      '<path d="M96 168L352 64M104 186L356 84" stroke="#2B1A12" stroke-width="8" stroke-linecap="round"/>' +
      '<g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="6" stroke-linecap="round"><path d="M110 300c-14-18 12-28 0-48s12-28 2-46"/><path d="M300 296c-14-18 12-28 0-48s12-28 2-46"/></g>');
  }
  function potArt() {
    var R = rng(77), b = '', i;
    for (i = 0; i < 34; i++) { var a = R() * TAU, r = Math.sqrt(R()) * 150; b += '<circle cx="' + f1(200 + Math.cos(a) * r) + '" cy="' + f1(200 + Math.sin(a) * r) + '" r="' + f1(4 + R() * 12) + '" fill="none" stroke="#fff" stroke-width="2.5" opacity="' + f1(0.35 + R() * 0.5) + '"/>'; }
    return svg(400, 400, '<circle cx="200" cy="200" r="190" fill="#AEB6C8"/><circle cx="200" cy="200" r="176" fill="#8791A8"/><circle cx="200" cy="200" r="166" fill="#DCE5EF"/>' + swirl(7, 136, 12, 200, 200) + b);
  }
  function benchArt(kind) {
    var R = rng(kind === 'rope' ? 5 : 9), body = '<rect width="600" height="420" fill="#B9C0D0"/><rect width="600" height="420" fill="url(#lh-brush-' + kind + ')" opacity=".5"/>', i;
    for (i = 0; i < 120; i++) body += '<circle cx="' + f1(R() * 600) + '" cy="' + f1(R() * 420) + '" r="' + f1(1 + R() * 3.4) + '" fill="#fff" opacity="' + f1(0.25 + R() * 0.5) + '"/>';
    var n = kind === 'rope' ? 8 : 5;
    for (i = 0; i < n; i++) {
      var x = 70 + i * (460 / (n - 1)), rot = (R() - 0.5) * 7;
      body += '<g transform="rotate(' + f1(rot) + ' ' + f1(x) + ' 210)"><rect x="' + f1(x - 19) + '" y="64" width="38" height="292" rx="19" fill="#0A1030" opacity=".2" transform="translate(5 7)"/><rect x="' + f1(x - 19) + '" y="64" width="38" height="292" rx="19" fill="#EBCB78"/><rect x="' + f1(x - 9) + '" y="78" width="7" height="264" rx="3.5" fill="#fff" opacity=".4"/></g>';
    }
    return svg(600, 420, '<defs><pattern id="lh-brush-' + kind + '" width="6" height="420" patternUnits="userSpaceOnUse"><rect width="2" height="420" fill="#fff" opacity=".18"/></pattern></defs>' + body, 'draw draw--cover');
  }
  function restArt() {
    var R = rng(41), dust = '', i;
    for (i = 0; i < 60; i++) dust += '<circle cx="' + f1(R() * 400) + '" cy="' + f1(R() * 400) + '" r="' + f1(1 + R() * 2.6) + '" fill="#fff" opacity="' + f1(0.3 + R() * 0.5) + '"/>';
    return svg(400, 400, '<rect width="400" height="400" fill="#B9C0D0"/>' + dust + '<ellipse cx="206" cy="262" rx="132" ry="34" fill="#0A1030" opacity=".18"/><path d="M78 250c0-84 56-124 124-124s124 40 124 124c0 18-56 30-124 30S78 268 78 250z" fill="#EBCB78"/><path d="M118 170c22-26 60-34 96-26" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".45"/><path d="M190 132c40-10 96 6 128 52 14 22 16 48 12 70-46-30-96-38-150-22-6-34-2-72 10-100z" fill="#FBF8F0"/><path d="M214 150c34 2 68 22 86 54M206 180c34 0 70 16 92 44" fill="none" stroke="#D8D2C2" stroke-width="4" stroke-linecap="round"/>');
  }
  function mixArt() {
    var R = rng(31), dust = '', i;
    for (i = 0; i < 70; i++) { var a = R() * TAU, r = 150 + R() * 46; dust += '<circle cx="' + f1(200 + Math.cos(a) * r) + '" cy="' + f1(200 + Math.sin(a) * r) + '" r="' + f1(1 + R() * 3) + '" fill="#fff" opacity=".7"/>'; }
    return svg(400, 400, '<circle cx="200" cy="200" r="184" fill="#AEB6C8"/><circle cx="200" cy="200" r="170" fill="#8D97AD"/><circle cx="200" cy="200" r="150" fill="#FBF8F0"/><path d="M200 132c44 0 70 30 66 70s-34 64-70 62-64-30-60-70 24-62 64-62z" fill="#F0E9D8"/><circle cx="200" cy="200" r="46" fill="#CFE0F2"/><circle cx="188" cy="190" r="12" fill="#fff" opacity=".6"/>' + dust);
  }
  function shopArt(kind) {
    var noren = '', stools = '', i;
    for (i = 0; i < 12; i++) { var x = 330 + i * 15.5, l = 150 + ((i * 37) % 50); noren += '<path d="M' + x + ' 150c5 ' + f1(l * 0.35) + ' -5 ' + f1(l * 0.7) + ' 0 ' + l + '"/>'; }
    if (kind === 'counter') for (i = 0; i < 5; i++) stools += '<rect x="' + (70 + i * 44) + '" y="318" width="26" height="8" rx="4" fill="#101737"/><rect x="' + (81 + i * 44) + '" y="326" width="4" height="44" fill="#101737"/>';
    return svg(600, 420,
      '<rect width="600" height="420" fill="#F6F2E9"/><rect y="370" width="600" height="50" fill="#D8D2C2"/>' +
      '<rect x="40" y="70" width="520" height="56" fill="#2140C4"/><circle cx="300" cy="98" r="19" fill="#EE4318"/>' +
      '<rect x="60" y="150" width="230" height="' + (kind === 'counter' ? 150 : 170) + '" fill="#131F5E"/><path d="M92 228C150 270 200 270 258 228" fill="none" stroke="#F0D48A" stroke-width="7" stroke-linecap="round"/><rect x="84" y="196" width="16" height="62" rx="8" fill="#F6F2E9"/><rect x="250" y="196" width="16" height="62" rx="8" fill="#F6F2E9"/>' +
      (kind === 'counter' ? '<rect x="56" y="300" width="238" height="12" fill="#101737"/>' + stools : '') +
      '<rect x="322" y="150" width="186" height="220" fill="#0B1236"/><g fill="none" stroke="#F0D48A" stroke-width="7" stroke-linecap="round">' + noren + '</g><rect x="318" y="142" width="194" height="10" rx="5" fill="#101737"/>', 'draw draw--cover');
  }
  function fiveArt() {
    var out = '', R = rng(8);
    D.five.forEach(function (f, i) {
      var cx = 70 + i * 115, k, inner = '';
      if (f.id === 'yellow') inner = '<g transform="translate(' + (cx - 60) + ' 90) scale(.4)">' + swirl(7, 126, 21, 150, 150) + '</g>';
      else if (f.id === 'green') for (k = 0; k < 16; k++) inner += '<ellipse rx="7" ry="3.6" fill="' + (k % 2 ? '#3F8F4F' : '#2C6B3A') + '" transform="translate(' + f1(cx + (R() - 0.5) * 56) + ' ' + f1(150 + (R() - 0.5) * 56) + ') rotate(' + f1(R() * 180) + ')"/>';
      else if (f.id === 'white') for (k = 0; k < 3; k++) inner += '<circle cx="' + f1(cx - 14 + k * 14) + '" cy="' + f1(146 + (k % 2) * 10) + '" r="15" fill="#FBFAF4" stroke="#D9D6C8" stroke-width="1.5"/>';
      else inner = '<circle cx="' + cx + '" cy="150" r="38" fill="' + (f.id === 'red' ? '#D9340E' : '#D9A441') + '"/>';
      out += '<circle cx="' + (cx + 3) + '" cy="156" r="50" fill="#060B26" opacity=".18"/><circle cx="' + cx + '" cy="150" r="50" fill="#FDFCF8"/><circle cx="' + cx + '" cy="150" r="47" fill="none" stroke="#1F3BB8" stroke-width="2"/>' + inner;
    });
    return svg(600, 300, out);
  }
  function jarArt() {
    var R = rng(3), fl = '', i;
    for (i = 0; i < 60; i++) fl += '<rect x="' + f1(86 + R() * 124) + '" y="' + f1(230 + R() * 120) + '" width="5" height="3.4" fill="#7E1906"/>';
    return svg(300, 400, '<ellipse cx="150" cy="372" rx="92" ry="10" fill="#060B26" opacity=".22"/><rect x="72" y="96" width="156" height="272" rx="26" fill="#F3B79F" opacity=".5"/><rect x="78" y="132" width="144" height="230" rx="20" fill="#D9340E"/><rect x="78" y="250" width="144" height="112" rx="20" fill="#B02408"/>' + fl +
      '<rect x="92" y="170" width="116" height="74" rx="6" fill="#F6F2E9"/><circle cx="150" cy="207" r="24" fill="#2140C4"/><rect x="84" y="62" width="132" height="46" rx="10" fill="#101737"/><rect x="92" y="112" width="12" height="230" rx="6" fill="#fff" opacity=".35"/>');
  }
  function teaArt() {
    var R = rng(14), b = '', i, cols = ['#C4321A', '#6E3B1E', '#F0D48A', '#C4321A'];
    for (i = 0; i < 14; i++) { var a = R() * TAU, r = Math.sqrt(R()) * 96; b += '<ellipse cx="' + f1(200 + Math.cos(a) * r) + '" cy="' + f1(200 + Math.sin(a) * r) + '" rx="' + f1(6 + R() * 9) + '" ry="' + f1(5 + R() * 5) + '" fill="' + cols[i % 4] + '"/>'; }
    return svg(400, 400, '<circle cx="207" cy="212" r="140" fill="#060B26" opacity=".2"/><circle cx="200" cy="200" r="140" fill="#FDFCF8"/><circle cx="200" cy="200" r="136" fill="none" stroke="#1F3BB8" stroke-width="2.5"/><circle cx="200" cy="200" r="118" fill="#C97F2B" opacity=".92"/>' + b + '<path d="M118 168a90 90 0 0 1 60-52" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>');
  }
  function sidesArt() {
    var R = rng(19), out = '', i;
    var plate = function (cx, cy, r) { return '<circle cx="' + (cx + 4) + '" cy="' + (cy + 7) + '" r="' + r + '" fill="#060B26" opacity=".18"/><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#FDFCF8"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 4) + '" fill="none" stroke="#1F3BB8" stroke-width="2"/>'; };
    out += plate(150, 150, 110);
    for (i = 0; i < 22; i++) out += '<rect x="-24" y="-5" width="48" height="10" rx="5" fill="' + (i % 3 ? '#B5D99A' : '#3F8F4F') + '" transform="translate(' + f1(150 + (R() - 0.5) * 110) + ' ' + f1(150 + (R() - 0.5) * 110) + ') rotate(' + f1(R() * 180) + ')"/>';
    out += plate(410, 130, 96);
    for (i = 0; i < 40; i++) out += '<rect x="-30" y="-1.6" width="60" height="3.2" rx="1.6" fill="#EFD98C" transform="translate(' + f1(410 + (R() - 0.5) * 90) + ' ' + f1(130 + (R() - 0.5) * 90) + ') rotate(' + f1(R() * 180) + ')"/>';
    out += plate(330, 320, 84);
    for (i = 0; i < 6; i++) out += '<rect x="-30" y="-15" width="60" height="30" rx="8" fill="' + (i % 2 ? '#8A5536' : '#6E3F27') + '" transform="translate(' + f1(296 + i * 14) + ' ' + f1(316 + (i % 2) * 6) + ') rotate(' + f1(-20 + i * 6) + ')"/>';
    return svg(600, 420, out);
  }
  /* an invented neighbourhood: blocks, a river, a footbridge. Pins are placed over it in HTML. */
  function mapArt() {
    return svg(600, 420,
      '<rect width="600" height="420" fill="#E9E3D4"/>' +
      '<g fill="#F6F2E9"><rect x="24" y="26" width="150" height="96" rx="6"/><rect x="24" y="140" width="96" height="120" rx="6"/><rect x="138" y="140" width="110" height="120" rx="6"/><rect x="24" y="278" width="224" height="118" rx="6"/><rect x="192" y="26" width="120" height="96" rx="6"/><rect x="430" y="196" width="146" height="90" rx="6"/><rect x="266" y="300" width="146" height="96" rx="6"/><rect x="430" y="304" width="146" height="92" rx="6"/><rect x="420" y="26" width="156" height="110" rx="6"/></g>' +
      '<rect x="278" y="312" width="122" height="72" rx="36" fill="#CFE0BF"/>' +
      '<path d="M330 -10C350 70 300 120 360 190S470 250 620 232" fill="none" stroke="#B9C8F2" stroke-width="54" stroke-linecap="round"/><path d="M330 -10C350 70 300 120 360 190S470 250 620 232" fill="none" stroke="#8FA6EA" stroke-width="2" stroke-dasharray="3 9"/>' +
      '<path d="M392 146L456 210" stroke="#F6F2E9" stroke-width="16" stroke-linecap="round"/><path d="M392 146L456 210" stroke="#101737" stroke-width="2" stroke-dasharray="2 6"/>', 'draw draw--cover');
  }

  /* which drawing stands in for which shot */
  function poster(s) {
    var b = s.bowl && D.byId[s.bowl], inner;
    switch (s.art) {
      case 'bowl': inner = bowlTop(b, s.pull, { stage: s.fill, mark: s.fill === 'empty' }); break;
      case 'rest': inner = restArt(); break;
      case 'lift': inner = liftArt(b); break;
      case 'nest': inner = nest(s.pull); break;
      case 'hands': inner = handsArt(s.pulls); break;
      case 'pot': inner = potArt(); break;
      case 'bench': inner = benchArt('bench'); break;
      case 'rope': inner = benchArt('rope'); break;
      case 'mix': inner = mixArt(); break;
      case 'shop': inner = shopArt('shop'); break;
      case 'counter': inner = shopArt('counter'); break;
      case 'five': inner = fiveArt(); break;
      case 'jar': inner = jarArt(); break;
      case 'tea': inner = teaArt(); break;
      case 'sides': inner = sidesArt(); break;
      default: inner = '';
    }
    return '<div class="art art--' + s.art + '">' + inner + '</div>';
  }

  root.LH_ART = {
    C: C, clamp: clamp, lerp: lerp, smooth: smooth, rng: rng, hash: hash, f1: f1,
    word: word, wordmark: wordmark, mark: mark, spline: spline, resample: resample, pathOf: pathOf, curveD: curveD,
    bowlTop: bowlTop, nest: nest, section: section, tally: tally, steam: steam, map: mapArt, poster: poster, swirl: swirl,
  };
})(typeof window !== 'undefined' ? window : globalThis);
