/* ════════════════════════════════════════════════
   WATEEN — HOME PAGE SECTIONS
   Best-seller tabs, the watch spotlight rail, the
   "find your scent" quiz, the hero's copy-code button
   and the about-us counters. Everything reads the live
   catalog (window.CATALOG), so it never drifts from the
   dashboard.
   ════════════════════════════════════════════════ */
(window.__dataReady || Promise.resolve()).then(function () {
  'use strict';
  var CAT = window.CATALOG || [];
  var ar = window.LANG === 'ar';
  var tr = function (s) { return typeof window.t === 'function' ? window.t(s) : s; };
  var inStock = function (p) { return p.stock === undefined || p.stock === null || Number(p.stock) > 0; };
  var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
  var thumb = function (u) { return typeof window.wmThumb === 'function' ? window.wmThumb(u) : u; };
  var name = function (p) { return typeof window.pName === 'function' ? window.pName(p) : p.name; };
  var brand = function (p) { return typeof window.pBrand === 'function' ? window.pBrand(p) : p.brand; };

  /* ---------- hero: coupon code from the dashboard + copy ---------- */
  var c = window.FEATURED_COUPON;
  var codeEl = document.getElementById('oheroCode');
  if (codeEl && c && c.code) codeEl.textContent = c.code;
  document.querySelectorAll('[data-copy-code]').forEach(function (b) {
    b.addEventListener('click', function () {
      var code = codeEl ? codeEl.textContent : 'OFF10';
      try { navigator.clipboard.writeText(code); } catch (e) {}
      try { localStorage.setItem('wateen_promo', code); } catch (e) {}
      var l = b.querySelector('.ghost__label'), was = l.innerHTML;
      l.textContent = ar ? 'تم نسخ الكود ✓' : 'CODE COPIED ✓';
      setTimeout(function () { l.innerHTML = was; }, 1800);
    });
  });

  /* ---------- best sellers: tabs with a sliding ink line ---------- */
  var tabs = document.querySelector('.btabs');
  if (tabs && window.wmRenderBest) {
    var ink = tabs.querySelector('.btabs__ink');
    var moveInk = function (b) {
      if (!ink || !b) return;
      ink.style.width = b.offsetWidth + 'px';
      ink.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    };
    var grid = document.getElementById('bestSellersGrid');
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('.btabs__b');
      if (!b || b.classList.contains('is-on')) return;
      tabs.querySelectorAll('.btabs__b').forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
      moveInk(b);
      grid.classList.add('is-swapping');
      setTimeout(function () {
        window.wmRenderBest(b.dataset.tab);
        grid.classList.remove('is-swapping');
        grid.classList.add('is-in');
        if (window.wmMotionRefresh) window.wmMotionRefresh();
      }, 260);
    });
    requestAnimationFrame(function () { moveInk(tabs.querySelector('.is-on')); });
    window.addEventListener('resize', function () { moveInk(tabs.querySelector('.is-on')); });
  }

  /* ---------- watch spotlight ---------- */
  var rail = document.getElementById('watchRail');
  if (rail) {
    var watches = CAT.filter(function (p) { return p.cat === 'watches' && inStock(p); })
      .sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (Number(b.reviews) || 0) - (Number(a.reviews) || 0); })
      .slice(0, 10);
    rail.innerHTML = '<div class="wspot__track">' + watches.map(function (p, i) {
      return '<a class="wcard" href="product.html?id=' + encodeURIComponent(p.id) + '" style="--i:' + i + '">' +
        '<span class="wcard__n">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="wcard__img"><img src="' + thumb(p.img) + '" alt="' + name(p) + '" loading="lazy"></span>' +
        '<span class="wcard__meta"><b>' + brand(p) + '</b><i>' + name(p) + '</i><em>' + tr('EGP') + ' ' + fmt(p.price) + '</em></span>' +
        '<span class="wcard__ship">' + (ar ? 'شحن مجاني' : 'FREE SHIPPING') + '</span>' +
      '</a>';
    }).join('') +
    '<a class="wcard wcard--all" href="watches.html"><span>' + (ar ? 'كل الساعات' : 'VIEW ALL<br>WATCHES') + '</span><i>&rarr;</i></a></div>';
  }

  /* ---------- find your scent ---------- */
  var steps = document.getElementById('quizSteps');
  if (steps) {
    var answers = [];
    var bar = document.getElementById('quizBar');
    var MOODS = {
      woody: /wood|oud|incense|leather|smok/i,
      sweet: /gourmand|amber|vanilla|sweet|spic/i,
      fresh: /fresh|aromatic|citrus|aquatic|green|musk/i,
      floral: /floral|fruit|rose|powder/i
    };
    var show = function (n) {
      steps.querySelectorAll('.qstep').forEach(function (s) { s.classList.toggle('is-on', Number(s.dataset.step) === n); });
      if (bar) bar.style.width = (Math.min(n, 3) / 3 * 100) + '%';
    };
    var results = function () {
      var who = answers[0], mood = MOODS[answers[1]], range = answers[2].split('-').map(Number);
      var perfumes = CAT.filter(function (p) { return p.cat !== 'watches' && p.cat !== 'accessories' && inStock(p); });
      var score = function (p) {
        var s = 0;
        if (p.cat === who || (p.extraCats || []).indexOf(who) !== -1) s += 100;
        else if (p.cat === 'unisex') s += 40;
        if (mood.test((p.family || '') + ' ' + (p.tag || ''))) s += 60;
        var pr = Number(p.price);
        if (pr >= range[0] && pr < range[1]) s += 50;
        else s -= Math.min(40, Math.abs(pr - (pr < range[0] ? range[0] : range[1])) / 50);
        if (p.bestSeller) s += 12;
        s += Math.min(10, (Number(p.reviews) || 0) / 30);
        return s;
      };
      return perfumes.map(function (p) { return { p: p, s: score(p) }; })
        .sort(function (a, b) { return b.s - a.s; }).slice(0, 3).map(function (x) { return x.p; });
    };
    steps.addEventListener('click', function (e) {
      var opt = e.target.closest('.qstep__opts button');
      if (opt) {
        var step = Number(opt.closest('.qstep').dataset.step);
        answers[step] = opt.dataset.v;
        opt.classList.add('is-picked');
        setTimeout(function () {
          opt.classList.remove('is-picked');
          if (step < 2) { show(step + 1); return; }
          var box = document.getElementById('quizResults');
          box.innerHTML = results().map(function (p, i) {
            return '<a class="qres" href="product.html?id=' + encodeURIComponent(p.id) + '" style="--i:' + i + '">' +
              '<span class="qres__img"><img src="' + thumb(p.img) + '" alt="' + name(p) + '"></span>' +
              '<span class="qres__t"><b>' + brand(p) + '</b><i>' + name(p) + '</i><em>' + tr('EGP') + ' ' + fmt(p.price) + '</em></span>' +
            '</a>';
          }).join('');
          show(3);
        }, 220);
        return;
      }
      if (e.target.closest('#quizAgain')) { answers = []; show(0); }
    });
  }

  /* ---------- about: count up when seen ---------- */
  var counters = document.querySelectorAll('[data-count]');
  var run = function (el) {
    var to = Number(el.dataset.count), suf = el.dataset.suffix || '', t0 = null;
    var tick = function (ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / 1600), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(to * e) + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { io.observe(el); });
  } else counters.forEach(function (el) { el.textContent = el.dataset.count + (el.dataset.suffix || ''); });
});
