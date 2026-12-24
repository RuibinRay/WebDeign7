/*
 * LONGHAND: shared behaviour for every page.
 *   the wordmark and image slots · headlines that are pulled out to their width · one scroll listener ·
 *   the nav and its tone · smooth scrolling · page morphs · strand seams · the strand gauge ·
 *   THE ORDER: which bench, pickup or delivery, when, what (kept in this browser only) ·
 *   the bench picker and the order sheet · toast · the motion setting
 */
(function (root) {
  var d = document.documentElement, D = root.LONGHAND, ART = root.LH_ART;
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var reduce = function () { return d.classList.contains('reduce'); };
  var clamp = ART.clamp, lerp = ART.lerp, money = D.money;
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var testing = /[?&]sync\b/.test(location.search);

  /* wordmarks and image slots */
  $$('[data-wordmark]').forEach(function (el) { el.innerHTML = ART.wordmark({ weight: el.getAttribute('data-wordmark') === 'big' ? 12 : 27 }); });
  root.LH_MEDIA.all();

  /* ───────── headlines that are pulled ─────────
     Each word arrives squeezed to the narrowest width of the typeface and is pulled out to the headline's
     own width. Every word's box is locked to its final size first (in em, so it survives resizing), which
     means nothing re-wraps while the letters stretch. */
  function splitWords(node, n) {
    var out = '';
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) {
        out += c.nodeValue.split(/(\s+)/).map(function (w) {
          if (!w.trim()) return w ? ' ' : '';
          return '<span class="w"><span style="transition-delay:' + (n.i++ * 55) + 'ms">' + esc(w) + '</span></span>';
        }).join('');
      } else if (c.nodeType === 1) {
        if (c.tagName === 'BR') out += '<br>';
        else out += '<' + c.tagName.toLowerCase() + (c.className ? ' class="' + c.className + '"' : '') + '>' + splitWords(c, n) + '</' + c.tagName.toLowerCase() + '>';
      }
    });
    return out;
  }
  var pulled = $$('[data-pt]');
  pulled.forEach(function (el) { el.innerHTML = splitWords(el, { i: 0 }); el.classList.add('pt'); });
  function lockWords() {
    pulled.forEach(function (el) {
      el.classList.add('is-measuring');
      $$('.w', el).forEach(function (w) { w.style.width = ''; });
      var sizes = $$('.w', el).map(function (w) { return [w, w.getBoundingClientRect().width / parseFloat(getComputedStyle(w).fontSize)]; });
      sizes.forEach(function (s) { if (s[1] > 0) s[0].style.width = (s[1] + 0.012).toFixed(4) + 'em'; });
      el.classList.remove('is-measuring');
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lockWords);

  /* geometry: where things are on the page, measured once and kept until the layout changes.
     Asking the browser for a position after writing a style makes it lay the page out again on the spot;
     with a dozen scroll scenes that happened a dozen times a frame. box(el) gives page coordinates. */
  var geoV = 0, boxes = new WeakMap(), vh = window.innerHeight, pageH = 0;
  function box(el) {
    var b = boxes.get(el);
    if (b && b.v === geoV) return b;
    var r = el.getBoundingClientRect();
    b = { v: geoV, top: r.top + window.scrollY, height: r.height, width: r.width };
    b.bottom = b.top + b.height;
    boxes.set(el, b);
    return b;
  }
  function remeasure() { geoV++; vh = window.innerHeight; pageH = document.documentElement.scrollHeight; }
  remeasure();
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', function () { remeasure(); kick(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { remeasure(); kick(); }).observe(document.body);

  /* scroll: one listener, many subscribers */
  var subs = [], ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY;
    for (var i = 0; i < subs.length; i++) subs[i](y);
  }
  function kick() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
  var onScroll = function (fn) { subs.push(fn); fn(window.scrollY); };

  /* nav: takes the tone of whatever is under it; tucks away reading down */
  var nav = $('[data-nav]'), gauge = $('[data-gauge]');
  var lastY = 0, toned = null, navTone = null, navDefault = nav ? nav.getAttribute('data-on') || 'dark' : 'dark';
  if (nav) onScroll(function (y) {
    var down = y > lastY + 4, up = y < lastY - 4;
    if (down && y > vh * 0.9) nav.classList.add('is-hidden');
    else if (up || y < 80) nav.classList.remove('is-hidden');
    nav.classList.toggle('is-stuck', y > 120);
    lastY = y;
    var tone = navTone && navTone(y);
    if (!tone) {
      toned = toned || $$('[data-tone]');
      for (var i = toned.length - 1; i >= 0; i--) {
        var r = box(toned[i]);
        if (r.top <= y + 34 && r.bottom > y + 34) { tone = toned[i].getAttribute('data-tone'); break; }
      }
    }
    if (nav.getAttribute('data-on') !== (tone || navDefault)) nav.setAttribute('data-on', tone || navDefault);
  });

  /* ───────── smooth scrolling ─────────
     Lenis on desktop with full motion. It drives the real window scroll, so every scroll scene keeps
     reading window.scrollY. Off on touch screens, under "reduce", and under ?sync (the test pane). */
  var lenis = null;
  var touch = root.matchMedia('(hover: none) and (pointer: coarse)').matches;
  function smoothOn() {
    if (lenis || reduce() || touch || testing || !root.Lenis) return;
    lenis = new root.Lenis({ autoRaf: true, lerp: 0.1, wheelMultiplier: 0.9, respectReducedMotion: false });
    lenis.on('scroll', kick);
  }
  function smoothOff() { if (lenis) { lenis.destroy(); lenis = null; } }
  smoothOn();

  /* same-page anchors: a long jump plays as a fast-forward, so the page is pulled past you */
  var easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function goTo(target) {
    if (lenis) {
      var screens = Math.abs(target.getBoundingClientRect().top) / window.innerHeight;
      lenis.scrollTo(target, { duration: clamp(0.9 + screens * 0.09, 0.9, 2.6), easing: easeInOut });
    } else {
      target.scrollIntoView({ behavior: reduce() || testing ? 'instant' : 'smooth', block: 'start' });
    }
    if (!target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
    var target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    goTo(target);
    if (history.replaceState) history.replaceState(null, '', url.hash);
  });

  /* ───────── rests: pinned scenes settle, and step with the arrow keys ─────────
     A pinned scene registers the progress values where it is at rest (a finished pull, one colour of the
     bowl). Shortly after scrolling stops the page eases to the nearest one, if it is close; never while a
     finger, the mouse button or the scrollbar is held. Left and right arrows step from rest to rest. */
  var rests = [], held = false, idleT = 0;
  var spanOf = function (sec) { return sec.offsetHeight - window.innerHeight; };
  function pinnedRest() {
    for (var i = 0; i < rests.length; i++) {
      var r = rests[i].sec.getBoundingClientRect();
      if (r.top <= 1 && r.bottom >= window.innerHeight - 1) return rests[i];
    }
    return null;
  }
  function scrollToY(y, dur) {
    if (lenis) lenis.scrollTo(y, { duration: dur, easing: function (t) { return 1 - Math.pow(1 - t, 3); } });
    else window.scrollTo({ top: y, behavior: reduce() || testing ? 'instant' : 'smooth' });
  }
  function settle(force) {
    var R = pinnedRest();
    if (!R) return false;
    var span = spanOf(R.sec), top = R.sec.getBoundingClientRect().top + window.scrollY, p = (window.scrollY - top) / span;
    var best = R.at.reduce(function (a, b) { return Math.abs(b - p) < Math.abs(a - p) ? b : a; });
    var dist = Math.abs(best - p) * span;
    if (dist < 2 || (!force && dist > window.innerHeight * 0.42)) return false;
    scrollToY(top + best * span, 0.7);
    return true;
  }
  function step(dir) {
    var R = pinnedRest();
    if (!R) return false;
    var span = spanOf(R.sec), top = R.sec.getBoundingClientRect().top + window.scrollY, p = (window.scrollY - top) / span, eps = 3 / span;
    var next = dir > 0 ? R.at.filter(function (a) { return a > p + eps; })[0] : R.at.filter(function (a) { return a < p - eps; }).pop();
    if (next == null) return false;
    scrollToY(top + next * span, 0.9);
    return true;
  }
  var movedAt = 0;
  function idle() {
    movedAt = performance.now();
    clearTimeout(idleT);
    if (reduce() || testing) return;
    idleT = setTimeout(function () { if (!held && !$('dialog[open]')) settle(false); }, 190);
  }
  window.addEventListener('scroll', idle, { passive: true });
  ['mousedown', 'touchstart'].forEach(function (n) { window.addEventListener(n, function () { held = true; }, { passive: true, capture: true }); });
  ['mouseup', 'touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, function () { held = false; idle(); }, { passive: true, capture: true }); });
  document.addEventListener('keydown', function (e) {
    if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.altKey || e.ctrlKey || e.metaKey || $('dialog[open]')) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, select, textarea, canvas, [role="radio"], [role="slider"], [contenteditable]')) return;
    if (step(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault();
  });

  /* ───────── page morphs (View Transitions between pages) ─────────
     A bowl page names its hero picture "pic-<id>" and its title "name-<id>". On the page you leave, names
     are given only to the parts of the thing you clicked, at the moment you leave: a bowl appears in
     several places, and two elements with one name cancel the whole transition.
     A clickable group is [data-morph="<id>"]; its parts are [data-morph-part="pic|name"] inside it. */
  var lastLink = null, morphed = [];
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) lastLink = a; }, true);
  function nameIt(el, name, cls) {
    if (!el) return;
    el.style.viewTransitionName = name;
    el.style.viewTransitionClass = cls;
    morphed.push(el);
  }
  function clearMorph() {
    morphed.forEach(function (el) { el.style.viewTransitionName = ''; el.style.viewTransitionClass = ''; });
    morphed = [];
  }
  function guard(t) {
    /* a transition the browser aborts (background tab, quick reload) rejects these; that is not an error */
    [t.ready, t.finished, t.updateCallbackDone].forEach(function (p) { if (p && p.catch) p.catch(function () {}); });
  }
  root.addEventListener('pageswap', function (e) {
    var t = e.viewTransition;
    if (!t) return;
    guard(t);
    if (reduce()) { t.skipTransition(); return; }
    var dest = e.activation && e.activation.entry && e.activation.entry.url;
    var group = lastLink && dest && lastLink.href === dest && lastLink.closest('[data-morph]');
    if (!group) return;
    var id = group.getAttribute('data-morph');
    nameIt(group.querySelector('[data-morph-part="pic"]'), 'pic-' + id, 'pic');
    nameIt(group.querySelector('[data-morph-part="name"]'), 'name-' + id, 'name');
  });
  root.addEventListener('pagereveal', function (e) {
    var t = e.viewTransition;
    if (!t) return;
    guard(t);
    if (reduce()) t.skipTransition();
    t.finished.then(clearMorph, clearMorph);
  });
  root.addEventListener('pageshow', function (e) { if (e.persisted) setTimeout(clearMorph, 1500); });

  /* entrance reveals. Once each. */
  var clips = [];
  var io = 'IntersectionObserver' in root ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }) : null;
  function watch(scope) {
    $$('.rv, .pt, .rv-clip', scope).forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      if (reduce() || testing || !io) el.classList.add('is-in');
      else if (el.classList.contains('rv-clip')) { if (clips.indexOf(el) < 0) clips.push(el); }
      else io.observe(el);
    });
  }
  /* pictures that wipe in start fully clipped, and a fully clipped element never counts as "intersecting":
     an observer would wait for ever, and so would the lazy images inside. These go by position instead. */
  onScroll(function (y) {
    clips = clips.filter(function (el) {
      var top = box(el).top - y;
      if (top < vh * 2) $$('img[loading="lazy"]', el).forEach(function (i) { i.loading = 'eager'; });
      if (top > vh * 0.86) return true;
      el.classList.add('is-in');
      return false;
    });
  });
  watch();
  kick();

  /* ───────── dough stretch ─────────
     Scroll fast and the big headlines stretch along the scroll like a rope being pulled, then spring back.
     The transform is written only to the headlines on screen (an IntersectionObserver keeps the list).
     It was a custom property on <html>, which made the browser restyle all ~1,200 elements every
     frame (13.7 ms of a 16.7 ms frame); written per headline it costs well under a millisecond. */
  (function () {
    var v = 0, s = 0, last = window.scrollY, lt = performance.now(), raf = 0, dir = 1, applied = '';
    var live = [];
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var i = live.indexOf(e.target);
          if (e.isIntersecting && i < 0) { live.push(e.target); if (applied) e.target.style.transform = applied; }
          else if (!e.isIntersecting && i >= 0) { live.splice(i, 1); e.target.style.transform = ''; }
        });
      }, { rootMargin: '15% 0px' });
      $$('.h1, .h2').forEach(function (h) { io.observe(h); });
    }
    function loop() {
      raf = 0;
      var target = reduce() || testing ? 0 : Math.min(1, Math.abs(v) / 5200);
      s += (target - s) * 0.2;
      v *= 0.86;
      if (s < 0.002 && Math.abs(v) < 8) { s = 0; v = 0; }
      var tf = s ? 'scale(' + (1 - s * 0.035).toFixed(4) + ',' + (1 + s * 0.16).toFixed(4) + ')' : '';
      if (tf !== applied) {
        var origin = '0 ' + (dir > 0 ? '0%' : '100%');
        for (var i = 0; i < live.length; i++) { live[i].style.transform = tf; live[i].style.transformOrigin = origin; }
        applied = tf;
      }
      if (s || v) raf = requestAnimationFrame(loop);
    }
    onScroll(function (y) {
      var now = performance.now(), dt = Math.max(8, now - lt), d = y - last;
      if (Math.abs(d) > 0.5 && Math.abs(d) < vh * 3) { v = v * 0.5 + (d / dt) * 500; dir = d > 0 ? 1 : -1; }
      last = y; lt = now;
      if (!raf && (v || s)) raf = requestAnimationFrame(loop);
    });
  })();

  /* ───────── seams: strands hung between two sections ─────────
     They hang slack when the seam comes into view and are pulled taut as it travels up the screen. */
  $$('[data-seam]').forEach(function (el) {
    var N = 5, w = 0, html = '';
    for (var i = 0; i < N; i++) html += '<path class="e" stroke-width="8.5"/><path class="b" stroke-width="5.5"/>';
    el.innerHTML = '<svg preserveAspectRatio="none" aria-hidden="true">' + html + '</svg>';
    var svg = el.firstChild, paths = $$('path', svg);
    function size() { w = el.clientWidth || 1; svg.setAttribute('viewBox', '0 0 ' + w + ' 150'); }
    size();
    root.addEventListener('resize', size);
    onScroll(function (y) {
      var r = box(el), top = r.top - y;
      if (top > vh + 60 || r.bottom - y < -60) return;
      var t = clamp(1 - top / vh, 0, 1), sag = lerp(128, 7, ART.smooth(0.04, 0.8, t));
      for (var i = 0; i < N; i++) {
        var m = sag * (0.3 + 0.7 * (i / (N - 1))) * 1.333 + i * 2.2;
        var dd = 'M-30 0C' + (w * 0.3).toFixed(1) + ' ' + m.toFixed(1) + ' ' + (w * 0.7).toFixed(1) + ' ' + m.toFixed(1) + ' ' + (w + 30) + ' 0';
        paths[(N - 1 - i) * 2].setAttribute('d', dd);
        paths[(N - 1 - i) * 2 + 1].setAttribute('d', dd);
      }
    });
  });

  /* the gauge: one strand down the side of the page, as long as you have read */
  if (gauge) {
    var wave = 'M5 0';
    for (var gi = 0; gi < 40; gi++) wave += 'q' + (gi % 2 ? -4 : 4) + ' 12.5 0 25';
    gauge.innerHTML = '<svg viewBox="0 0 10 1000" preserveAspectRatio="none"><path d="' + wave + '" pathLength="1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke" stroke-dasharray="1" stroke-dashoffset="1"/></svg><i></i>';
    var gp = $('path', gauge), gd = $('i', gauge), gTone = null;
    onScroll(function (y) {
      var max = pageH - vh, p = max > 0 ? clamp(y / max, 0, 1) : 0, tone = nav && nav.getAttribute('data-on') === 'light' ? '#B92D0A' : '#F0D48A';
      gp.style.strokeDashoffset = (1 - p).toFixed(4);
      gd.style.transform = 'translate3d(0,' + (p * box(gauge).height).toFixed(1) + 'px,0)';
      if (tone !== gTone) gauge.style.color = gTone = tone;
    });
  }

  /* loops that never end (steam) run only while they can be seen */
  var liveIo = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-live', e.isIntersecting); }); }) : null;
  function live(els) { els.forEach(function (el) { if (liveIo) liveIo.observe(el); else el.classList.add('is-live'); }); }

  /* toast */
  var toastEl = $('[data-toast]'), toastT;
  function toast(msg) {
    if (!toastEl) return;
    /* a toast has to sit above an open sheet, and a modal dialog is in the top layer */
    var top = $$('dialog[open]').pop();
    (top || document.body).appendChild(toastEl);
    toastEl.textContent = msg;
    void toastEl.offsetWidth;
    toastEl.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3400);
  }

  /* ═════════ THE ORDER ═════════
     Front end only: it lives in this browser's localStorage. One order belongs to one bench.
       { loc, picked, mode: 'pickup' | 'delivery', when: 'asap' | '18:45', pull: 0 | 4..8, lines: [{ id, qty, pull, heat, extras }] }
     `pull` 0 means "as the bowl comes"; otherwise it is the width used for every bowl added from then on. */
  var KEY = 'longhand.order', opens = D.openLocations();
  var state = null;
  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && D.locById[saved.loc] && D.locById[saved.loc].status === 'open' && Array.isArray(saved.lines)) state = saved;
  } catch (e) {}
  if (!state) state = { loc: opens[0].id, picked: opens.length < 2, mode: 'pickup', when: 'asap', pull: 0, lines: [] };
  state.lines = state.lines.filter(function (l) { return D.byId[l.id] && l.qty > 0; });
  var listeners = [], ticket = null, afterPick = null;
  var loc = function () { return D.locById[state.loc]; };
  function emit(what) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    paintGlobals(what === 'lines');
    listeners.forEach(function (fn) { fn(state, what); });
    if (orderS && orderS.el.open) paintOrder();
    if (locS && locS.el.open) paintLoc();
  }
  var keyOf = function (l) { return [l.id, l.pull || '', l.heat == null ? '' : l.heat, (l.extras || []).join('+')].join('|'); };
  var priceOf = function (l) { return (l.extras || []).reduce(function (a, x) { return a + D.priceAt(x, loc()); }, D.priceAt(l.id, loc())); };
  var count = function () { return state.lines.reduce(function (a, l) { return a + l.qty; }, 0); };
  var benchName = function (L) { return 'Bench ' + L.no + ' · ' + L.name; };

  function add(item) {
    var L = loc(), it = D.byId[item.id];
    if (!D.soldAt(item.id, L)) { toast(L.name + ' does not make ' + it.name + '. Change bench to order it.'); return false; }
    var l = { id: item.id, qty: item.qty || 1 };
    if (D.isBowl(item.id)) {
      l.pull = item.pull || state.pull || it.pull;
      l.heat = item.heat != null ? item.heat : it.heat;
      l.extras = (item.extras || []).slice().sort();
    }
    var k = keyOf(l), same = state.lines.filter(function (x) { return keyOf(x) === k; })[0];
    if (same) same.qty += l.qty; else state.lines.push(l);
    ticket = null;
    emit('lines');
    toast(it.name + (l.pull ? ', ' + D.pullByN[l.pull].name.toLowerCase() : '') + ' · added to your order at ' + L.name);
    return true;
  }
  function setLoc(id) {
    var L = D.locById[id];
    if (!L || L.status !== 'open') return;
    var changed = id !== state.loc;
    state.loc = id; state.picked = true; state.when = 'asap';
    if (L.modes.indexOf(state.mode) < 0) state.mode = L.modes[0];
    emit('loc');
    if (changed) {
      var lost = state.lines.filter(function (l) { return !D.soldAt(l.id, L); }).map(function (l) { return D.byId[l.id].name; });
      toast(lost.length ? L.name + ' does not make ' + lost.join(' or ') + '. It is marked in your order.' : 'Ordering from ' + benchName(L) + '.');
    }
  }
  function setPull(n) { state.pull = n; emit('pull'); }

  function paintGlobals(bump) {
    var L = loc(), st = D.statusOf(L), n = count();
    $$('[data-loc-name]').forEach(function (el) { el.textContent = L.name; });
    $$('[data-loc-line]').forEach(function (el) { el.textContent = 'Bench ' + L.no + ', ' + L.name; });
    $$('[data-loc-full]').forEach(function (el) { el.textContent = benchName(L); });
    $$('[data-loc-status]').forEach(function (el) { el.textContent = st.text + ' · pickup in about ' + L.pickupMins + ' min'; });
    $$('[data-loc-dot]').forEach(function (el) { el.setAttribute('data-open', st.open ? 1 : 0); });
    $$('[data-order-count]').forEach(function (c) {
      c.textContent = n;
      c.hidden = !n;
      if (bump && !reduce()) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
    });
  }

  /* ───────── sheets ───────── */
  function Sheet(id, title) {
    var dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    dlg.setAttribute('aria-labelledby', id + '-title');
    dlg.innerHTML = '<div class="sheet__head"><h2 class="h3" id="' + id + '-title">' + title + '</h2><button class="sheet__x" type="button" aria-label="Close" data-sheet-x>×</button></div>' +
      '<div class="sheet__body" data-lenis-prevent></div><div class="sheet__foot"></div>';
    document.body.appendChild(dlg);
    function close() {
      if (!dlg.open) return;
      var done = function () { dlg.classList.remove('is-closing'); dlg.close(); if (lenis && !$('dialog[open]')) lenis.start(); };
      if (reduce() || testing) { done(); return; }
      dlg.classList.add('is-closing');
      setTimeout(done, 210);
    }
    dlg.addEventListener('click', function (e) { if (e.target === dlg || (e.target.closest && e.target.closest('[data-sheet-x]'))) close(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    return {
      el: dlg, title: dlg.querySelector('h2'), body: dlg.querySelector('.sheet__body'), foot: dlg.querySelector('.sheet__foot'), close: close,
      open: function () { if (!dlg.open) { dlg.showModal(); if (lenis) lenis.stop(); } },
    };
  }
  var locS = Sheet('lh-loc', 'Which bench?'), orderS = Sheet('lh-order', 'Your order');

  var modesText = function (L) {
    return L.modes.indexOf('delivery') > -1
      ? 'Pickup in about ' + L.pickupMins + ' min · delivery in about ' + L.deliveryMins + ' min'
      : 'Pickup only · about ' + L.pickupMins + ' min';
  };
  function notifyForm(L) {
    return '<form class="notify" data-notify="' + L.id + '" novalidate><label class="sr" for="n-' + L.id + '">Email, to hear when ' + esc(L.name) + ' opens</label>' +
      '<input id="n-' + L.id + '" type="email" name="email" autocomplete="email" placeholder="you@example.com" required><button class="btn btn--sm" type="submit">Tell me when</button></form>';
  }
  function paintLoc() {
    locS.body.innerHTML = '<p class="small">Each bench has its own menu, hours and queue. Your order follows the one you pick.</p>' +
      '<div role="radiogroup" aria-label="Bench to order from" style="display:grid;gap:10px">' +
      D.locations.map(function (L) {
        var st = D.statusOf(L);
        if (L.status === 'open') return '<button class="locopt" type="button" role="radio" aria-checked="' + (L.id === state.loc) + '" data-loc-pick="' + L.id + '">' +
          '<span class="locopt__no">' + L.no + '</span><b>' + esc(L.name) + '</b>' +
          '<span class="status"><i class="dot" data-open="' + (st.open ? 1 : 0) + '"></i>' + st.text + '</span>' +
          '<p>' + esc(L.address) + '</p><p>' + modesText(L) + '</p></button>';
        return '<div class="locopt locopt--soon"><span class="locopt__no">' + L.no + '</span><b>' + esc(L.name) + '</b>' +
          '<span class="status"><i class="dot" data-open="0"></i>' + st.text + '</span><p>' + esc(L.address) + '. ' + esc(L.note) + '</p>' + notifyForm(L) + '</div>';
      }).join('') + '</div>';
    locS.foot.innerHTML = '';
  }

  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var clock = function (t) { var h = Math.floor(t + 1e-6), m = Math.round((t - h) * 60); return two(h % 24) + ':' + two(m); };
  function slots(L) {
    var now = new Date(), st = D.statusOf(L, now), prep = state.mode === 'delivery' ? L.deliveryMins : L.pickupMins, out = [];
    var day = now.getDay(), h = L.hours[day], cur = now.getHours() + now.getMinutes() / 60, start, end, label = '';
    if (cur < h[1] - 0.25) {
      start = Math.max(cur + prep / 60, h[0] + 0.25); end = h[1];
      if (st.open) out.push({ v: 'asap', t: (state.mode === 'delivery' ? 'As soon as it is pulled · at your door in about ' : 'As soon as it is pulled · ready in about ') + prep + ' min' });
    } else { var nx = L.hours[(day + 1) % 7]; start = nx[0] + 0.25; end = nx[1]; label = 'Tomorrow '; }
    start = Math.ceil(start * 4 - 1e-6) / 4;
    for (var t = start, i = 0; t <= end && i < 10; t += 0.25, i++) out.push({ v: label + clock(t), t: label + clock(t) });
    return out;
  }

  function lineHtml(l, i) {
    var it = D.byId[l.id], bowl = D.isBowl(l.id), sold = D.soldAt(l.id, loc());
    var sub = bowl
      ? [D.pullByN[l.pull].name + ', ' + l.pull + ' pulls', D.heat[l.heat]].concat((l.extras || []).map(function (x) { return '+ ' + D.byId[x].name; })).join(' · ')
      : it.text;
    var pick = '<span></span>';
    if (bowl) pick = '<span class="pullpick" role="group" aria-label="Pulls for ' + esc(it.name) + '">' + D.pulls.map(function (p) {
      return '<button type="button" data-line-pull="' + p.n + '" aria-pressed="' + (p.n === l.pull) + '" aria-label="' + p.name + ', ' + p.n + ' pulls">' + p.n + '</button>';
    }).join('') + '</span>';
    return '<li class="line" data-line="' + i + '">' +
      '<span class="line__pic' + (bowl ? '' : ' line__pic--plain') + '" aria-hidden="true">' + (bowl ? ART.bowlTop(it, l.pull, { shadow: false }) : '<span lang="zh-Hans">' + esc(it.cn.charAt(0)) + '</span>') + '</span>' +
      '<span class="line__name">' + esc(it.name) + '</span><span class="line__price">' + money(priceOf(l) * l.qty) + '</span>' +
      '<span class="line__sub">' + esc(sub) + '</span>' +
      (sold ? '' : '<span class="line__warn">' + esc(loc().name) + ' does not make this. Remove it, or change bench.</span>') +
      '<span class="line__ctl">' + pick +
      '<span class="qty"><button type="button" data-line-qty="-1" aria-label="One fewer ' + esc(it.name) + '">−</button><span aria-live="polite">' + l.qty + '</span><button type="button" data-line-qty="1" aria-label="One more ' + esc(it.name) + '">+</button></span></span></li>';
  }

  function paintOrder() {
    var L = loc(), st = D.statusOf(L);
    if (ticket) { paintTicket(); return; }
    orderS.title.textContent = 'Your order';
    var all = slots(L), delivers = opens.filter(function (x) { return x.modes.indexOf('delivery') > -1; })[0];
    if (!all.some(function (s) { return s.v === state.when; })) state.when = all.length ? all[0].v : 'asap';
    var html = '<button class="order__loc" type="button" data-loc-open><b>' + esc(benchName(L)) + '</b>' +
      '<span><i class="dot" data-open="' + (st.open ? 1 : 0) + '"></i>' + st.text + '</span><em>Change</em></button>' +
      '<div class="seg" role="group" aria-label="Pickup or delivery">' + ['pickup', 'delivery'].map(function (m) {
        return '<button type="button" data-mode="' + m + '" aria-pressed="' + (state.mode === m) + '"' + (L.modes.indexOf(m) < 0 ? ' disabled' : '') + '>' + (m === 'pickup' ? 'Pickup' : 'Delivery') + '</button>';
      }).join('') + '</div>' +
      (L.modes.indexOf('delivery') < 0 ? '<p class="sheet__fine">' + esc(L.name) + ' is pickup only.' + (delivers ? ' ' + esc(delivers.name) + ' delivers.' : '') + '</p>' : '') +
      '<label class="field"><span class="label">When</span><select data-when>' + all.map(function (s) { return '<option value="' + s.v + '"' + (s.v === state.when ? ' selected' : '') + '>' + s.t + '</option>'; }).join('') + '</select></label>';
    if (!state.lines.length) {
      html += '<div class="empty">' + ART.nest(7) + '<p class="lead">Nothing pulled yet.</p><p class="small">Add a bowl and it shows up here, with the width it will be pulled to.</p>' +
        '<a class="btn btn--sm" href="index.html#menu" data-sheet-x>See the menu</a></div>';
    } else html += '<ul class="lines">' + state.lines.map(lineHtml).join('') + '</ul>';
    orderS.body.innerHTML = html;

    var sub = state.lines.reduce(function (a, l) { return a + priceOf(l) * l.qty; }, 0);
    var fee = state.mode === 'delivery' && state.lines.length ? L.deliveryFee || 0 : 0;
    var blocked = state.lines.some(function (l) { return !D.soldAt(l.id, L); });
    orderS.foot.innerHTML = !state.lines.length ? '' :
      '<div class="totals"><div><span>Subtotal</span><span>' + money(sub) + '</span></div>' +
      (fee ? '<div><span>Delivery from ' + esc(L.name) + '</span><span>' + money(fee) + '</span></div>' : '') +
      '<div class="is-total"><span>Total</span><span>' + money(sub + fee) + '</span></div></div>' +
      '<button class="btn btn--chili btn--lg" type="button" data-place' + (blocked ? ' disabled' : '') + '>' + (blocked ? 'Fix the marked item first' : 'Send to the bench · ' + money(sub + fee)) + '</button>' +
      '<p class="sheet__fine">Concept site: nothing is sent and nothing is charged.</p>';
  }

  function place() {
    var L = loc(), sub = 0;
    var lines = state.lines.map(function (l) {
      var p = priceOf(l) * l.qty;
      sub += p;
      return { qty: l.qty, name: D.byId[l.id].name, note: l.pull ? [D.pullByN[l.pull].name.toLowerCase() + ', ' + l.pull + ' pulls', D.heat[l.heat].toLowerCase()].concat((l.extras || []).map(function (x) { return '+ ' + D.byId[x].name.toLowerCase(); })).join(', ') : '', price: p };
    });
    var fee = state.mode === 'delivery' ? L.deliveryFee || 0 : 0;
    var when = state.when === 'asap' ? 'in about ' + (state.mode === 'delivery' ? L.deliveryMins : L.pickupMins) + ' min' : 'at ' + state.when.toLowerCase();
    ticket = { no: String(1 + Math.floor(Math.random() * 256)), bench: benchName(L), how: (state.mode === 'delivery' ? 'Delivery ' : 'Pickup ') + when, lines: lines, fee: fee, total: sub + fee };
    state.lines = [];
    emit('lines');
    paintTicket();
  }
  function paintTicket() {
    orderS.title.textContent = 'Ticket ' + ticket.no;
    orderS.body.innerHTML =
      '<div class="ticket"><div class="ticket__head">' + ART.wordmark({ weight: 24 }) + '<span class="ticket__no" aria-label="Ticket number ' + ticket.no + '">' + ticket.no + '</span></div>' +
      '<p>' + esc(ticket.bench) + '</p><p>' + esc(ticket.how) + '</p><ul>' +
      ticket.lines.map(function (l) { return '<li><span>' + l.qty + ' × ' + esc(l.name) + '</span><span>' + money(l.price) + '</span>' + (l.note ? '<small>' + esc(l.note) + '</small>' : '') + '</li>'; }).join('') +
      (ticket.fee ? '<li><span>Delivery</span><span>' + money(ticket.fee) + '</span></li>' : '') +
      '</ul><p class="ticket__sum"><span>Total</span><span>' + money(ticket.total) + '</span></p><span class="ticket__stamp" aria-hidden="true">' + ART.mark() + '</span></div>' +
      '<p class="lead" style="margin-top:14px">On the bench. We start pulling when you are close.</p>' +
      '<p class="sheet__fine">This is a concept site: the ticket was not sent anywhere and nothing was charged.</p>';
    orderS.foot.innerHTML = '<button class="btn btn--ink" type="button" data-ticket-done>Start another order</button>';
  }

  function openLoc() { paintLoc(); locS.open(); }
  function openOrder() { paintOrder(); orderS.open(); }
  function goMenu() {
    var m = document.getElementById('menu');
    if (m) goTo(m); else location.href = 'index.html#menu';
  }
  /* "Order" buttons: pick a bench first if there is a choice and none was made, then the menu (or the order, if it has things in it) */
  function start() {
    if (count()) { openOrder(); return; }
    if (!state.picked && opens.length > 1) { afterPick = goMenu; openLoc(); return; }
    goMenu();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    if (!t) return;
    var b;
    if ((b = t.closest('[data-loc-pick]'))) {
      setLoc(b.getAttribute('data-loc-pick'));
      locS.close();
      if (afterPick) { var fn = afterPick; afterPick = null; setTimeout(fn, reduce() || testing ? 0 : 240); }
      return;
    }
    if (t.closest('[data-loc-open]')) { afterPick = null; openLoc(); return; }
    if (t.closest('[data-order-open]')) { openOrder(); return; }
    if (t.closest('[data-order-start]')) { start(); return; }
    if ((b = t.closest('[data-add]'))) { add({ id: b.getAttribute('data-add') }); return; }
    if ((b = t.closest('[data-mode]'))) { state.mode = b.getAttribute('data-mode'); state.when = 'asap'; emit('mode'); return; }
    if ((b = t.closest('[data-line-qty]'))) {
      var l = state.lines[+b.closest('[data-line]').getAttribute('data-line')];
      l.qty += +b.getAttribute('data-line-qty');
      if (l.qty < 1) state.lines.splice(state.lines.indexOf(l), 1);
      emit('lines');
      return;
    }
    if ((b = t.closest('[data-line-pull]'))) {
      var ln = state.lines[+b.closest('[data-line]').getAttribute('data-line')];
      ln.pull = +b.getAttribute('data-line-pull');
      /* two lines that are now the same bowl become one */
      var twin = state.lines.filter(function (x) { return x !== ln && keyOf(x) === keyOf(ln); })[0];
      if (twin) { twin.qty += ln.qty; state.lines.splice(state.lines.indexOf(ln), 1); }
      emit('lines');
      return;
    }
    if (t.closest('[data-place]')) { place(); return; }
    if (t.closest('[data-ticket-done]')) { ticket = null; orderS.close(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-when]')) { state.when = e.target.value; emit('when'); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('[data-notify]');
    if (!f) return;
    e.preventDefault();
    var input = f.querySelector('input'), L = D.locById[f.getAttribute('data-notify')];
    if (!input.value || !input.checkValidity()) { toast('That email does not look right.'); input.focus(); return; }
    input.value = '';
    toast('Noted. We will write when ' + L.name + ' opens. (Concept site: nothing was sent.)');
  });
  paintGlobals(false);

  /* motion setting */
  var mbs = $$('[data-motion-toggle]');
  function paintMotion() { mbs.forEach(function (mb) { mb.textContent = reduce() ? 'Full motion' : 'Reduce motion'; mb.setAttribute('aria-pressed', String(reduce())); }); }
  mbs.forEach(function (mb) { mb.addEventListener('click', function () {
    d.classList.toggle('reduce');
    try { localStorage.setItem('longhand.motion', reduce() ? 'reduce' : 'full'); } catch (e) {}
    if (reduce()) smoothOff(); else smoothOn();
    paintMotion();
    $$('.rv, .pt, .rv-clip').forEach(function (el) { el.classList.add('is-in'); });
    kick();
  }); });
  paintMotion();

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  root.LH_UI = {
    $$: $$, $: $, esc: esc, onScroll: onScroll, live: live, box: box, vh: function () { return vh; }, lastScroll: function () { return movedAt; }, toast: toast, watch: watch, reduce: reduce, kick: kick, clamp: clamp, lerp: lerp,
    goTo: goTo, testing: testing, money: money, lockWords: lockWords,
    rests: function (sec, at) { rests.push({ sec: sec, at: at.slice().sort(function (a, b) { return a - b; }) }); },
    settle: function () { return settle(true); }, step: step,
    setNavTone: function (fn) { navTone = fn; kick(); },
    order: {
      state: state, loc: loc, add: add, setLoc: setLoc, setPull: setPull, count: count, benchName: benchName, modesText: modesText, notifyForm: notifyForm,
      on: function (fn) { listeners.push(fn); }, open: openOrder, pick: openLoc, start: start,
    },
  };
})(window);
