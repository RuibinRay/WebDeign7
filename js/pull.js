/*
 * LONGHAND: the pull. One canvas, driven by a number from 0 to 1 (the scroll).
 *
 *   0.00  the strand rests as the word "Longhand"
 *   0.05  it is pulled straight into one rope of dough between two hands
 *   0.20  eight pulls: hands together (the rope hangs in a loop), fold, hands apart.
 *         Every pull each strand splits in two and gets thinner: 1, 2, 4 … 256
 *   0.80  the 256 strands are thrown across the screen and hang as a curtain
 *   0.90  the curtain parts
 *
 *   var pull = LH_PULL.create(canvas);
 *   pull.set(p);            draw at progress p
 *   pull.write(v);          0..1, how much of the word has been written (the load animation)
 *   LH_PULL.state(p)        → { pulls, strands, phase, t } for the read-out
 */
(function (root) {
  var ART = root.LH_ART, clamp = ART.clamp, lerp = ART.lerp;
  var ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var easeIO = function (t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  var T = { rest: 0.05, rope: 0.17, pulls: 0.2, per: 0.07, curtain: 0.8, part: 0.9 };
  var PULLS = 8, MAXN = 256;

  function state(p) {
    if (p < T.rest) return { phase: 'word', pulls: 0, strands: 1, t: 0 };
    if (p < T.pulls) return { phase: 'rope', pulls: 0, strands: 1, t: clamp((p - T.rest) / (T.rope - T.rest), 0, 1) };
    var x = (p - T.pulls) / T.per;
    if (x < PULLS) {
      var k = Math.floor(x) + 1, t = x - (k - 1), done = t >= 0.52 ? k : k - 1;
      return { phase: 'pull', k: k, pulls: done, strands: Math.pow(2, done), t: t };
    }
    if (p < T.curtain) return { phase: 'hold', k: PULLS, pulls: PULLS, strands: MAXN, t: 1 };
    if (p < T.part) return { phase: 'curtain', k: PULLS, pulls: PULLS, strands: MAXN, t: (p - T.curtain) / (T.part - T.curtain) };
    return { phase: 'part', k: PULLS, pulls: PULLS, strands: MAXN, t: (p - T.part) / (1 - T.part) };
  }

  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var word = ART.word, pts = ART.resample(word.raw, 900), NP = pts.length;
    var W = 0, H = 0, dpr = 1, p = 0, wrote = 1, G = null, safe = null;
    var R = ART.rng(256), noise = [];
    for (var i = 0; i < MAXN; i++) noise.push([R(), R(), R()]);
    var COL = { body: opts.body || '#F0D48A', hi: opts.hi || '#FBEFC4', edge: opts.edge || 'rgba(9, 15, 48, 0.42)', hand: opts.hand || '#F6F2E9', ring: opts.ring || '#131F5E' };
    var M = 18, tmpA = new Float32Array((M + 1) * 2);

    function size() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(root.devicePixelRatio || 1, 2);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      var phone = W < 720;
      /* the word sits in the free band between the nav and the hero copy (fit() is told where that is) */
      var top = safe ? safe[0] : H * 0.1, bottom = safe ? safe[1] : H * (phone ? 0.42 : 0.5);
      var ws = Math.max(0.12, Math.min(Math.min(W * (phone ? 0.9 : 0.62), 1000) / word.w, (bottom - top) / word.h));
      var hy = H * (phone ? 0.2 : 0.2);
      G = {
        phone: phone, ws: ws,
        wx: (W - word.w * ws) / 2 + (phone ? 0 : word.w * ws * 0.03),
        wy: top + (bottom - top - word.h * ws) / 2,
        cx: W / 2, hy: hy,
        dmax: Math.min(W * (phone ? 0.8 : 0.7), 1120), dmin: Math.max(70, W * 0.085),
        T0: clamp(W * 0.017, 11, 26), Tw: clamp(word.w * ws * 0.0125, 4.5, 14),
        sagMin: H * 0.025, sagDeep: H * (phone ? 0.36 : 0.4), hwMax: H * (phone ? 0.17 : 0.22),
      };
    }

    /* half-height of the open fan after k pulls */
    function fanOf(k) {
      if (k <= 0) return 0;
      var n = Math.pow(2, k), th = G.T0 / Math.pow(Math.SQRT2, k);
      return Math.min(G.hwMax, (n * Math.max(th * 1.45, 2.1)) / 2);
    }

    function strokeStrand(th, edge) {
      if (edge) { ctx.lineWidth = th + Math.min(4, th * 0.45 + 1.2); ctx.strokeStyle = COL.edge; ctx.stroke(); }
      ctx.lineWidth = th; ctx.strokeStyle = COL.body; ctx.stroke();
    }

    function hands(x0, x1, y, alpha) {
      if (alpha <= 0.01) return;
      /* the two hands, drawn as plain grips: upright pegs the strands wrap around */
      var w = G.T0 * 1.25, h = G.T0 * 4.2;
      ctx.globalAlpha = alpha;
      [x0, x1].forEach(function (x) {
        ctx.beginPath(); ctx.roundRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, w / 2 + 4); ctx.fillStyle = COL.ring; ctx.fill();
        ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, w / 2); ctx.fillStyle = COL.hand; ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    /* 0 → 0.2: the word, written; then pulled straight */
    function drawWord(e) {
      var n = Math.max(2, Math.round(NP * (e > 0 ? 1 : wrote)));
      var k = easeIO(e), d = G.dmax, x0 = G.cx - d / 2;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var u = i / (NP - 1);
        var wx = G.wx + pts[i][0] * G.ws, wy = G.wy + pts[i][1] * G.ws;
        var lx = x0 + d * u, ly = G.hy + G.sagMin * 4 * u * (1 - u);
        /* the middle of the word lets go last, so the ends lead the pull */
        var ki = k <= 0 ? 0 : easeIO(clamp(k * 1.45 - 0.45 * (1 - Math.abs(u - 0.5) * 2), 0, 1));
        var x = lerp(wx, lx, ki), y = lerp(wy, ly, ki);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      strokeStrand(lerp(G.Tw, G.T0, k), true);
      hands(x0, x0 + d, G.hy, clamp((e - 0.55) / 0.3, 0, 1));
    }

    /* the skein at pull k, t in 0..1. Returns its geometry so the curtain can start from it. */
    function skein(k, t) {
      var a = t < 0.45 ? 1 - easeIO(t / 0.45) : t < 0.6 ? 0 : easeIO((t - 0.6) / 0.4);
      var fold = ease((t - 0.45) / 0.15), split = ease((t - 0.5) / 0.34);
      var d = lerp(G.dmin, G.dmax, a);
      var together = lerp(G.sagDeep, G.sagDeep * 0.56, fold);
      var sag = lerp(together, G.sagMin, Math.pow(a, 0.85));
      var open = lerp(fanOf(k - 1), fanOf(k), split);
      var hw = lerp(G.T0 * 0.42, open, Math.pow(a, 1.5));
      var th = lerp(G.T0 / Math.pow(Math.SQRT2, k - 1), G.T0 / Math.pow(Math.SQRT2, k), ease((t - 0.45) / 0.4));
      return { k: k, n: Math.pow(2, k), a: a, split: split, d: d, sag: sag, hw: hw, th: th, x0: G.cx - d / 2, x1: G.cx + d / 2,
        off: lerp(-0.2 * sag, 0.28 * d, a), spread: Math.min(hw * 0.22, G.T0 * 0.8) };
    }
    /* where strand j sits in the fan: 0 = top (tightest), 1 = bottom */
    function sOf(S, j) {
      if (S.n === 1) return 0.5;
      var sNew = (j + 0.5) / S.n, sOld = ((j >> 1) + 0.5) / (S.n / 2);
      return lerp(sOld, sNew, S.split);
    }
    function drawSkein(S) {
      /* one path for every strand: the dark edge goes down first, then the bodies, so strands that
         touch read as one mass of dough and strands with a gap between them read as separate */
      var n = S.n;
      ctx.beginPath();
      for (var j = n - 1; j >= 0; j--) {
        var s = sOf(S, j), y0 = G.hy + (s - 0.5) * 2 * S.spread, m = (S.sag + s * 2 * S.hw) * 1.333;
        ctx.moveTo(S.x0, y0);
        ctx.bezierCurveTo(S.x0 + S.off, y0 + m, S.x1 - S.off, y0 + m, S.x1, y0);
      }
      /* past 128 strands the gaps are thinner than a pixel: skip the per-strand edge (it turns to moiré),
         draw the mass, and rule a hairline between every fourth strand instead */
      var fine = S.th < 2 ? 1 : S.th < 2.6 ? (2.6 - S.th) / 0.6 : 0;
      if (fine < 1) { ctx.globalAlpha = 1 - fine; ctx.lineWidth = S.th + Math.min(4, S.th * 0.45 + 1.2); ctx.strokeStyle = COL.edge; ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.lineWidth = Math.max(1.1, S.th) + fine * 0.8; ctx.strokeStyle = COL.body; ctx.stroke();
      if (fine > 0) {
        ctx.beginPath();
        for (var q = 2; q < n; q += 4) {
          var s2 = (sOf(S, q) + sOf(S, q - 1)) / 2, y2 = G.hy + (s2 - 0.5) * 2 * S.spread, m2 = (S.sag + s2 * 2 * S.hw) * 1.333;
          ctx.moveTo(S.x0, y2);
          ctx.bezierCurveTo(S.x0 + S.off, y2 + m2, S.x1 - S.off, y2 + m2, S.x1, y2);
        }
        ctx.globalAlpha = 0.55 * fine; ctx.lineWidth = 0.9; ctx.strokeStyle = COL.edge; ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    function skeinPoint(S, j, u, out) {
      var s = sOf(S, j), y0 = G.hy + (s - 0.5) * 2 * S.spread, m = (S.sag + s * 2 * S.hw) * 1.333, v = 1 - u;
      out[0] = v * v * v * S.x0 + 3 * v * v * u * (S.x0 + S.off) + 3 * v * u * u * (S.x1 - S.off) + u * u * u * S.x1;
      out[1] = y0 + 3 * v * u * m;
    }

    /* 0.8 → 1: thrown across the screen as a curtain, which then parts */
    function drawCurtain(ec, ep) {
      var S = skein(PULLS, 1), pt = [0, 0], open = easeIO(ep);
      ctx.beginPath();
      for (var j = 0; j < MAXN; j++) {
        var nz = noise[j], e = easeIO(clamp(ec * 1.5 - 0.5 * (j / (MAXN - 1)), 0, 1));
        var xj = W * ((j + 0.5) / MAXN), len = H * (0.8 + 0.2 * nz[0]);
        var side = xj < W / 2 ? -1 : 1;
        var gather = side < 0 ? W * (0.015 + 0.05 * nz[2]) : W * (0.985 - 0.05 * nz[2]);
        for (var q = 0; q <= M; q++) {
          var u = q / M;
          skeinPoint(S, j, u, pt);
          var cy = -12 + u * len;
          var cx = xj + Math.sin(u * 5 + nz[1] * 6.283) * 7 * u + (gather - xj) * open * ease(u * 1.5);
          var x = lerp(pt[0], cx, e), y = lerp(pt[1], cy, e);
          if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
      }
      ctx.globalAlpha = 0.5; ctx.lineWidth = S.th + 1.4; ctx.strokeStyle = COL.edge; ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1.2, S.th); ctx.strokeStyle = COL.body; ctx.stroke();
      hands(S.x0, S.x1, G.hy, 1 - clamp(ec * 3, 0, 1));
    }

    function draw() {
      if (!G) size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      var st = state(p);
      if (st.phase === 'word') drawWord(0);
      else if (st.phase === 'rope') drawWord(st.t);
      else if (st.phase === 'pull' || st.phase === 'hold') {
        var S = skein(st.k, st.t);
        drawSkein(S);
        hands(S.x0, S.x1, G.hy, 1);
      } else if (st.phase === 'curtain') drawCurtain(st.t, 0);
      else drawCurtain(1, st.t);
    }

    size();
    return {
      set: function (v) { p = clamp(v, 0, 1); draw(); },
      write: function (v) { wrote = clamp(v, 0, 1); if (p < T.rest) draw(); },
      resize: function () { size(); draw(); },
      /* the vertical band (in stage pixels) the resting word may use */
      fit: function (top, bottom) { safe = bottom - top > 40 ? [top, bottom] : null; size(); draw(); },
      layout: function () { return G; },
    };
  }

  root.LH_PULL = { create: create, state: state, T: T, pulls: PULLS };
})(window);
