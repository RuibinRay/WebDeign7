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

  /* ───────── the strands, on the GPU ─────────
     Stroking 256 long curves as one 2D path took up to 180 ms a frame on an integrated graphics chip.
     Here every strand is one instance of a thin strip, and the vertex shader works out the same curves the
     2D code describes (sOf, skeinPoint, the curtain), so a frame costs well under a millisecond of script
     and the picture is the same. The word, the rope and the hands stay in the 2D canvas above it.
     Without WebGL 2, or if the context is lost, create() falls back to the 2D drawing. */
  function Strands(front, noise) {
    var cv = document.createElement('canvas');
    cv.className = front.className;
    cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    var SEG = 30;
    var VS = '#version 300 es\nprecision highp float;\n' +
      'layout(location=0) in vec2 a;layout(location=1) in vec3 nz;' +
      'uniform vec2 res;uniform vec4 A;uniform vec4 B;uniform vec4 C;uniform vec3 cur;uniform float hair;uniform float dpr;' +
      /* A: n, split, hy, spread   B: x0, x1, off, sag   C: hw, half width, strands in the curtain, -   cur: curtain on, ec, open */
      'out float d;flat out float hf;const float PI2=6.283;' +
      'float eio(float t){t=clamp(t,0.,1.);return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}' +
      'float ss(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}' +
      'float sOf(float j){if(A.x<1.5)return .5;return mix((floor(j/2.)+.5)/(A.x/2.),(j+.5)/A.x,A.y);}' +
      'vec2 P(float u,float s,float j){float y0=A.z+(s-.5)*2.*A.w,m=(B.w+s*2.*C.x)*1.333,v=1.-u;' +
      'vec2 p=vec2(v*v*v*B.x+3.*v*v*u*(B.x+B.z)+3.*v*u*u*(B.y-B.z)+u*u*u*B.y,y0+3.*v*u*m);' +
      'if(cur.x>.5){float t=j/(C.z-1.),e=eio(cur.y*1.5-.5*t),xj=res.x*(j+.5)/C.z,len=res.y*(.8+.2*nz.x);' +
      'float g=xj<res.x/2.?res.x*(.015+.05*nz.z):res.x*(.985-.05*nz.z);' +
      'vec2 c=vec2(xj+sin(u*5.+nz.y*PI2)*7.*u+(g-xj)*cur.z*ss(u*1.5),-12.+u*len);p=mix(p,c,e);}return p;}' +
      'void main(){float j=float(gl_InstanceID),s;if(hair>.5){j=2.+4.*j;s=(sOf(j)+sOf(j-1.))/2.;}else s=sOf(j);' +
      'float u=a.x,h=.004;vec2 p=P(u,s,j),q=P(min(u+h,1.),s,j)-P(max(u-h,0.),s,j);' +
      'vec2 nrm=normalize(vec2(-q.y,q.x)+vec2(1e-6));float ext=C.y+1./dpr;p+=nrm*a.y*ext;d=a.y*ext;hf=C.y;' +
      'gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}';
    var FS = '#version 300 es\nprecision highp float;in float d;flat in float hf;uniform vec4 col;uniform float dpr;out vec4 o;' +
      'void main(){o=col*clamp((hf-abs(d))*dpr+.5,0.,1.);}';
    var sh = function (type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(prog, x); };
    var prog = gl.createProgram();
    sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var strip = new Float32Array((SEG + 1) * 4), i;
    for (i = 0; i <= SEG; i++) { strip[i * 4] = strip[i * 4 + 2] = i / SEG; strip[i * 4 + 1] = -1; strip[i * 4 + 3] = 1; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var nz = new Float32Array(noise.length * 3);
    noise.forEach(function (n, k) { nz[k * 3] = n[0]; nz[k * 3 + 1] = n[1]; nz[k * 3 + 2] = n[2]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, nz, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    var U = {};
    ['res', 'A', 'B', 'C', 'cur', 'hair', 'col', 'dpr'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.enable(gl.BLEND);
    var W = 0, H = 0, dpr = 1, lost = false, shown = false;
    cv.addEventListener('webglcontextlost', function () { lost = true; cv.style.display = 'none'; });
    front.parentNode.insertBefore(cv, front);
    /* one pass over the strands. `union`: overlapping edges must not add up, so they blend with MAX. */
    function pass(S, count, half, rgb, alpha, union, hair) {
      gl.blendEquation(union ? gl.MAX : gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(U.C, S.hw, half, MAXN, 0);
      gl.uniform1f(U.hair, hair ? 1 : 0);
      gl.uniform4f(U.col, rgb[0] * alpha, rgb[1] * alpha, rgb[2] * alpha, alpha);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, count);
    }
    return {
      ok: function () { return !lost; },
      size: function (w, h, r) { W = w; H = h; dpr = r; cv.width = Math.round(w * r); cv.height = Math.round(h * r); },
      clear: function () { if (!shown || lost) return; shown = false; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
      draw: function (S, hy, cur, col) {
        shown = true;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr);
        gl.uniform4f(U.A, S.n, S.split, hy, S.spread);
        gl.uniform4f(U.B, S.x0, S.x1, S.off, S.sag);
        gl.uniform3f(U.cur, cur ? 1 : 0, cur ? cur[0] : 0, cur ? cur[1] : 0);
        if (cur) {
          pass(S, MAXN, (S.th + 1.4) / 2, col.edge, col.edge[3] * 0.5, true);
          pass(S, MAXN, Math.max(1.2, S.th) / 2, col.body, 1);
          return;
        }
        var fine = fineOf(S);
        if (fine < 1) pass(S, S.n, (S.th + Math.min(4, S.th * 0.45 + 1.2)) / 2, col.edge, col.edge[3] * (1 - fine), true);
        pass(S, S.n, (Math.max(1.1, S.th) + fine * 0.8) / 2, col.body, 1);
        if (fine > 0) pass(S, Math.floor((S.n - 2 + 3) / 4), 0.45, col.edge, col.edge[3] * 0.55 * fine, false, true);
      },
    };
  }
  /* past 128 strands the gaps are thinner than a pixel */
  function fineOf(S) { return S.th < 2 ? 1 : S.th < 2.6 ? (2.6 - S.th) / 0.6 : 0; }
  function rgba(c) {
    if (c[0] === '#') return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16) / 255; }).concat(1);
    var m = c.match(/[\d.]+/g).map(Number);
    return [m[0] / 255, m[1] / 255, m[2] / 255, m.length > 3 ? m[3] : 1];
  }

  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var word = ART.word, pts = ART.resample(word.raw, 900), NP = pts.length;
    var W = 0, H = 0, dpr = 1, p = 0, wrote = 1, G = null, safe = null, drawn = false, hidden = false;
    var R = ART.rng(256), noise = [];
    for (var i = 0; i < MAXN; i++) noise.push([R(), R(), R()]);
    var COL = { body: opts.body || '#F0D48A', hi: opts.hi || '#FBEFC4', edge: opts.edge || 'rgba(9, 15, 48, 0.42)', hand: opts.hand || '#F6F2E9', ring: opts.ring || '#131F5E' };
    var M = 18, GCOL = { body: rgba(COL.body), edge: rgba(COL.edge) };
    var gpu = null;
    try { gpu = opts.gpu === false ? null : Strands(canvas, noise); } catch (e) { gpu = null; }
    var onGpu = function () { return gpu && gpu.ok(); };

    function size() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(root.devicePixelRatio || 1, 2);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      if (gpu) gpu.size(W, H, dpr);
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
      if (onGpu()) { gpu.draw(S, G.hy, null, GCOL); return; }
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
      var fine = fineOf(S);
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
      if (onGpu()) { gpu.draw(S, G.hy, [ec, open], GCOL); hands(S.x0, S.x1, G.hy, 1 - clamp(ec * 3, 0, 1)); return; }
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
      var st = state(p);
      /* once the hands have let go of the curtain the 2D layer is empty: hide it, so the browser does not
         blend a second full-screen layer for nothing */
      var bare = !!onGpu() && (st.phase === 'part' || (st.phase === 'curtain' && st.t * 3 >= 1));
      if (bare !== hidden) { hidden = bare; canvas.style.visibility = bare ? 'hidden' : ''; }
      if (bare) { drawCurtain(st.phase === 'part' ? 1 : st.t, st.phase === 'part' ? st.t : 0); return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (gpu && (st.phase === 'word' || st.phase === 'rope')) gpu.clear();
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
      set: function (v) { v = clamp(v, 0, 1); if (v === p && drawn) return; p = v; drawn = true; draw(); },
      gpu: function () { return !!onGpu(); },
      write: function (v) { wrote = clamp(v, 0, 1); if (p < T.rest) draw(); },
      resize: function () { size(); draw(); },
      /* the vertical band (in stage pixels) the resting word may use */
      fit: function (top, bottom) { safe = bottom - top > 40 ? [top, bottom] : null; size(); draw(); },
      layout: function () { return G; },
    };
  }

  root.LH_PULL = { create: create, state: state, T: T, pulls: PULLS };
})(window);
