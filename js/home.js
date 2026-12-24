/*
 * LONGHAND: the home page.
 *   1 the pull (hero)   2 six steps   3 the bowl taken apart (3D)   4 the menu for the chosen bench
 *   5 choose your pull  6 why us      7 benches and the map
 * Everything is drawn from js/data.js; nothing here holds content of its own.
 */
(function (root) {
  var D = root.LONGHAND, ART = root.LH_ART, UI = root.LH_UI, MEDIA = root.LH_MEDIA, PULL = root.LH_PULL, O = UI.order;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, clamp = UI.clamp, money = UI.money;
  var progressOf = function (sec, y) {
    var b = UI.box(sec), span = b.height - UI.vh();
    return span > 0 ? clamp(((typeof y === 'number' ? y : root.scrollY) - b.top) / span, 0, 1) : 0;
  };

  /* ───────── 1. the pull ───────── */
  (function () {
    var sec = $('[data-pull]');
    if (!sec) return;
    var pull = PULL.create($('[data-pull-canvas]', sec));
    var chaps = $$('.chap', sec), count = $('[data-count]', sec), kEl = $('[data-count-k]', sec), nEl = $('[data-count-n]', sec), unit = $('[data-count-unit]', sec);
    var tally = $('[data-count-tally]', sec), chain = $('[data-chain]', sec), bar = $('i', chain), links = $$('span', chain), hint = $('[data-hint]', sec);
    var p = 0, q = 0, raf = 0, last = 0, shownK = -1, painted = false;

    /* on load the strand writes the word once; scrolling takes over from there */
    var wrote = UI.reduce() || UI.testing ? 1 : 0, t0 = 0;
    function write(now) {
      if (!t0) t0 = now;
      wrote = clamp((now - t0 - 250) / 1900, 0, 1);
      var e = 1 - Math.pow(1 - wrote, 2.2);
      pull.write(e);
      if (wrote < 1) requestAnimationFrame(write);
    }
    if (wrote < 1) { pull.write(0); requestAnimationFrame(write); }

    function measure(y) {
      p = progressOf(sec, y);
      if (p === q && painted) return; /* off screen the scene is parked at 0 or 1: nothing to draw */
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    }
    function step(now) {
      raf = 0;
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      q += (p - q) * (UI.reduce() || UI.testing ? 1 : 1 - Math.exp(-dt * 11));
      if (Math.abs(p - q) < 0.0003) q = p;
      paint();
      if (q !== p) raf = requestAnimationFrame(step);
    }
    function paint() {
      painted = true;
      pull.set(q);
      var st = PULL.state(q);
      chaps.forEach(function (c) {
        var a = parseFloat(c.dataset.in), b = parseFloat(c.dataset.out);
        var o = (a <= 0 ? 1 : clamp((q - a) / 0.03, 0, 1)) * (b >= 1 ? 1 : clamp((b - q) / 0.03, 0, 1));
        c.style.opacity = o.toFixed(3);
        c.style.transform = UI.reduce() ? '' : 'translate3d(0,' + ((1 - o) * (q < a ? 22 : -22)).toFixed(1) + 'px,0)';
        var live = o > 0.5;
        if (c.classList.contains('is-live') !== live) { c.classList.toggle('is-live', live); c.inert = !live; }
      });
      count.classList.toggle('is-on', q > 0.16 && q < 0.86);
      hint.style.opacity = q < 0.02 ? 1 : 0;
      hint.classList.toggle('is-off', q >= 0.02);
      if (st.pulls !== shownK) {
        shownK = st.pulls;
        kEl.textContent = st.pulls;
        nEl.textContent = st.strands;
        unit.textContent = st.strands === 1 ? 'strand' : 'strands';
        /* the number is set in the same typeface as everything else, and is pulled wider with every pull */
        nEl.style.setProperty('--w', (40 + st.pulls * 13.8).toFixed(0) + '%');
        tally.innerHTML = ART.tally(st.pulls, 8);
        links.forEach(function (s, i) { s.classList.toggle('is-on', i <= st.pulls); });
      }
      var along = clamp((q - PULL.T.pulls) / (PULL.T.per * PULL.pulls), 0, 1);
      bar.style.transform = 'scaleX(' + ((along * 8 + 0.5) / 9).toFixed(4) + ')';
    }
    var stage = $('.pull__stage', sec), intro = $('.chap--intro', sec);
    function fit() {
      var s = stage.getBoundingClientRect(), c = intro.getBoundingClientRect(), navH = 68;
      pull.fit(navH + 8, c.top - s.top - 16);
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    root.addEventListener('resize', function () { fit(); measure(); });
    UI.onScroll(measure);
    measure();
    /* at rest: the word, the rope, each finished pull, the parted curtain */
    var at = [0, 1];
    for (var k = 0; k <= PULL.pulls; k++) at.push(PULL.T.pulls + PULL.T.per * k);
    UI.rests(sec, at);
    root.LH_HERO = { pull: pull };
  })();

  /* ───────── 2. six steps: one strand runs down the list and fills as you read ───────── */
  (function () {
    var list = $('[data-steps]'), pics = $('[data-step-pics]');
    if (!list) return;
    list.innerHTML = D.steps.map(function (s, i) {
      return '<li class="step" data-step="' + i + '"><div class="step__top"><h3 class="step__verb">' + esc(s.verb) + '</h3><span class="label step__time">' + (i + 1) + ' / ' + D.steps.length + ' · ' + esc(s.time) + '</span></div>' +
        '<p class="step__title">' + esc(s.title) + '</p><p class="step__text">' + esc(s.text) + '</p></li>';
    }).join('');
    var shots = [];
    D.steps.forEach(function (s) { if (shots.indexOf(s.shot) < 0) shots.push(s.shot); });
    pics.innerHTML = shots.map(function (id) { return '<figure class="slot" data-shot="' + id + '" data-free data-sizes="(max-width: 979px) 92vw, 36vw"></figure>'; }).join('');
    MEDIA.all(pics);
    var items = $$('.step', list), figs = $$('.slot', pics), on = -1, shown = null, shownP = null;
    UI.onScroll(function (y) {
      var mid = y + UI.vh() * 0.56, best = 0, r = UI.box(list);
      items.forEach(function (li, i) { if (UI.box(li).top < mid) best = i; });
      var lp = clamp((mid - r.top - 14) / (r.height - 28), 0, 1).toFixed(4);
      if (lp !== shownP) list.style.setProperty('--p', shownP = lp);
      if (best === on) return;
      on = best;
      items.forEach(function (li, i) { li.classList.toggle('is-on', i === on); li.classList.toggle('is-done', i < on); });
      /* the next picture drops in over the last one */
      var next = figs.filter(function (f) { return f.getAttribute('data-shot') === D.steps[on].shot; })[0];
      if (next === shown) return;
      figs.forEach(function (f) { f.classList.toggle('was-on', f === shown); });
      if (shown) shown.classList.toggle('is-on', false);
      if (next) next.classList.add('is-on');
      shown = next;
    });
  })();

  /* ───────── 3. the bowl, taken apart ─────────
     Seven stops: the whole bowl, the five colours in the order of the saying, and the lift. The 3D bundle
     is loaded when the section comes near; until then (and without WebGL) a drawing of the bowl stands in. */
  (function () {
    var sec = $('[data-b3d]');
    if (!sec) return;
    var bowl = D.byId.clear, view = $('[data-b3d-view]', sec), canvas = $('[data-b3d-canvas]', sec);
    var stepsEl = $('[data-b3d-steps]', sec), dots = $('[data-b3d-dots]', sec), nEl = $('[data-b3d-n]', sec), steam = $('[data-steam]', sec);
    $('[data-b3d-poster]', sec).innerHTML = ART.bowlTop(bowl, bowl.pull);
    steam.innerHTML = ART.steam(3);
    UI.live($$('.steam', steam));
    var stops = [{ plain: true, cn: '一清二白三红四绿五黄', label: 'The old rule', h: 'One clear, two white, three red, four green, five yellow.', text: 'It is how a bowl of Lanzhou beef noodles is judged, and it is the checklist at our pass.' }]
      .concat(D.five.map(function (f) { return { cn: f.cn, c: f.id === 'white' ? '#FFFFFF' : f.hex, label: f.n + ' · ' + f.py, h: f.name + ': ' + f.what.toLowerCase(), text: f.text, short: f.name }; }))
      .concat([{ plain: true, cn: '', label: 'Then', h: 'Lift, and eat it while it is hot.', text: 'Hair-thin noodles keep cooking in the broth. You have about four minutes before they go soft.', cta: true }]);
    stepsEl.innerHTML = stops.map(function (s, i) {
      return '<li class="b3d__step' + (s.plain ? ' b3d__step--plain' : '') + '" data-stop="' + i + '" style="--c:' + (s.c || '#F0D48A') + '">' +
        (s.cn ? '<span class="cn" lang="zh-Hans" aria-hidden="true">' + s.cn + '</span>' : '') +
        '<p class="label">' + esc(s.label) + '</p><h3 class="h3">' + esc(s.h) + '</h3><p class="b3d__body">' + esc(s.text) + '</p>' +
        (s.cta ? '<p class="b3d__body" style="margin-top:14px"><button class="btn btn--chili" type="button" data-add="clear">Add Clear Beef · ' + money(bowl.price) + '</button></p>' : '') + '</li>';
    }).join('');
    dots.innerHTML = D.five.map(function (f) { return '<i style="--c:' + (f.id === 'white' ? '#FFFFFF' : f.hex) + '"></i>'; }).join('');
    var lis = $$('.b3d__step', stepsEl), dotEls = $$('i', dots), viewer = null, loading = false, on = -1;

    function show(i) {
      if (i === on) return;
      on = i;
      lis.forEach(function (li, k) { var live = k === i; li.classList.toggle('is-on', live); li.inert = !live; });
      dotEls.forEach(function (dEl, k) { dEl.classList.toggle('is-on', k === i - 1); });
      nEl.textContent = i === 0 ? 'The whole bowl' : i === 6 ? 'The lift' : i + ' / 5 · ' + stops[i].short;
      steam.style.opacity = i === 0 || i === 6 ? 1 : 0;
    }
    function load() {
      if (loading) return;
      loading = true;
      var s = document.createElement('script');
      s.src = 'js/bowl3d.js';
      s.onload = function () {
        if (!root.LH3D || !root.LH3D.supported()) return;
        try {
          viewer = root.LH3D.create(canvas, { onReady: function () { view.classList.add('is-3d'); }, now: UI.testing, bowl: bowl, pull: bowl.pull, mode: 'explode', fill: root.innerWidth < 860 ? 0.94 : 0.8, spread: root.innerWidth < 860 ? 0.66 : 1 });
          root.LH_B3D = viewer;
          measure();
        } catch (e) { viewer = null; }
      };
      document.head.appendChild(s);
    }
    var seen = -1;
    function measure(y) {
      if (typeof y !== 'number') { y = root.scrollY; seen = -1; }
      var r = UI.box(sec);
      if (r.top - y < UI.vh() * 2.2 && r.bottom - y > -UI.vh()) load();
      var p = progressOf(sec, y), i;
      if (p === seen) return;
      seen = p;
      if (viewer) { i = viewer.setProgress(p); if (UI.testing) viewer.settle(); }
      else i = Math.round(p * 6);
      show(i);
    }
    UI.onScroll(measure);
    /* building the bowl takes a moment (shaders, textures, 54 noodles), so do it while nothing is moving:
       after the name is written, the first time the page has been still for a while. Scrolling near still forces it. */
    (function quiet() {
      if (loading) return;
      setTimeout(function () {
        if (performance.now() < 3200 || performance.now() - UI.lastScroll() < 700) return quiet();
        (root.requestIdleCallback || setTimeout)(load);
      }, 400);
    })();
    UI.rests(sec, stops.map(function (s, i) { return i / (stops.length - 1); }));
    O.on(function (s, what) { if (what === 'loc') $('[data-add="clear"]', stepsEl).innerHTML = 'Add Clear Beef · ' + money(D.priceAt('clear', O.loc())); });
  })();

  /* ───────── 4. the menu, for the bench the order belongs to ───────── */
  var heatDots = function (n) { var o = ''; for (var i = 1; i <= 3; i++) o += '<i' + (i <= n ? ' class="is-on"' : '') + '></i>'; return '<span class="heat" role="img" aria-label="' + D.heat[n] + '">' + o + '</span>'; };
  function paintBowls() {
    var el = $('[data-bowls]');
    if (!el) return;
    var L = O.loc(), pref = O.state.pull;
    el.innerHTML = D.bowls.map(function (b) {
      var sold = D.soldAt(b.id, L), pull = D.pullByN[pref || b.pull], href = 'bowl.html?b=' + b.id;
      return '<article class="bowl' + (sold ? '' : ' is-out') + '" data-morph="' + b.id + '">' +
        '<a class="bowl__pic" href="' + href + '" tabindex="-1" aria-hidden="true"><span class="label bowl__no">No. ' + b.no + '</span>' + (b.tag ? '<span class="label bowl__tag">' + esc(b.tag) + '</span>' : '') +
        '<figure class="slot" data-shot="' + b.id + '-top" data-bare data-free style="aspect-ratio:1" data-morph-part="pic" data-sizes="(max-width: 700px) 125vw, (max-width: 1100px) 62vw, 42vw"></figure>' + ART.steam(3, true) + '</a>' +
        '<div class="bowl__body"><h3 class="h3 bowl__name"><a href="' + href + '"><span data-morph-part="name">' + esc(b.name) + '</span></a> <span class="cn" lang="zh-Hans">' + b.cn + '</span></h3>' +
        '<p class="bowl__line">' + esc(b.line) + '</p><p class="bowl__text">' + esc(b.text) + '</p>' +
        '<p class="bowl__meta"><span class="chip">' + pull.name + ' · ' + pull.n + ' pulls</span><span class="chip">' + heatDots(b.heat) + D.heat[b.heat] + '</span>' + (b.veg ? '<span class="chip chip--veg">' + b.veg + '</span>' : '') + '</p>' +
        '<div class="bowl__foot"><span class="bowl__price">' + money(D.priceAt(b.id, L)) + '</span><span class="bowl__acts">' +
        (sold
          ? '<a class="bowl__more" href="' + href + '">Make it yours</a><button class="btn btn--sm" type="button" data-add="' + b.id + '" aria-label="Add ' + esc(b.name) + ' to your order">Add</button>'
          : '<span class="bowl__out">Not made at ' + esc(L.name) + '</span><button class="btn btn--sm btn--ghost" type="button" data-loc-open>Change bench</button>') +
        '</span></div></div></article>';
    }).join('');
    MEDIA.all(el);
    UI.live($$('.steam', el));
  }
  /* a bowl seen from above turns like a bowl on a table: drag it round, let go, it keeps spinning a little */
  (function () {
    var el = $('[data-bowls]');
    if (!el) return;
    var g = null, moved = false;
    var angle = function (slot, e) { var r = slot.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
    var set = function (slot, a) { slot._a = a; slot.style.setProperty('--da', a.toFixed(4) + 'rad'); };
    /* scrolling turns every bowl a little, the way a bowl turns as it is carried to the table */
    UI.onScroll(function (y) {
      var vh = UI.vh(), e = UI.box(el);
      if (e.bottom < y - 100 || e.top > y + vh + 100) return;
      $$('.bowl__pic', el).forEach(function (pic) {
        var r = UI.box(pic), slot = $('.slot', pic);
        if (r.bottom < y - 100 || r.top > y + vh + 100) return;
        var t = clamp(((r.top - y + r.height / 2) - vh / 2) / vh, -1, 1);
        slot.style.setProperty('--sa', (UI.reduce() ? 0 : t * 38).toFixed(2) + 'deg');
      });
    });
    el.addEventListener('pointerdown', function (e) {
      var slot = e.target.closest && e.target.closest('.bowl__pic .slot');
      if (!slot || e.button > 0) return;
      cancelAnimationFrame(slot._raf);
      g = { slot: slot, last: angle(slot, e), v: 0, x: e.clientX, y: e.clientY };
      moved = false;
      slot.classList.add('is-held', 'is-spun');
    });
    root.addEventListener('pointermove', function (e) {
      if (!g) return;
      var a = angle(g.slot, e), d = a - g.last;
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      g.last = a; g.v = d;
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 6) moved = true;
      if (moved) { set(g.slot, (g.slot._a || 0) + d); e.preventDefault(); }
    });
    var end = function () {
      if (!g) return;
      var slot = g.slot, v = UI.reduce() ? 0 : clamp(g.v, -0.35, 0.35);
      g = null;
      slot.classList.remove('is-held');
      (function spin() { if (Math.abs(v) < 0.002) return; set(slot, (slot._a || 0) + v); v *= 0.94; slot._raf = requestAnimationFrame(spin); })();
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    /* a drag is not a click: do not follow the link under it */
    el.addEventListener('click', function (e) { if (moved && e.target.closest('.bowl__pic')) { e.preventDefault(); moved = false; } }, true);
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  })();

  function rows(sel, list) {
    var el = $(sel);
    if (!el) return;
    var L = O.loc();
    el.innerHTML = list.map(function (it) {
      var sold = D.soldAt(it.id, L);
      return '<li' + (sold ? '' : ' class="is-out"') + '><span class="rows__name">' + esc(it.name) + ' <span class="cn" lang="zh-Hans">' + it.cn + '</span></span>' +
        '<span class="rows__text">' + (sold ? esc(it.text) : 'Not made at ' + esc(L.name) + '.') + '</span><span class="rows__price">' + money(D.priceAt(it.id, L)) + '</span>' +
        '<button class="rows__add" type="button" data-add="' + it.id + '" aria-label="Add ' + esc(it.name) + ' to your order"' + (sold ? '' : ' disabled') + '>+</button></li>';
    }).join('');
  }
  function paintMenu() { paintBowls(); rows('[data-sides]', D.sides); rows('[data-drinks]', D.drinks); }

  /* ───────── 5. choose your pull ───────── */
  (function () {
    var grid = $('[data-pulls]'), detail = $('[data-pull-detail]');
    if (!grid) return;
    grid.innerHTML =
      '<button class="pullopt" type="button" role="radio" data-pull-opt="0"><span class="pullopt__pic"><span class="mark-house">' + ART.mark({ bg: '#2140C4' }) + '</span></span><b>As it comes</b><span class="label">The cook decides</span></button>' +
      D.pulls.map(function (p) {
        return '<button class="pullopt" type="button" role="radio" data-pull-opt="' + p.n + '"><span class="pullopt__pic"><figure class="slot" data-shot="nest-' + p.n + '" data-bare data-free style="aspect-ratio:1" data-sizes="140px"></figure></span>' +
          ART.section(p.n) + '<b>' + esc(p.name) + '</b><span class="cn" lang="zh-Hans">' + p.cn + '</span><span class="label">' + p.n + ' pulls · ' + p.strands + '</span></button>';
      }).join('');
    MEDIA.all(grid);
    var opts = $$('.pullopt', grid);
    function paint() {
      var n = O.state.pull, p = D.pullByN[n];
      opts.forEach(function (b) { var onIt = +b.getAttribute('data-pull-opt') === n; b.setAttribute('aria-checked', String(onIt)); b.tabIndex = onIt ? 0 : -1; });
      detail.innerHTML = p
        ? '<p><b>' + esc(p.name) + '</b> <span class="cn" lang="zh-Hans">' + p.cn + '</span> <span lang="zh-Latn">' + p.py + '</span>. ' + esc(p.note) + ' Every bowl you add from now on is pulled ' + p.n + ' times.</p>' +
          '<p class="pulls__facts"><span class="chip">' + p.strands + ' strands</span><span class="chip">' + esc(p.size) + '</span><span class="chip">' + p.secs + ' s in the pot</span></p>'
        : '<p><b>As it comes.</b> Each bowl gets the width the cook would choose for it: thin for a clear broth, belt for cumin lamb. You can still change any bowl in your order.</p>' +
          '<p class="pulls__facts"><span class="chip">4 to 8 pulls</span><span class="chip">16 to 256 strands</span></p>';
    }
    grid.addEventListener('click', function (e) { var b = e.target.closest('.pullopt'); if (b) O.setPull(+b.getAttribute('data-pull-opt')); });
    grid.addEventListener('keydown', function (e) {
      var i = opts.indexOf(document.activeElement), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (i < 0 || !step) return;
      e.preventDefault();
      var nx = opts[(i + step + opts.length) % opts.length];
      O.setPull(+nx.getAttribute('data-pull-opt'));
      nx.focus();
    });
    O.on(function (s, what) { if (what === 'pull') { paint(); paintBowls(); } });
    paint();
  })();

  /* ───────── 6. why us ───────── */
  (function () {
    var el = $('[data-reasons]');
    if (!el) return;
    el.innerHTML = D.reasons.map(function (r) {
      return '<li class="reason rv"><p class="reason__n"><b>' + r.n + '</b><span class="label">' + esc(r.unit) + '</span></p><h3 class="h3">' + esc(r.title) + '</h3><p>' + esc(r.text) + '</p></li>';
    }).join('');
    UI.watch(el);
    /* the numbers count up as they arrive; powers of two count by doubling, like the pulls */
    var nums = $$('.reason__n b', el);
    var count = function (b) {
      var end = parseInt(b.textContent, 10), seq = [];
      if (!(end > 1) || UI.reduce() || UI.testing) return;
      if ((end & (end - 1)) === 0) for (var v = 1; v <= end; v *= 2) seq.push(v);
      else for (var i = 0; i <= 9; i++) seq.push(Math.round(end * (1 - Math.pow(1 - i / 9, 2.2))));
      var k = 0;
      b.textContent = seq[0];
      (function tick() { k++; if (k >= seq.length) { b.textContent = end; return; } b.textContent = seq[k]; setTimeout(tick, 70 + k * 12); })();
    };
    UI.onScroll(function (y) {
      nums.forEach(function (b) {
        if (b._done) return;
        if (UI.box(b).top - y < UI.vh() * 0.86) { b._done = true; count(b); }
      });
    });
  })();

  /* ───────── 7. benches ───────── */
  function paintBenches() {
    var list = $('[data-benches]'), map = $('[data-map]');
    if (!list) return;
    var cur = O.state.loc, today = new Date().getDay();
    list.innerHTML = D.locations.map(function (L) {
      var st = D.statusOf(L), open = L.status === 'open', here = L.id === cur;
      return '<li class="bench' + (here ? ' is-current' : '') + (open ? '' : ' bench--soon') + '" id="bench-' + L.id + '"><span class="bench__no" aria-hidden="true">' + L.no + '</span>' +
        '<div class="bench__top"><h3 class="h3">' + esc(L.name) + '</h3><span class="status"><i class="dot" data-open="' + (st.open ? 1 : 0) + '"></i>' + st.text + '</span></div>' +
        '<div class="bench__facts"><p>' + esc(L.address) + (L.phone ? ' · ' + L.phone : '') + '</p>' +
        (open ? '<p>' + D.days[today] + ' ' + D.hh(L.hours[today][0]) + ' to ' + D.hh(L.hours[today][1]) + ' · ' + esc(L.seats) + '</p><p>' + O.modesText(L) + '</p>' : '') + '</div>' +
        '<p class="bench__note">' + esc(L.note) + '</p>' +
        '<div class="bench__acts">' + (open
          ? (here ? '<span class="bench__here"><i class="dot" data-open="1"></i>Your order is with this bench</span><button class="btn btn--sm" type="button" data-order-start>Order</button>'
            : '<button class="btn btn--sm" type="button" data-loc-pick="' + L.id + '">Order from ' + esc(L.name) + '</button>')
          : O.notifyForm(L)) + '</div>' +
        (L.shot ? '<div class="bench__pic"><figure class="slot" data-shot="' + L.shot + '" data-free data-sizes="(max-width: 1000px) 92vw, 46vw"></figure></div>' : '') + '</li>';
    }).join('');
    MEDIA.all(list);
    if (map) {
      map.innerHTML = ART.map() + D.locations.map(function (L) {
        var open = L.status === 'open';
        return '<button class="pin' + (open ? '' : ' pin--soon') + '" type="button" style="left:' + L.map.x + '%;top:' + L.map.y + '%" aria-pressed="' + (L.id === cur) + '" ' +
          (open ? 'data-loc-pick="' + L.id + '"' : 'data-pin-soon="' + L.id + '"') + ' aria-label="Bench ' + L.no + ', ' + esc(L.name) + (open ? '. Order from here.' : '. ' + D.statusOf(L).text) + '">' +
          '<span class="pin__disc"><b>' + L.no + '</b></span><span class="label pin__name">' + esc(L.name) + '</span></button>';
      }).join('') + '<span class="label map__note">Not a real map</span>';
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pin-soon]');
    if (!b) return;
    var card = document.getElementById('bench-' + b.getAttribute('data-pin-soon'));
    if (card) { card.scrollIntoView({ behavior: UI.reduce() || UI.testing ? 'instant' : 'smooth', block: 'center' }); var inp = card.querySelector('input'); if (inp) inp.focus({ preventScroll: true }); }
  });

  /* footer lists, the closer */
  var fb = $('[data-foot-bowls]');
  if (fb) fb.innerHTML = D.bowls.map(function (b) { return '<li><a href="bowl.html?b=' + b.id + '">' + esc(b.name) + '</a></li>'; }).join('');
  var fl = $('[data-foot-benches]');
  if (fl) fl.innerHTML = D.locations.map(function (L) { return '<li><a href="#bench-' + L.id + '">' + L.no + ' · ' + esc(L.name) + '</a>' + (L.status === 'open' ? '' : ' <span style="opacity:.6">(' + esc(L.opens) + ')</span>') + '</li>'; }).join('');

  paintMenu();
  paintBenches();
  O.on(function (s, what) { if (what === 'loc') { paintMenu(); paintBenches(); } });
  UI.kick();
})(window);
