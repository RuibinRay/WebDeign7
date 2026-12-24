/*
 * LONGHAND: one bowl.  bowl.html?b=clear
 *
 * Runs in two halves. The first half runs before common.js: it writes the page from js/data.js and names
 * the hero picture and the title for the page morph, so the first paint already has them. The second half
 * waits for DOMContentLoaded (common.js has loaded by then) and wires the options, the order button and
 * the 3D viewer.
 */
(function (root) {
  var D = root.LONGHAND, ART = root.LH_ART;
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var id = new URLSearchParams(location.search).get('b');
  var bowl = D.isBowl(id) ? D.byId[id] : D.bowls[0];
  id = bowl.id;
  document.title = bowl.name + ' · Longhand';

  /* the hero picture: the top-down photo (or its drawing) until the 3D bowl is ready */
  var poster = $('[data-poster]');
  poster.innerHTML = '<figure class="slot" data-shot="' + id + '-top" data-bare data-free style="aspect-ratio:1;width:100%;background:transparent;border-radius:50%" data-sizes="(max-width: 980px) 80vw, 44vw"></figure>';
  poster.style.viewTransitionName = 'pic-' + id;
  poster.style.viewTransitionClass = 'pic';

  $('[data-buy]').innerHTML =
    '<p class="label crumbs"><a href="index.html#menu">Menu</a><span>/</span><span>No. ' + bowl.no + '</span>' + (bowl.veg ? '<span>/</span><span>' + bowl.veg + '</span>' : '') + '</p>' +
    '<div><h1 class="h1 buy__name"><span data-name>' + esc(bowl.name) + '</span></h1><p class="cn buy__cn" lang="zh-Hans">' + bowl.cn + '</p></div>' +
    '<p class="lead"><b>' + esc(bowl.line) + '</b> ' + esc(bowl.text) + '</p>' +
    '<p class="buy__price"><b data-price></b><span class="label" data-price-note></span></p>' +
    '<fieldset class="opt"><legend class="label">The pull <span data-pull-said></span></legend><div class="opt__row" role="radiogroup" aria-label="Noodle width">' +
    D.pulls.map(function (p) { return '<button class="pill" type="button" role="radio" data-pull="' + p.n + '">' + esc(p.name) + ' <small>' + p.n + '</small></button>'; }).join('') + '</div></fieldset>' +
    '<fieldset class="opt"><legend class="label">Chili oil</legend><div class="opt__row" role="radiogroup" aria-label="Chili oil">' +
    D.heat.map(function (h, i) { return '<button class="pill" type="button" role="radio" data-heat="' + i + '">' + esc(h) + '</button>'; }).join('') + '</div></fieldset>' +
    '<fieldset class="opt"><legend class="label">Extras <span>The first refill of noodles is free: ask at the bench</span></legend><div class="opt__row">' +
    D.extras.map(function (x) { return '<button class="pill" type="button" aria-pressed="false" data-extra="' + x.id + '">' + esc(x.name) + ' <small>+ ' + D.money(x.price) + '</small></button>'; }).join('') + '</div></fieldset>' +
    '<div class="buy__add"><span class="qty" style="padding:5px"><button type="button" data-qty="-1" aria-label="One fewer">−</button><span data-qty-n aria-live="polite">1</span><button type="button" data-qty="1" aria-label="One more">+</button></span>' +
    '<button class="btn btn--chili btn--lg" type="button" data-buy-add></button></div>' +
    '<p class="buy__where"><i class="dot" data-loc-dot></i><span data-where></span><button type="button" data-loc-open>Change bench</button></p>';
  var nameEl = $('[data-name]');
  nameEl.style.viewTransitionName = 'name-' + id;
  nameEl.style.viewTransitionClass = 'name';

  $('[data-pics]').innerHTML =
    '<div class="rv-clip"><figure class="slot" data-shot="' + id + '-lift" data-sizes="(max-width: 980px) 92vw, 46vw"></figure></div>' +
    '<div class="rv-clip"><figure class="slot" data-shot="' + id + '-top" data-sizes="(max-width: 980px) 92vw, 46vw"></figure></div>';
  $('[data-others]').innerHTML = D.bowls.filter(function (b) { return b.id !== id; }).map(function (b) {
    return '<a class="other" href="bowl.html?b=' + b.id + '" data-morph="' + b.id + '"><figure class="slot" data-shot="' + b.id + '-top" data-bare data-free style="aspect-ratio:1" data-morph-part="pic" data-sizes="160px"></figure>' +
      '<b><span data-morph-part="name">' + esc(b.name) + '</span></b><span>' + esc(b.line) + '</span></a>';
  }).join('');

  /* ───── second half: needs common.js (the order, the toast) ───── */
  root.addEventListener('DOMContentLoaded', function () {
    var UI = root.LH_UI, O = UI.order, MEDIA = root.LH_MEDIA, money = UI.money;
    var cfg = { pull: O.state.pull || bowl.pull, heat: bowl.heat, extras: [], qty: 1 };
    var view = $('[data-view3d]'), canvas = $('[data-canvas]'), viewer = null, info = $('[data-pullinfo]');

    function paint() {
      var L = O.loc(), sold = D.soldAt(id, L), p = D.pullByN[cfg.pull];
      var each = cfg.extras.reduce(function (a, x) { return a + D.priceAt(x, L); }, D.priceAt(id, L));
      $('[data-price]').textContent = money(each);
      $('[data-price-note]').textContent = cfg.extras.length ? 'with extras' : 'any width, same price';
      $('[data-pull-said]').textContent = cfg.pull === bowl.pull ? 'The cook’s choice for this bowl' : 'The cook would pull this one ' + D.pullByN[bowl.pull].name.toLowerCase();
      UI.$$('[data-pull]').forEach(function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-pull') === cfg.pull)); });
      UI.$$('[data-heat]').forEach(function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-heat') === cfg.heat)); });
      UI.$$('[data-extra]').forEach(function (b) { b.setAttribute('aria-pressed', String(cfg.extras.indexOf(b.getAttribute('data-extra')) > -1)); });
      $('[data-qty-n]').textContent = cfg.qty;
      var add = $('[data-buy-add]');
      add.disabled = !sold;
      add.textContent = sold ? 'Add to order · ' + money(each * cfg.qty) : 'Not made at ' + L.name;
      $('[data-where]').textContent = sold
        ? 'Ordering from ' + O.benchName(L) + '. ' + D.statusOf(L).text + '.'
        : L.name + ' has no wok, so it does not make this bowl.';
      info.innerHTML =
        '<div><p class="label kicker">The pull you chose</p>' +
        '<p class="bp-pull__n" style="--w:' + (40 + cfg.pull * 13.8).toFixed(0) + '%"><b>' + p.strands + '</b><span class="label">strands</span></p>' +
        '<h2 class="h2" style="margin:18px 0 14px">' + esc(p.name) + ' <span class="cn" lang="zh-Hans" style="font-size:.62em;color:var(--wheat)">' + p.cn + '</span></h2>' +
        '<p class="lead">' + esc(p.note) + '</p>' +
        '<dl class="bp-pull__facts" style="margin-top:26px"><div><dt class="label">Pulls</dt><dd>' + p.n + ' of 8</dd></div><div><dt class="label">Width</dt><dd>' + esc(p.size) + '</dd></div><div><dt class="label">In the pot</dt><dd>' + p.secs + ' seconds</dd></div><div><dt class="label">Say it</dt><dd lang="zh-Latn">' + p.py + '</dd></div></dl></div>' +
        '<div class="bp-pull__pic"><figure class="slot" data-shot="nest-' + p.n + '" data-bare data-free style="aspect-ratio:1" data-sizes="(max-width: 980px) 70vw, 30vw"></figure></div>';
      MEDIA.all(info);
      if (viewer) viewer.setPull(cfg.pull);
    }

    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : e.target.parentElement, b;
      if (!t) return;
      if ((b = t.closest('[data-pull]'))) { cfg.pull = +b.getAttribute('data-pull'); paint(); }
      else if ((b = t.closest('[data-heat]'))) { cfg.heat = +b.getAttribute('data-heat'); paint(); }
      else if ((b = t.closest('[data-extra]'))) {
        var x = b.getAttribute('data-extra'), i = cfg.extras.indexOf(x);
        if (i > -1) cfg.extras.splice(i, 1); else cfg.extras.push(x);
        paint();
      } else if ((b = t.closest('[data-qty]'))) { cfg.qty = UI.clamp(cfg.qty + +b.getAttribute('data-qty'), 1, 12); paint(); }
      else if (t.closest('[data-buy-add]')) { if (O.add({ id: id, pull: cfg.pull, heat: cfg.heat, extras: cfg.extras, qty: cfg.qty })) { cfg.qty = 1; paint(); } }
      else if ((b = t.closest('[data-view]')) && viewer) {
        UI.$$('[data-view]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        viewer.setView(b.getAttribute('data-view'));
        if (UI.testing) viewer.settle();
      }
    });
    O.on(function (s, what) { if (what === 'loc') paint(); });
    paint();

    /* the 3D bowl: starts from above, like the picture it replaces, then tips up into a three-quarter view */
    var s = document.createElement('script');
    s.src = 'js/bowl3d.js';
    s.onload = function () {
      if (!root.LH3D || !root.LH3D.supported()) { view.classList.add('is-off'); return; }
      try {
        var shown = function () {
          view.classList.add('is-3d');
          setTimeout(function () { viewer.setView('turn'); if (!UI.reduce() && !UI.testing) viewer.spin(true); if (UI.testing) viewer.settle(); }, UI.reduce() || UI.testing ? 0 : 700);
        };
        viewer = root.LH3D.create(canvas, { now: UI.testing, onReady: shown, bowl: bowl, pull: cfg.pull, mode: 'viewer', view: 'top', still: UI.reduce() || UI.testing, fill: 0.82 });
        root.LH_VIEWER = viewer;
      } catch (e) { view.classList.add('is-off'); }
    };
    s.onerror = function () { view.classList.add('is-off'); };
    document.head.appendChild(s);
  });
})(window);
