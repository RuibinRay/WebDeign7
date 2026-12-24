/*
 * LONGHAND: scroll films. Scrolling plays a film forward and back.
 *
 *   <section class="film" data-film="pull" style="--len:230">      (--len = section height in svh)
 *     <div class="film__stage">                                    (sticky, one screen tall)
 *       <figure class="slot slot--fill film__still" data-shot="pull-start">        first frame
 *       <figure class="slot slot--fill film__still film__still--end" data-shot="pull-end">  last frame
 *       <canvas class="film__canvas">
 *       <div class="chap" data-in="0" data-out=".3">…</div>          copy that shows between two moments
 *       <div class="film__hud">…</div>
 *
 * Three tiers, so the section is designed whatever exists:
 *   1. frames   assets/film/<name>/d|m/0001.webp…  (listed in ready.js by optimize.mjs) → drawn on the canvas
 *   2. stills   first and last frames exist → a slow push-in that crossfades from one to the other
 *   3. board    nothing yet → the two drawn stand-ins crossfade, and the HUD reads out the storyboard beat by beat
 */
(function (root) {
  var SHOTS = root.LONGHAND_SHOTS, READY = root.LONGHAND_READY || {}, MEDIA = root.LH_MEDIA, UI = root.LH_UI;
  var FILMS = (READY.film || {});
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n.toFixed(1); };

  function Film(sec) {
    var name = sec.dataset.film;
    var meta = SHOTS.films.filter(function (f) { return f.name === name; })[0];
    var stage = sec.querySelector('.film__stage');
    var canvas = sec.querySelector('.film__canvas');
    var ctx = canvas.getContext('2d');
    var stillA = sec.querySelector('.film__still:not(.film__still--end)');
    var stillB = sec.querySelector('.film__still--end');
    var chaps = Array.prototype.slice.call(sec.querySelectorAll('.chap'));
    var bar = sec.querySelector('.film__bar i');
    var tc = sec.querySelector('.film__tc');
    var beat = sec.querySelector('.film__beat');
    /* data-clock="40": a clock that counts real cooking seconds while the film plays */
    var clockN = sec.querySelector('[data-clock-n]'), clockFill = sec.querySelector('.clock__fill'), clockMax = parseFloat(sec.dataset.clock || '0');
    var focus = parseFloat(sec.dataset.focus || '0.5');
    var dur = meta ? meta.params.duration : 10;
    var have = FILMS[name];
    var phone = root.matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
    /* data-phone="fit": the action spans the whole wide frame (two hands far apart), so a portrait crop would
       lose it. On phones such a film is drawn full width in the upper part of the screen, above the copy. */
    var fitPhone = phone && sec.dataset.phone === 'fit';
    var fitZoom = parseFloat(sec.dataset.fitZoom || '1.08'), fitX = sec.dataset.fitX ? parseFloat(sec.dataset.fitX) : null;
    var set = have ? (phone && have.m && !fitPhone ? 'm' : 'd') : null;
    var filmBg = getComputedStyle(sec).backgroundColor;
    var count = have ? have[set] : 0;
    var tier = count ? 'frames' : (meta && MEDIA.ready(meta.start) && MEDIA.ready(meta.end) ? 'stills' : 'board');
    sec.classList.add('film--' + tier);

    /* HUD: beat ticks, and a "pending" tag while the film does not exist */
    var ticks = sec.querySelector('.film__ticks');
    if (ticks && meta) ticks.innerHTML = meta.beats.map(function (b) { return '<i style="left:' + b.at * 100 + '%"></i>'; }).join('');
    var tag = sec.querySelector('.film__tag');
    if (tag && meta) {
      var missing = [meta.start, meta.end].filter(function (id) { return !MEDIA.ready(id); });
      tag.innerHTML = tier === 'frames' ? dur + ' s · ' + count + ' frames · scroll to play'
        : 'Film pending · ' + meta.id + ' · ' + dur + ' s' + (missing.length ? '<span class="film__tag-x"> · frames ' + missing.join(' + ') + ' pending</span>' : '');
    }

    var p = 0, q = 0;
    /* frames. The files are fetched coarse first, so scrubbing works early, and kept compressed. A frame is
       decoded into a bitmap off the main thread, before it is needed: every eighth one, plus a window around
       the playhead. Drawing a plain <img> made the browser decode it in the middle of the scroll frame.
       Bitmaps are big (about 6 MB each), so the film lets them go when it is two screens away. */
    var files = [], bmps = [], busy = {}, decoding = 0, started = false, near = false;
    var AHEAD = 9, KEEP = 8, direct = root.location.protocol === 'file:' || !root.createImageBitmap || !root.fetch;
    function url(i) { return 'assets/film/' + name + '/' + set + '/' + String(i + 1).padStart(4, '0') + '.webp'; }
    function load() {
      if (started || !count) return;
      started = true;
      var order = [], seen = {};
      [16, 8, 4, 2, 1].forEach(function (step) {
        for (var i = 0; i < count; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
      });
      if (!seen[count - 1]) order.push(count - 1);
      var next = 0, active = 0;
      function got(i, file) { active--; if (file) { files[i] = file; decode(); } pump(); }
      function pump() {
        while (active < 6 && next < order.length) (function (i) {
          active++;
          if (direct) {
            var im = new Image();
            im.onload = function () { got(i, im); };
            im.onerror = function () { got(i); };
            im.src = url(i);
          } else fetch(url(i)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { got(i, b); }, function () { got(i); });
        })(order[next++]);
      }
      pump();
    }
    function wanted(i, at) { return i % KEEP === 0 || i === count - 1 || Math.abs(i - at) <= AHEAD; }
    function decode() {
      if (!near) return;
      var at = Math.round(p * (count - 1));
      while (decoding < 3) {
        var best = -1, score = 1e9;
        for (var i = 0; i < count; i++) {
          if (!files[i] || bmps[i] || busy[i] || !wanted(i, at)) continue;
          var d = Math.abs(i - at);
          if (d < score) { score = d; best = i; }
        }
        if (best < 0) return;
        if (direct) { bmps[best] = files[best]; draw(true); continue; }
        (function (i) {
          busy[i] = 1; decoding++;
          createImageBitmap(files[i]).then(function (b) {
            busy[i] = 0; decoding--;
            if (!near) { b.close(); return; }
            bmps[i] = b;
            draw(false); decode();
          }, function () { decoding--; files[i] = null; decode(); });
        })(best);
      }
    }
    function trim(all) {
      if (direct) return;
      var at = Math.round(p * (count - 1));
      for (var i = 0; i < count; i++) if (bmps[i] && i !== shown && (all || !wanted(i, at))) { spare.push(bmps[i]); bmps[i] = null; }
      if (spare.length && !freeing) { freeing = true; (root.requestIdleCallback || setTimeout)(free); }
    }
    /* handing a bitmap back takes a few milliseconds: one at a time, when the browser is idle */
    var spare = [], freeing = false;
    function free() {
      var b = spare.pop();
      if (b) b.close();
      if (spare.length) (root.requestIdleCallback || setTimeout)(free, { timeout: 400 }); else freeing = false;
    }
    function nearest(i) {
      for (var d = 0; d < count; d++) {
        if (bmps[i - d]) return i - d;
        if (bmps[i + d]) return i + d;
      }
      return -1;
    }

    var W = 0, H = 0, shown = -1;
    function size() {
      var r = stage.getBoundingClientRect(), dpr = Math.min(root.devicePixelRatio || 1, 2);
      /* no canvas pixels beyond what the film has: the frames are 1600 px wide (d) or 720 px (m) */
      var fw = set === 'm' ? 720 : 1600, fh = set === 'm' ? 1280 : 904;
      dpr = Math.min(dpr, Math.max(1, fitPhone ? fw / (r.width * fitZoom) : 1 / Math.max(r.width / fw, r.height / fh)));
      W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; shown = -1; }
    }
    function draw(force) {
      if (tier !== 'frames') return;
      var i = nearest(Math.round(q * (count - 1)));
      if (i < 0 || (i === shown && !force)) return;
      var im = bmps[i], iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
      if (fitPhone) {
        /* data-fit-zoom / data-fit-x: how wide to draw the frame and which point of it (0–1 across) to centre */
        var fw = W * fitZoom, fh = ih * (fw / iw), fy = Math.round(H * 0.42 - fh / 2);
        ctx.fillStyle = filmBg;
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(im, fitX == null ? (W - fw) * 0.55 : W / 2 - fw * fitX, fy, fw, fh);
        /* soften the frame's top and bottom edges into the section colour */
        var fade = function (y0, y1) { var g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, filmBg.replace('rgb(', 'rgba(').replace(')', ', 0)')); g.addColorStop(1, filmBg); ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
        fade(fy + fh * 0.78, fy + fh + 1);
        fade(fy + fh * 0.3, fy - 1);
      } else {
        var s = Math.max(W / iw, H / ih);
        var w = iw * s, h = ih * s;
        ctx.drawImage(im, (W - w) * focus, (H - h) / 2, w, h);
      }
      shown = i;
      if (!sec.classList.contains('has-frame')) sec.classList.add('has-frame');
    }

    /* progress */
    var raf = 0, last = 0, painted = false;
    function measure(y) {
      if (typeof y !== 'number') y = root.scrollY;
      var b = UI.box(sec), vh = UI.vh(), span = b.height - vh, top = b.top - y;
      p = span > 0 ? clamp(-top / span, 0, 1) : 0;
      var close = top < vh * 2 && b.bottom - y > -vh;
      if (close !== near) { near = close; if (near) { load(); shown = -1; } else trim(true); }
      if (near && count) { trim(false); decode(); }
      if (p === q && painted && (shown >= 0 || !near || !count)) return; /* parked off screen: nothing to paint */
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    }
    function step(now) {
      raf = 0;
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      q += (p - q) * (UI.reduce() || UI.testing ? 1 : 1 - Math.exp(-dt * 14));
      if (Math.abs(p - q) < 0.0004) q = p;
      paint();
      if (q !== p) raf = requestAnimationFrame(step);
    }
    function paint() {
      painted = true;
      draw(false);
      if (tier !== 'frames') {
        var x = smooth((q - 0.28) / 0.5);
        if (stillB) stillB.style.opacity = x.toFixed(3);
        if (tier === 'board') stillA.style.opacity = (1 - x).toFixed(3);
        var zoom = UI.reduce() ? 1 : 1 + q * 0.08;
        stillA.style.transform = 'scale(' + zoom.toFixed(4) + ')';
        if (stillB) stillB.style.transform = 'scale(' + (zoom + 0.02).toFixed(4) + ')';
      }
      chaps.forEach(function (c) {
        var a = parseFloat(c.dataset.in), b = parseFloat(c.dataset.out);
        var o = (a <= 0 ? 1 : clamp((q - a) / 0.05, 0, 1)) * (b >= 1 ? 1 : clamp((b - q) / 0.05, 0, 1));
        c.style.opacity = o.toFixed(3);
        c.style.transform = UI.reduce() ? '' : 'translate3d(0,' + ((1 - o) * (q < a ? 24 : -24)).toFixed(1) + 'px,0)';
        var live = o > 0.5;
        if (c.classList.contains('is-live') !== live) { c.classList.toggle('is-live', live); c.inert = !live; }
      });
      if (bar) bar.style.transform = 'scaleX(' + q.toFixed(4) + ')';
      if (clockN) {
        var secs = String(Math.min(clockMax, Math.floor(q * clockMax + 0.0001)));
        if (clockN.textContent !== secs) clockN.textContent = secs;
        if (clockFill) clockFill.style.strokeDashoffset = (1 - q).toFixed(4);
        sec.classList.toggle('is-done', q > 0.985);
      }
      if (tc) tc.textContent = '00:' + pad(q * dur) + ' / 00:' + pad(dur);
      if (beat && meta) {
        var cur = meta.beats[0];
        meta.beats.forEach(function (b) { if (q >= b.at) cur = b; });
        if (beat.textContent !== cur.text) beat.textContent = cur.text;
      }
    }

    size();
    root.addEventListener('resize', function () { size(); draw(true); measure(); });
    UI.onScroll(measure);
    measure();
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-film]'), function (s) {
    if (s.classList.contains('film')) Film(s);
  });
})(window);
