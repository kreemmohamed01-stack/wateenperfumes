/* Slider snapping goes on only after the page has loaded (or on the first
   touch), never during the first paint — see html.snap-on in hero.css. */
(function () {
  var root = document.documentElement;
  function on() { root.classList.add('snap-on'); }
  if (document.readyState === 'complete') setTimeout(on, 300);
  else window.addEventListener('load', function () { setTimeout(on, 300); });
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, on, { once: true, passive: true });
  });
})();

/* ════════════════════════════════════════════════
   WATEEN PERFUMES — HERO INTERACTIONS
   ════════════════════════════════════════════════ */

(function () {
  'use strict';

  const nav        = document.getElementById('nav');
  const burger     = document.getElementById('burger');
  const drawer     = document.getElementById('drawer');
  const drawerClose= document.getElementById('drawerClose');
  const hero       = document.getElementById('hero');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ─────────── shared scroll lock ───────────
     the mobile drawer, cart drawer, and search modal can all be triggered
     independently and can end up open at the same time (e.g. open the
     drawer, then search from inside it). Each used to set
     body.style.overflow directly, so closing whichever one closed last
     unlocked scrolling even while another was still open. This tracks how
     many things currently want scroll locked and only releases it once
     none do. */
  let scrollLockCount = 0;
  function lockScroll() {
    scrollLockCount++;
    document.body.style.overflow = 'hidden';
  }
  function unlockScroll() {
    scrollLockCount = Math.max(0, scrollLockCount - 1);
    if (scrollLockCount === 0) document.body.style.overflow = '';
  }
  // The cart drawer and search modal live in a separate IIFE further down
  // this file and call these by bare name, which threw "lockScroll is not
  // defined" and left the page scrollable behind them. Share the same
  // counter rather than giving those a second, competing implementation —
  // the whole point of the count is that it spans every overlay.
  window.__lockScroll = lockScroll;
  window.__unlockScroll = unlockScroll;


  /* ─────────── NAV: glass on scroll + hide/reveal ───────────
     category/product pages have no hero for the nav to float over —
     their nav is always small, fixed and plain white (see category.css /
     product.css), so none of this scroll-driven state applies there. */

  const isPlainNavPage = document.body.classList.contains('cat-page') ||
                         document.body.classList.contains('product-page');

  const STICK_AT  = 40;   // px before the nav detaches and turns to glass
  const HIDE_AT   = 260;  // px before hide-on-scroll-down kicks in

  let lastY  = window.scrollY;
  let ticking = false;
  let scrollEndTimer = null;

  function onScroll() {
    const y = window.scrollY;

    nav.classList.toggle('is-stuck', y > STICK_AT);

    // only hide once we're well past the hero top, and never while the drawer is open
    if (y > HIDE_AT && y > lastY && !drawer.classList.contains('is-open')) {
      nav.classList.add('is-hidden');
    } else {
      nav.classList.remove('is-hidden');
    }

    lastY = y;
    ticking = false;

    // momentum scrolling can end mid-"down" gesture with no further event to
    // correct the nav's state, leaving it stuck hidden — so once scrolling
    // has actually stopped, always bring it back.
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(() => {
      nav.classList.remove('is-hidden');
    }, 160);
  }

  if (isPlainNavPage) {
    // never let scrolling touch the nav's classes on these pages
    nav.classList.remove('is-stuck', 'is-hidden');
  } else {
    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(onScroll);
        ticking = true;
      }
    }, { passive: true });

    onScroll();
  }


  /* ─────────── MOBILE DRAWER ─────────── */

  function openDrawer() {
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    burger.setAttribute('aria-expanded', 'true');
    lockScroll();
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    burger.setAttribute('aria-expanded', 'false');
    unlockScroll();
  }

  burger.addEventListener('click', openDrawer);
  drawerClose.addEventListener('click', closeDrawer);

  // click the dimmed backdrop (anything outside the panel) to close
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) closeDrawer();
  });

  drawer.querySelectorAll('.drawer__links a').forEach((link) => {
    link.addEventListener('click', closeDrawer);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
  });


  /* ─────────── HERO PARALLAX (pointer, desktop only) ─────────── */
  /* category pages have no #hero section, so all of this is skipped there */

  if (hero) {
    const bgWrap = hero.querySelector('.hero__bg');
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (bgWrap && canHover && !reduceMotion) {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;

      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width  - 0.5) * -18; // max 18px drift
        ty = ((e.clientY - r.top)  / r.height - 0.5) * -12;
        if (!raf) raf = requestAnimationFrame(loop);
      });

      hero.addEventListener('pointerleave', () => {
        tx = 0; ty = 0;
        if (!raf) raf = requestAnimationFrame(loop);
      });

      function loop() {
        cx += (tx - cx) * 0.07;
        cy += (ty - cy) * 0.07;
        // the wrapper carries the parallax; the img keeps its own ken-burns
        bgWrap.style.setProperty('--px', cx.toFixed(2) + 'px');
        bgWrap.style.setProperty('--py', cy.toFixed(2) + 'px');

        if (Math.abs(tx - cx) > 0.1 || Math.abs(ty - cy) > 0.1) {
          raf = requestAnimationFrame(loop);
        } else {
          raf = null;
        }
      }
    }


    /* ─────────── HERO SCROLL FADE ─────────── */

    const content = hero.querySelector('.hero__content');

    if (content && !reduceMotion) {
      let cTicking = false;

      window.addEventListener('scroll', () => {
        if (cTicking) return;
        cTicking = true;

        requestAnimationFrame(() => {
          const y = window.scrollY;
          const h = hero.offsetHeight;
          const p = Math.min(y / (h * 0.75), 1);

          content.style.opacity   = String(1 - p);
          content.style.transform = `translateY(${p * 46}px)`;
          cTicking = false;
        });
      }, { passive: true });
    }
  }

})();


/* ════════════════════════════════════════════════
   SECTIONS — reveal, price roll, rails, video
   ════════════════════════════════════════════════ */

(function () {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ─────────── scroll reveal ─────────── */

  const revealEls = document.querySelectorAll('.reveal');

  // number each section's direct content blocks so they ease in one by one
  revealEls.forEach((sec) => {
    const wrap = sec.querySelector(':scope > .wrap');
    const kids = wrap ? wrap.children : sec.children;
    let i = 0;
    Array.prototype.forEach.call(kids, (kid) => {
      if (kid.hasAttribute('style') && kid.style.getPropertyValue('--d')) return;
      kid.style.setProperty('--i', i++);
    });
  });

  if (!('IntersectionObserver' in window) || reduce) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    revealEls.forEach((el) => io.observe(el));
  }


  /* ─────────── page-load entrance (category / product / shop / wishlist) ───────────
     these pages have no hero of their own to carry a load-in, so every
     section marked .pageIn settles in slowly, one after another, right
     after the page opens — not tied to scrolling since it's above the fold. */

  const pageInEls = document.querySelectorAll('.pageIn');
  pageInEls.forEach((el, i) => el.style.setProperty('--i', i));

  if (pageInEls.length) {
    if (reduce) {
      pageInEls.forEach((el) => el.classList.add('is-in'));
    } else {
      // a real, deliberate pause — not just "next frame" — so the opacity:0
      // start state is actually visible for a beat before easing in
      setTimeout(() => {
        pageInEls.forEach((el) => el.classList.add('is-in'));
      }, 200);
    }
  }


  /* ─────────── prices ───────────
     Prices are written straight in as their real value — no spinning
     counter, so a screenshot can never catch a wrong or zero price. */

  function runRoll(el) {
    const target = parseInt(el.dataset.value, 10);
    if (isNaN(target)) return;
    el.dataset.rolled = '1';
    el.textContent = target.toLocaleString('en-US');
  }
  document.querySelectorAll('.roll').forEach(runRoll);
  window.__wireRolls = function (root) {
    (root || document).querySelectorAll('.roll').forEach(runRoll);
  };


  /* ─────────── size chips ─────────── */

  document.querySelectorAll('.sizes').forEach((group) => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.size');
      if (!btn) return;
      group.querySelectorAll('.size').forEach((b) => b.classList.remove('is-on'));
      btn.classList.add('is-on');
    });
  });


  /* ─────────── wishlist toggle ─────────── */

  document.querySelectorAll('.wish').forEach((btn) => {
    btn.addEventListener('click', () => btn.classList.toggle('is-on'));
  });


  /* ─────────── collection rails ───────────
     one quiet hint per row: click it to nudge the row forward, and it
     fades away once there's nothing left to scroll to. */

  document.querySelectorAll('.col__rail').forEach((rail) => {
    const track = rail.querySelector('.col__track');
    const hint = rail.querySelector('.col__hint');
    if (!track) return;

    const step = () => {
      const item = track.querySelector('.mini');
      if (!item) return track.clientWidth * 0.8;
      const gap = parseFloat(getComputedStyle(track).gap) || 20;
      return (item.getBoundingClientRect().width + gap) * 2;
    };

    if (hint) {
      hint.addEventListener('click', () => {
        const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
        track.scrollBy({ left: atEnd ? -track.scrollWidth : step(), behavior: 'smooth' });
      });

      const syncHint = () => {
        const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
        hint.classList.toggle('is-done', atEnd);
      };
      track.addEventListener('scroll', () => requestAnimationFrame(syncHint), { passive: true });
      syncHint();
    }
  });


  /* ─────────── reviews carousel ─────────── */

  const revTrack = document.getElementById('revTrack');
  const revDots  = document.getElementById('revDots');

  if (revTrack && revDots) {
    const prev = document.querySelector('.revrail__nav--prev');
    const next = document.querySelector('.revrail__nav--next');
    const cards = Array.from(revTrack.querySelectorAll('.revcard'));

    // one dot per "page" — how many cards are visible at once decides that
    function perPage() {
      const first = cards[0];
      if (!first) return 1;
      const w = first.getBoundingClientRect().width;
      const gap = parseFloat(getComputedStyle(revTrack).gap) || 0;
      return Math.max(Math.round(revTrack.clientWidth / (w + gap)), 1);
    }

    let pages = 1;

    function buildDots() {
      pages = Math.max(Math.ceil(cards.length / perPage()), 1);
      revDots.innerHTML = '';
      for (let i = 0; i < pages; i++) {
        const dot = document.createElement('i');
        dot.addEventListener('click', () => {
          const first = cards[0];
          const w = first ? first.getBoundingClientRect().width : revTrack.clientWidth;
          const gap = parseFloat(getComputedStyle(revTrack).gap) || 0;
          revTrack.scrollTo({ left: i * perPage() * (w + gap), behavior: 'smooth' });
        });
        revDots.appendChild(dot);
      }
      syncDots();
    }

    function syncDots() {
      const max = revTrack.scrollWidth - revTrack.clientWidth;
      const p = max > 0 ? revTrack.scrollLeft / max : 0;
      const idx = Math.min(Math.round(p * (pages - 1)), pages - 1);
      Array.from(revDots.children).forEach((d, i) => d.classList.toggle('is-on', i === idx));
    }

    function step() {
      const first = cards[0];
      if (!first) return revTrack.clientWidth * 0.9;
      const gap = parseFloat(getComputedStyle(revTrack).gap) || 0;
      return (first.getBoundingClientRect().width + gap) * perPage();
    }

    if (prev) prev.addEventListener('click', () => revTrack.scrollBy({ left: -step(), behavior: 'smooth' }));
    if (next) next.addEventListener('click', () => revTrack.scrollBy({ left: step(), behavior: 'smooth' }));

    revTrack.addEventListener('scroll', () => requestAnimationFrame(syncDots), { passive: true });
    window.addEventListener('resize', buildDots);
    buildDots();
  }


  /* ─────────── brand rail + progress ─────────── */

  const brandRail = document.getElementById('brandRail');
  const brandBar = document.getElementById('brandBar');
  const brandCount = document.getElementById('brandCount');

  if (brandRail) {
    const prev = document.querySelector('.rail__nav--prev');
    const next = document.querySelector('.rail__nav--next');

    const step = () => {
      const chip = brandRail.querySelector('.brandchip');
      return chip ? chip.getBoundingClientRect().width * 2 : brandRail.clientWidth * 0.5;
    };

    if (prev) prev.addEventListener('click', () => brandRail.scrollBy({ left: -step(), behavior: 'smooth' }));
    if (next) next.addEventListener('click', () => brandRail.scrollBy({ left: step(), behavior: 'smooth' }));

    const total = brandRail.querySelectorAll('.brandchip').length;

    function sync() {
      const max = brandRail.scrollWidth - brandRail.clientWidth;
      const p = max > 0 ? brandRail.scrollLeft / max : 0;

      if (brandBar) {
        // the bar is 24% wide and slides across the remaining 76%
        brandBar.style.transform = `translateX(${p * (100 / 0.24 - 100)}%)`;
      }
      if (brandCount) {
        const per = Math.max(Math.round(brandRail.clientWidth / (brandRail.scrollWidth / total)), 1);
        const pages = Math.max(total - per + 1, 1);
        const idx = Math.min(Math.round(p * (pages - 1)) + 1, pages);
        brandCount.textContent = String(idx).padStart(2, '0');
      }
    }

    brandRail.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }


  /* ─────────── story video ───────────
     Plays by itself on loop (muted, as autoplay policies require).
     The button toggles sound; WATCH THE STORY scrolls to it and unmutes. */

  const player = document.querySelector('.story__player');
  const video = document.getElementById('storyVideo');
  const soundBtn = document.getElementById('soundBtn');
  const watchBtn = document.getElementById('watchBtn');

  if (video && player) {
    player.classList.add('is-playing');

    // some browsers ignore the attribute until a script asks
    const tryPlay = () => {
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    };
    // plays by itself from the start, like it always did; retry on the
    // first touch/scroll for phones that refuse autoplay until an interaction
    video.muted = true;
    tryPlay();
    ['touchstart', 'scroll', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, function once() { if (video.paused) tryPlay(); window.removeEventListener(ev, once); }, { passive: true });
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && video.paused) tryPlay(); });

    function setSound(on) {
      video.muted = !on;
      player.classList.toggle('is-loud', on);
      if (soundBtn) {
        soundBtn.setAttribute('aria-pressed', String(on));
        soundBtn.setAttribute('aria-label', on ? 'Mute video' : 'Unmute video');
      }
    }

    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        setSound(video.muted);
        tryPlay();
      });
    }

    if (watchBtn) {
      watchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        player.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => { setSound(true); tryPlay(); }, 500);
      });
    }
  }

})();


/* ════════════════════════════════════════════════
   CART DRAWER + SEARCH MODAL
   (shared across every page — index & category pages alike)
   ════════════════════════════════════════════════ */

// This is the one IIFE in this file that actually reads window.CATALOG, so
// it's the only one that needs to wait for site-data.js's window.__dataReady
// first. That promise never rejects and always settles (site-data.js has its
// own timeout fallback), so this always runs — on a slow/flaky connection it
// just starts a little later, rather than the cart/wishlist/search/best-
// sellers grid it defines going dark the way it did the last time this ran
// conditionally on a fetch succeeding. site-data.js loads immediately before
// this script tag, so __dataReady is guaranteed to already exist here.
(window.__dataReady || Promise.resolve()).then(function () {
  'use strict';

  // shared catalog — defined in catalog.js, loaded before this file
  var CATALOG = (typeof window !== 'undefined' && window.CATALOG) || [];

  var fmt = function (n) { return n.toLocaleString('en-US'); };

  /* ---------- homepage best-sellers grid: rendered live from CATALOG,
     never hand-authored, so price/name/image can never drift from the
     real product data in the database ---------- */
  (function renderBestSellers() {
    var grid = document.getElementById('bestSellersGrid');
    if (!grid) return;
    function pick(tab) {
      var inTab = function (p) { return tab === 'all' || p.cat === tab || (p.extraCats || []).indexOf(tab) !== -1; };
      var perfume = function (p) { return p.cat !== 'watches' && p.cat !== 'accessories'; };
      var pool = CATALOG.filter(function (p) { return inTab(p) && (tab !== 'all' || perfume(p)); });
      var score = function (p) { return (p.bestSeller ? 1e6 : 0) + (p.featured ? 1e5 : 0) + (Number(p.stock) > 0 ? 1e4 : 0) + (Number(p.reviews) || 0); };
      return pool.slice().sort(function (a, b) { return score(b) - score(a); }).slice(0, 8);
    }
    function cardHtml(p, i) {
      var onSale = p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price);
      var isLow = !!p.isLowStock;
      var cornerBadge = isLow
        ? '<span class="card__badge card__badge--low" style="left:auto;right:10px;top:auto;bottom:10px">' + t('LOW STOCK') + '</span>'
        : (onSale ? '<span class="card__badge card__badge--sale" style="top:auto;bottom:10px">' + t('SALE') + '</span>' : '');
      var priceHtml = onSale
        ? '<span class="card__priceNow">' + t('EGP') + ' <span class="roll" data-value="' + p.price + '">0</span></span><span class="card__priceWas">' + t('EGP') + ' ' + Number(p.compareAtPrice).toLocaleString('en-US') + '</span>'
        : t('EGP') + ' <span class="roll" data-value="' + p.price + '">0</span>';
      return (
        '<article class="card" style="--d:' + (i % 4) + '" data-id="' + p.id + '">' +
          '<div class="card__media">' +
            '' +
            cornerBadge +
            '<img src="' + wmThumb(p.img) + '"' + wmSrcset(p.img) + ' sizes="(max-width:700px) 46vw, (max-width:1180px) 30vw, 340px" alt="' + pName(p) + '" loading="lazy">' +
          '</div>' +
          '<p class="card__brand">' + pBrand(p) + '</p>' +
          '<h3 class="card__name">' + pName(p) + '</h3>' +
          '<p class="card__type">' + t(p.type) + '</p>' +
          '<p class="card__price' + (onSale ? ' card__price--sale' : '') + '">' + priceHtml + '</p>' +
          '<div class="card__buy">' +
            '<button class="add">' +
              '<span class="add__fill"></span>' +
              '<span class="add__label">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">' +
                  '<path d="M4.5 7.5h15l-1.2 12.2a1.6 1.6 0 0 1-1.6 1.4H7.3a1.6 1.6 0 0 1-1.6-1.4L4.5 7.5Z" stroke-linejoin="round"/>' +
                  '<path d="M8.8 10V6.6a3.2 3.2 0 0 1 6.4 0V10" stroke-linecap="round"/>' +
                '</svg>' + t('ADD TO CART') + '</span>' +
            '</button>' +
            '<button class="wish" aria-label="Add to wishlist">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">' +
                '<path d="M12 20.4 4.6 13a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9A4.6 4.6 0 0 1 19.4 13Z" stroke-linejoin="round"/>' +
              '</svg>' +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }
    window.wmCardHtml = cardHtml;
    window.wmRenderBest = function (tab) {
      grid.innerHTML = pick(tab || 'all').map(cardHtml).join('');
      if (window.__wireRolls) window.__wireRolls(grid);
    };
    grid.innerHTML = pick('all').map(cardHtml).join('');
    // these .roll spans were injected after hero.js's own roll-animation
    // setup took its one-time querySelectorAll snapshot, so they'd never
    // animate (or even show their real number) without this
    if (window.__wireRolls) window.__wireRolls(grid);
  })();

  /* ---------- cart state (persisted so checkout.html can read it) ---------- */

  var CART_KEY = 'wateen_cart';

  var cart = (function () {          // [{ id, qty }]
    try {
      var saved = JSON.parse(localStorage.getItem(CART_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch (e) { return []; }       // private mode / blocked storage
  })();

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
  }

  function findProduct(id) {
    for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
    return null;
  }

  // Meta Pixel payload for one product — content id is the DB id, matching
  // what the server reports on Purchase (see server/lib/meta-capi.js)
  function metaProductData(p, qty) {
    qty = qty || 1;
    var cid = String(p.dbId || p.id);
    return {
      content_ids: [cid], content_type: 'product', content_name: p.name,
      content_category: p.cat || undefined,
      contents: [{ id: cid, quantity: qty }],
      value: (Number(p.price) || 0) * qty, currency: 'EGP'
    };
  }

  /* ---------- stock guard: the cart never holds more than what's left ---------- */
  function stockLeft(p) {
    if (!p || p.stock === undefined || p.stock === null) return Infinity;
    return Math.max(0, Number(p.stock) || 0);
  }
  function isAr() { return window.LANG === 'ar'; }
  function stockMsg(p, left) {
    var n = p ? pName(p) : '';
    if (left <= 0) return isAr() ? ('«' + n + '» نفد من المخزون') : ('"' + n + '" is out of stock');
    return isAr() ? ('متبقي ' + left + ' فقط من «' + n + '» — دي آخر كمية') : ('Only ' + left + ' left of "' + n + '" — that is the last of it');
  }
  var toastTimer = null;
  function stockToast(msg) {
    var el = document.getElementById('wmStockToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'wmStockToast'; el.className = 'wmToast'; el.setAttribute('role', 'alert');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 3600);
  }
  window.wmStockToast = stockToast;

  // drop sold-out lines and trim quantities above what's left; returns a
  // message for whatever changed so the shopper is told before checkout
  function reconcileCart() {
    var notes = [];
    cart = cart.filter(function (line) {
      var p = findProduct(line.id);
      if (!p) return true;
      var left = stockLeft(p);
      if (left <= 0) { notes.push(stockMsg(p, 0) + (isAr() ? ' واتشال من السلة' : ' and was removed from your cart')); return false; }
      if (line.qty > left) { line.qty = left; notes.push(stockMsg(p, left)); }
      return true;
    });
    return notes;
  }

  function addToCart(id, qty) {
    qty = qty || 1;
    var line = null;
    for (var i = 0; i < cart.length; i++) if (cart[i].id === id) line = cart[i];
    var p0 = findProduct(id);
    var left = stockLeft(p0);
    var have = line ? line.qty : 0;
    if (left <= 0) { stockToast(stockMsg(p0, 0)); return false; }
    if (have + qty > left) {
      stockToast(stockMsg(p0, left));
      if (have >= left) return false;
      qty = left - have;
    }
    if (line) line.qty += qty;
    else cart.push({ id: id, qty: qty });
    renderCart();
    var added = findProduct(id);
    if (added && window.wmTrack) window.wmTrack('AddToCart', metaProductData(added, qty));
    return true;
  }

  function setQty(id, qty) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id) {
        var lim = stockLeft(findProduct(id));
        if (qty > lim) { stockToast(stockMsg(findProduct(id), lim)); qty = lim; }
        if (qty <= 0) cart.splice(i, 1);
        else cart[i].qty = qty;
        break;
      }
    }
    renderCart();
  }

  function removeFromCart(id) {
    cart = cart.filter(function (l) { return l.id !== id; });
    renderCart();
  }

  var FREE_SHIP_AT = 1000;
  var SHIP_FEE = 90;

  function renderCart() {
    saveCart();   // every mutation routes through here, so this is the one hook

    var itemsEl = document.getElementById('cartItems');
    var emptyEl = document.getElementById('cartEmpty');
    var footEl  = document.getElementById('cartFoot');
    if (!itemsEl) return;

    var subtotal = 0, count = 0;
    cart.forEach(function (line) {
      var p = findProduct(line.id);
      if (p) { subtotal += p.price * line.qty; count += line.qty; }
    });

    // badges
    ['cartCount', 'cartCountMob', 'drawerCartCount'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(count);
    });
    var headCount = document.getElementById('cartHeadCount');
    if (headCount) headCount.textContent = '(' + count + ')';

    if (count === 0) {
      itemsEl.innerHTML = '';
      itemsEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      if (footEl) footEl.hidden = true;
      var shipBlock = document.querySelector('.cartd__ship');
      if (shipBlock) shipBlock.hidden = true;
      return;
    }

    itemsEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;
    if (footEl) footEl.hidden = false;
    var shipBlockOn = document.querySelector('.cartd__ship');
    if (shipBlockOn) shipBlockOn.hidden = true;   // no free-shipping threshold (see below)

    itemsEl.innerHTML = cart.map(function (line) {
      var p = findProduct(line.id);
      if (!p) return '';
      return (
        '<div class="cartd__item" data-id="' + p.id + '">' +
          '<div class="cartd__itemImg"><img src="' + wmThumb(p.img) + '" alt="' + pName(p) + '"></div>' +
          '<div class="cartd__itemInfo">' +
            '<b>' + pBrand(p) + '</b>' +
            '<i>' + pName(p) + '</i>' +
            '<i>' + t(p.type) + ' &middot; ' + t(p.size) + '</i>' +
            '<div class="cartd__qty">' +
              '<button type="button" data-act="dec" aria-label="Decrease quantity">&minus;</button>' +
              '<span>' + line.qty + '</span>' +
              '<button type="button" data-act="inc" aria-label="Increase quantity">+</button>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<button class="cartd__itemRemove" data-act="remove" aria-label="Remove item">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/></svg>' +
            '</button>' +
            '<span class="cartd__itemPrice">' + fmt(p.price * line.qty) + ' ' + t('EGP') + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    // Shipping follows the same rules as checkout and the server (orders.js):
    // a flat fee by governorate, watches free when that's switched on. There is
    // no free-shipping threshold there, so the drawer no longer promises one
    // (it used to say "You've unlocked free shipping!" over 1,000 EGP and then
    // checkout charged shipping anyway). The governorate isn't known yet, so
    // the fee is shown as "calculated at checkout" unless the cart is all
    // watches and watches ship free.
    var S = window.SITE_SETTINGS || {};
    var watchesFree = S.watchesFreeShipping !== false;
    var allWatches = cart.length > 0 && cart.every(function (l) {
      var p = findProduct(l.id);
      return p && (p.cat === 'watches' || (p.extraCats || []).indexOf('watches') !== -1);
    });
    var shipping = (allWatches && watchesFree) ? 0 : null;   // null = depends on governorate
    var shipBlockEl = document.querySelector('.cartd__ship');
    if (shipBlockEl) shipBlockEl.hidden = true;

    var subEl = document.getElementById('cartSubtotal');
    var feeEl = document.getElementById('cartShippingFee');
    var totalEl = document.getElementById('cartTotal');
    if (subEl) subEl.textContent = fmt(subtotal) + ' ' + t('EGP');
    var shipText = function () { return shipping === 0 ? t('FREE') : t('Calculated at checkout'); };
    if (feeEl) feeEl.textContent = shipText();
    var discount = 0;
    if (cartPromo) {
      discount = cartPromo.discount || 0;
      if (cartPromo.freeShipping) shipping = 0;
      if (feeEl) feeEl.textContent = shipText();
    }
    var discEl = document.getElementById('cartDiscount');
    if (discEl) {
      discEl.hidden = !discount;
      discEl.querySelector('b').textContent = '-' + fmt(discount) + ' ' + t('EGP');
    }
    if (totalEl) totalEl.textContent = fmt(Math.max(0, subtotal - discount) + (shipping || 0)) + ' ' + t('EGP') + (shipping === null ? ' + ' + t('shipping') : '');

    // the discount was worked out for the old cart — check the code again
    var sig = JSON.stringify(cart);
    if (cartPromo && sig !== promoCartSig) { promoCartSig = sig; applyPromo(cartPromo.code, true); }
  }

  /* ---------- discount code in the cart drawer ----------
     The "Add a discount code" button used to have no handler at all. It now
     opens a small field, checks the code with the same endpoint checkout
     uses, and remembers it (PROMO_KEY) so checkout applies it automatically. */
  var PROMO_KEY = 'wateen_promo';
  var cartPromo = null;      // { code, discount, freeShipping, label }
  var promoCartSig = null;

  function cartSubtotal() {
    return cart.reduce(function (s, l) { var p = findProduct(l.id); return s + (p ? p.price * l.qty : 0); }, 0);
  }

  function promoMsg(text, ok) {
    var m = document.getElementById('cartPromoMsg');
    if (!m) return;
    m.textContent = text || '';
    m.style.color = ok ? '#3c7a3c' : '#b23b3b';
  }

  function applyPromo(code, silent) {
    code = (code || '').trim().toUpperCase();
    if (!code) { promoMsg(t('Enter a code first.')); return; }
    var productIds = cart.map(function (l) { var p = findProduct(l.id); return p ? p.dbId : null; }).filter(Boolean);
    fetch('/api/public/coupons/validate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code, subtotal: cartSubtotal(), productIds: productIds })
    })
      .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, data: d }; }); })
      .then(function (r) {
        if (!r.ok) {
          cartPromo = null;
          try { localStorage.removeItem(PROMO_KEY); } catch (e) {}
          promoMsg(r.data.error || t('That code is not valid.'));
        } else {
          cartPromo = { code: r.data.code, discount: r.data.discount, freeShipping: r.data.freeShipping, label: r.data.label };
          try { localStorage.setItem(PROMO_KEY, cartPromo.code); } catch (e) {}
          if (!silent) promoMsg(cartPromo.code + ' ' + t('applied —') + ' ' + cartPromo.label + '.', true);
        }
        promoCartSig = JSON.stringify(cart);
        renderCart();
      })
      .catch(function () { if (!silent) promoMsg(t('Could not check that code — try again.')); });
  }

  (function wirePromo() {
    var btn = document.querySelector('.cartd__promo');
    if (!btn) return;

    var box = document.createElement('div');
    box.hidden = true;
    box.style.cssText = 'margin:8px 0 12px';
    box.innerHTML =
      '<div style="display:flex;gap:8px">' +
        '<input id="cartPromoInput" type="text" autocomplete="off" placeholder="' + t('Enter code') + '" ' +
          'style="flex:1;min-width:0;padding:10px 12px;border:1px solid rgba(0,0,0,.2);background:transparent;font:inherit;text-transform:uppercase">' +
        '<button type="button" id="cartPromoApply" style="padding:10px 16px;border:0;background:#1a1a1a;color:#fff;font:inherit;cursor:pointer">' + t('APPLY') + '</button>' +
      '</div>' +
      '<em id="cartPromoMsg" style="display:block;margin-top:6px;font-size:12px;font-style:normal"></em>';
    btn.parentNode.insertBefore(box, btn.nextSibling);

    var input = box.querySelector('#cartPromoInput');
    btn.addEventListener('click', function () {
      box.hidden = !box.hidden;
      if (!box.hidden) input.focus();
    });
    box.querySelector('#cartPromoApply').addEventListener('click', function () { applyPromo(input.value); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyPromo(input.value); } });

    // discount line above the total
    var totals = document.querySelector('.cartd__totals');
    if (totals) {
      var p = document.createElement('p');
      p.id = 'cartDiscount';
      p.hidden = true;
      p.innerHTML = '<span>' + t('Discount') + '</span><b>0</b>';
      totals.appendChild(p);
    }

    var saved = null;
    try { saved = localStorage.getItem(PROMO_KEY); } catch (e) {}
    if (saved && cart.length) { input.value = saved; applyPromo(saved, true); }
  })();

  var itemsRoot = document.getElementById('cartItems');
  if (itemsRoot) {
    itemsRoot.addEventListener('click', function (e) {
      var row = e.target.closest('.cartd__item');
      if (!row) return;
      var id = row.getAttribute('data-id');
      var line = null;
      for (var i = 0; i < cart.length; i++) if (cart[i].id === id) line = cart[i];
      if (!line) return;

      var act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'inc') setQty(id, line.qty + 1);
      else if (act.dataset.act === 'dec') setQty(id, line.qty - 1);
      else if (act.dataset.act === 'remove') removeFromCart(id);
    });
  }

  /* ---------- cart drawer open/close ---------- */

  var cartDrawer = document.getElementById('cartDrawer');
  var cartClose  = document.getElementById('cartClose');

  function openCart() {
    if (!cartDrawer) return;
    cartDrawer.classList.add('is-open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    window.__lockScroll();
  }
  function closeCart() {
    if (!cartDrawer) return;
    cartDrawer.classList.remove('is-open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    window.__unlockScroll();
  }

  ['cartBtn', 'cartBtnMob', 'drawerCartBtn'].forEach(function (id) {
    var btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', function (e) {
      e.preventDefault();
      openCart();
    });
  });
  if (cartClose) cartClose.addEventListener('click', closeCart);
  if (cartDrawer) cartDrawer.addEventListener('click', function (e) { if (e.target === cartDrawer) closeCart(); });

  var cartEmptyShop = document.getElementById('cartEmptyShop');
  var cartContinue  = document.getElementById('cartContinue');
  if (cartEmptyShop) cartEmptyShop.addEventListener('click', closeCart);
  if (cartContinue) cartContinue.addEventListener('click', closeCart);

  // the cart is already saved on every change, so checkout just needs the trip
  var cartCheckout = document.getElementById('cartCheckout');
  if (cartCheckout) cartCheckout.addEventListener('click', function () {
    if (!cart.length) return;
    saveCart();
    window.location.href = 'checkout.html';
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (cartDrawer && cartDrawer.classList.contains('is-open')) closeCart();
  });

  // wire every "ADD TO CART" button on the page (best-sellers grid, category
  // grids, product page, and any grid built later by a page's own script,
  // like shop.html's filtered results) into the shared cart — delegated on
  // document so it also catches buttons injected after this script runs
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.add');
    if (!btn) return;

    // a card that carries an id directly (shop.html, wishlist.html) skips
    // the name lookup entirely
    var directId = btn.dataset.add;
    var qty = Math.max(1, parseInt(btn.dataset.qty || '1', 10) || 1);
    if (btn.disabled || btn.classList.contains('is-soldout')) { e.preventDefault(); return; }
    if (directId) { if (!addToCart(directId, qty)) return; flyToCart(btn); if (btn.dataset.then === 'checkout') setTimeout(function () { location.href = 'checkout.html'; }, 650); return; }

    var card = btn.closest('.card, .pd__info, .wlCard');
    var nameEl = card ? card.querySelector('.card__name, .pd__name') : null;
    var name = nameEl ? nameEl.textContent.trim() : null;
    // cards show the Arabic name when the site is in Arabic, so match on
    // either language rather than only the English name
    var product = name ? CATALOG.filter(function (p) {
      return p.name === name || p.nameAr === name;
    })[0] : null;
    if (!product || !addToCart(product.id, 1)) return;
    flyToCart(btn);
  });

  /* ─────────── add-to-cart: the product flies into the bag ───────────
     The drawer no longer pops open on every add — the photo lifts off the
     card, spins in 3D along an arc into the cart icon, the icon bounces and
     its count pops. The drawer only opens when the cart icon is tapped. */
  function visibleCartIcon() {
    var ids = ['cartBtn', 'cartBtnMob'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && el.getClientRects().length && el.getBoundingClientRect().width) return el;
    }
    return null;
  }

  function bumpCart(icon) {
    if (!icon) return;
    icon.classList.remove('is-bump'); void icon.offsetWidth; icon.classList.add('is-bump');
    setTimeout(function () { icon.classList.remove('is-bump'); }, 700);
    var plus = document.createElement('span');
    plus.className = 'cartPlus'; plus.textContent = '+1';
    icon.appendChild(plus);
    setTimeout(function () { if (plus.parentNode) plus.parentNode.removeChild(plus); }, 900);
  }

  function addedFeedback(btn) {
    if (!btn || btn.classList.contains('is-added')) return;
    var label = btn.querySelector('.add__label') || btn;
    var was = label.innerHTML;
    btn.classList.add('is-added');
    label.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12.5l4.2 4.2L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>' + t('ADDED');
    setTimeout(function () { label.innerHTML = was; btn.classList.remove('is-added'); }, 1500);
  }

  function flyToCart(btn) {
    addedFeedback(btn);
    var navEl = document.getElementById('nav');
    if (navEl) navEl.classList.remove('is-hidden');      // make sure the bag is on screen
    var icon = visibleCartIcon();
    var holder = btn && btn.closest('.card, .pd__info, .wlCard, .pd, main');
    var img = null;
    if (btn && (btn.closest('.pd__info') || btn.closest('.pd__sticky'))) img = document.getElementById('pdMainImg');
    if (!img && holder) img = holder.querySelector('.card__media img, .wlCard img, img');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!icon || !img || reduce || !img.animate) { bumpCart(icon); return; }

    var from = img.getBoundingClientRect();
    var to = icon.getBoundingClientRect();
    if (!from.width) { bumpCart(icon); return; }
    var size = Math.min(from.width, from.height, 260);
    var sx = from.left + from.width / 2, sy = from.top + from.height / 2;
    var ex = to.left + to.width / 2, ey = to.top + to.height / 2;
    var dx = ex - sx, dy = ey - sy;
    var lift = Math.min(160, Math.abs(dx) * 0.35 + 90);   // how high the arc rises

    var stage = document.createElement('div');
    stage.className = 'flyStage';
    stage.style.cssText = 'left:' + (sx - size / 2) + 'px;top:' + (sy - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px';
    var ghost = img.cloneNode(false);
    ghost.removeAttribute('id'); ghost.removeAttribute('loading'); ghost.removeAttribute('srcset');
    ghost.src = img.currentSrc || img.src;
    ghost.className = 'flyItem';
    var shadow = document.createElement('span'); shadow.className = 'flyGlow';
    stage.appendChild(shadow); stage.appendChild(ghost);
    document.body.appendChild(stage);

    var D = 950;
    // position: lift up, then arc into the bag
    stage.animate([
      { transform: 'translate(0,0)', offset: 0 },
      { transform: 'translate(' + dx * 0.12 + 'px,' + (-lift * 0.55) + 'px)', offset: 0.22 },
      { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.35 - lift) + 'px)', offset: 0.55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px)', offset: 1 }
    ], { duration: D, easing: 'cubic-bezier(.55,.06,.35,1)', fill: 'forwards' });
    // the product itself: tilts toward you, spins in 3D and shrinks into the bag
    ghost.animate([
      { transform: 'perspective(700px) rotateX(0deg) rotateY(0deg) scale(1)', opacity: 1, filter: 'drop-shadow(0 10px 14px rgba(40,28,16,.25))', offset: 0 },
      { transform: 'perspective(700px) rotateX(14deg) rotateY(-28deg) scale(1.08)', opacity: 1, filter: 'drop-shadow(0 30px 30px rgba(40,28,16,.35))', offset: 0.22 },
      { transform: 'perspective(700px) rotateX(8deg) rotateY(200deg) scale(.55)', opacity: 1, offset: 0.62 },
      { transform: 'perspective(700px) rotateX(0deg) rotateY(360deg) scale(.08)', opacity: .2, filter: 'drop-shadow(0 2px 3px rgba(40,28,16,.2))', offset: 1 }
    ], { duration: D, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
    shadow.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: .9, transform: 'scale(1.1)', offset: .25 }, { opacity: 0, transform: 'scale(.2)' }],
      { duration: D, easing: 'ease-out', fill: 'forwards' });

    setTimeout(function () {
      bumpCart(icon);
      if (stage.parentNode) stage.parentNode.removeChild(stage);
    }, D - 40);
  }
  window.flyToCart = flyToCart;

  // a returning shopper whose saved cart holds something that has since sold
  // out (or dropped below their quantity) is told right away and the cart fixed
  var stockNotes = reconcileCart();
  renderCart();
  if (stockNotes.length) setTimeout(function () { stockToast(stockNotes.join(' · ')); }, 600);

  // sold-out products: mark every card on the page and lock its add button
  function markSoldOut() {
    document.querySelectorAll('.card, .wlCard').forEach(function (card) {
      if (card.dataset.soChecked) return;
      card.dataset.soChecked = '1';
      var id = card.getAttribute('data-id');
      if (!id) {
        var a = card.querySelector('a[href*="id="]');
        var m = a && /[?&]id=([^&#]+)/.exec(a.getAttribute('href'));
        if (m) id = decodeURIComponent(m[1]);
      }
      var p = id ? findProduct(id) : null;
      if (!p) {
        var nm = card.querySelector('.card__name');
        var txt = nm && nm.textContent.trim();
        if (txt) p = CATALOG.filter(function (x) { return x.name === txt || x.nameAr === txt; })[0] || null;
      }
      if (!p || stockLeft(p) > 0) return;
      card.classList.add('is-soldout');
      var media = card.querySelector('.card__media') || card;
      if (!media.querySelector('.card__badge--out')) {
        var b = document.createElement('span');
        b.className = 'card__badge card__badge--out'; b.textContent = t('Out of Stock');
        media.appendChild(b);
      }
      card.querySelectorAll('.add').forEach(function (btn) {
        btn.classList.add('is-soldout'); btn.disabled = true;
        var l = btn.querySelector('.add__label'); if (l) l.textContent = t('Out of Stock');
      });
    });
  }
  markSoldOut();
  if ('MutationObserver' in window) {
    var soTimer = null;
    new MutationObserver(function () { clearTimeout(soTimer); soTimer = setTimeout(markSoldOut, 150); })
      .observe(document.body, { childList: true, subtree: true });
  }

  // The cart lives in localStorage, but this page keeps its own in-memory
  // copy. When the browser restores a page from the back/forward cache (or
  // another tab changes the cart), that copy is stale — the drawer showed
  // "your cart is empty" for a cart that had items, and the next add would
  // overwrite the saved cart with the stale one. Re-read it whenever the
  // page is shown again or the saved cart changes elsewhere.
  function reloadCart() {
    try {
      var saved = JSON.parse(localStorage.getItem(CART_KEY));
      cart = Array.isArray(saved) ? saved : [];
    } catch (e) { return; }
    reconcileCart();
    renderCart();
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) reloadCart(); });
  window.addEventListener('storage', function (e) { if (e.key === CART_KEY) reloadCart(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) reloadCart(); });


  /* ─────────── make every product card/rail-item open its product page ───────────
     matched by name against the shared catalog, so this works on the
     best-sellers grid, every category grid, and the collection rails —
     without disturbing the size/wishlist/add-to-cart controls inside a card. */

  function slugify(text) {
    return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  // matches on the English or Arabic name, since which one is on screen
  // depends on the active language
  function findByName(name) {
    if (!name) return null;
    var clean = name.trim().toLowerCase();
    for (var i = 0; i < CATALOG.length; i++) {
      if (CATALOG[i].name.toLowerCase() === clean) return CATALOG[i];
      if (CATALOG[i].nameAr && CATALOG[i].nameAr.trim() === name.trim()) return CATALOG[i];
    }
    // loose match for rail links whose text carries extra words ("Shuhrah EDP")
    for (var j = 0; j < CATALOG.length; j++) {
      if (clean.indexOf(CATALOG[j].name.toLowerCase()) !== -1) return CATALOG[j];
    }
    return null;
  }

  // don't hijack a click that started on one of the card's own controls
  var STOP_SELECTOR = '.add, .wish, .card__wish, .pd__wish, .size, .sizes, .card__buy';

  document.querySelectorAll('.card').forEach(function (card) {
    if (card.closest('.pd__related')) return; // related cards already link per-item (built in product.html)
    var nameEl = card.querySelector('.card__name');
    var product = nameEl ? findByName(nameEl.textContent) : null;
    if (!product) return;

    card.classList.add('is-clickable');
    card.addEventListener('click', function (e) {
      if (e.target.closest(STOP_SELECTOR)) return;
      window.location.href = 'product.html?id=' + product.id;
    });
  });

  document.querySelectorAll('.mini').forEach(function (mini) {
    var nameEl = mini.querySelector('em');
    var product = nameEl ? findByName(nameEl.textContent) : null;
    if (!product) return;
    mini.setAttribute('href', 'product.html?id=' + product.id);
    // the brand/name/price printed in this rail card is hand-authored
    // English markup — always override with the product's real live data
    // (in whichever language is active) so it can never drift from what
    // the category page / checkout actually charges, and reads correctly
    // when the site is switched to Arabic
    var brandEl = mini.querySelector('b');
    if (brandEl) brandEl.textContent = pBrand(product);
    nameEl.textContent = pName(product);
    var priceEl = mini.querySelector('i');
    if (priceEl) priceEl.textContent = t('EGP') + ' ' + Number(product.price).toLocaleString('en-US');
  });


  /* ─────────── wishlist (persisted in localStorage — shared across every page) ─────────── */

  var WISH_KEY = 'wateen_wishlist';

  function getWishlist() {
    try {
      var raw = window.localStorage.getItem(WISH_KEY);
      var ids = raw ? JSON.parse(raw) : [];
      return Array.isArray(ids) ? ids : [];
    } catch (e) { return []; }
  }
  function saveWishlist(ids) {
    try { window.localStorage.setItem(WISH_KEY, JSON.stringify(ids)); } catch (e) {}
  }
  function isWished(id) { return getWishlist().indexOf(id) !== -1; }
  function toggleWishlist(id) {
    var ids = getWishlist();
    var i = ids.indexOf(id);
    if (i === -1) ids.push(id); else ids.splice(i, 1);
    saveWishlist(ids);
    syncWishCount();
    var wished = i === -1 ? findProduct(id) : null;
    if (wished && window.wmTrack) window.wmTrack('AddToWishlist', metaProductData(wished, 1));
    return i === -1; // true = now wished
  }

  function syncWishCount() {
    var n = getWishlist().length;
    ['wishCount', 'wishCountMob', 'drawerWishCount'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(n);
    });
  }

  // resolve the product behind a wish button the same way .add buttons do —
  // by the name printed on its card — then flip the persisted heart state
  document.querySelectorAll('.wish, .card__wish, .pd__wish').forEach(function (btn) {
    var card = btn.closest('.card, .pd__info');
    var nameEl = card ? card.querySelector('.card__name, .pd__name') : null;
    var name = nameEl ? nameEl.textContent.trim() : null;
    var product = name ? findByName(name) : null;

    if (product && isWished(product.id)) btn.classList.add('is-on');

    btn.addEventListener('click', function (e) {
      e.stopPropagation(); // never trigger the card's own "open product" click
      if (!product) { btn.classList.toggle('is-on'); syncWishCount(); return; }
      var nowOn = toggleWishlist(product.id);
      btn.classList.toggle('is-on', nowOn);
    });
  });

  syncWishCount();


  /* ═══════════════ SEARCH MODAL ═══════════════ */

  var searchModal = document.getElementById('searchModal');
  var searchInput = document.getElementById('searchInput');
  var searchResults = document.getElementById('searchResults');
  var searchClear = document.getElementById('searchClear');

  function openSearch() {
    if (!searchModal) return;
    searchModal.classList.add('is-open');
    searchModal.setAttribute('aria-hidden', 'false');
    window.__lockScroll();
    runSearch();
    setTimeout(function () { if (searchInput) searchInput.focus(); }, 250);
  }
  function closeSearch() {
    if (!searchModal) return;
    searchModal.classList.remove('is-open');
    searchModal.setAttribute('aria-hidden', 'true');
    window.__unlockScroll();
  }

  ['searchBtn', 'searchBtnMob'].forEach(function (id) {
    var btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); openSearch(); });
  });
  var searchClose = document.getElementById('searchClose');
  if (searchClose) searchClose.addEventListener('click', closeSearch);
  if (searchModal) searchModal.addEventListener('click', function (e) { if (e.target === searchModal) closeSearch(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (searchModal && searchModal.classList.contains('is-open')) closeSearch();
  });

  function renderResults(list) {
    if (!searchResults) return;
    if (list.length === 0) {
      searchResults.innerHTML = '<p class="searchm__empty">No products found. Try a different search.</p>';
      return;
    }
    searchResults.innerHTML =
      '<p class="searchm__resultsTitle">PRODUCTS (' + list.length + ')</p>' +
      list.map(function (p) {
        return (
          '<div class="searchm__row" data-id="' + p.id + '" style="cursor:pointer">' +
            '<div class="searchm__rowImg"><img src="' + wmThumb(p.img) + '" alt="' + pName(p) + '" loading="lazy" decoding="async"></div>' +
            '<div class="searchm__rowInfo">' +
              '<b>' + pBrand(p) + '</b>' +
              '<i>' + pName(p) + ' &middot; ' + t(p.type) + '</i>' +
              (false ? '<em>' + p.rating + ' (' + p.reviews + ')</em>' : '') +
            '</div>' +
            '<span class="searchm__rowPrice">' + fmt(p.price) + ' EGP</span>' +
            '<button class="searchm__rowAdd" data-id="' + p.id + '">ADD TO CART</button>' +
            '<button class="searchm__rowWish' + (isWished(p.id) ? ' is-on' : '') + '" data-wish="' + p.id + '" aria-label="Add to wishlist">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20.4 4.6 13a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9A4.6 4.6 0 0 1 19.4 13Z" stroke-linejoin="round"/></svg>' +
            '</button>' +
          '</div>'
        );
      }).join('');

    // clicking a result (but not its Add-to-cart/wishlist buttons) opens the product
    searchResults.querySelectorAll('.searchm__row').forEach(function (row) {
      row.addEventListener('click', function (e) {
        if (e.target.closest('.searchm__rowAdd, .searchm__rowWish')) return;
        window.location.href = 'product.html?id=' + row.dataset.id;
      });
    });
  }

  function runSearch() {
    var q = (searchInput && searchInput.value || '').trim().toLowerCase();
    if (searchClear) searchClear.hidden = q.length === 0;

    var list = CATALOG;
    if (q) {
      // rank so the product actually being searched for surfaces first:
      // an exact/near match on its own name outranks a match that only
      // hit on brand, category or scent family — those still show, just
      // lower, instead of mixing in at whatever order CATALOG happens to be
      list = CATALOG
        .map(function (p) {
          var name = (p.name || '').toLowerCase();
          var nameAr = (p.nameAr || '').toLowerCase();
          var rank;
          if (name === q || nameAr === q) rank = 0;
          else if (name.indexOf(q) === 0 || nameAr.indexOf(q) === 0) rank = 1;
          else if (name.indexOf(q) !== -1 || nameAr.indexOf(q) !== -1) rank = 2;
          else {
            var rest = [p.brand, p.cat, p.brandAr, p.family, p.type]
              .filter(Boolean).join(' ').toLowerCase();
            rank = rest.indexOf(q) !== -1 ? 3 : -1;
          }
          return { p: p, rank: rank };
        })
        .filter(function (r) { return r.rank !== -1; })
        .sort(function (a, b) { return a.rank - b.rank; })
        .map(function (r) { return r.p; });
    }
    renderResults(list);

    // report the search to Meta once the shopper stops typing, not per keystroke
    clearTimeout(searchTrackTimer);
    if (q.length >= 2 && window.wmTrack) {
      searchTrackTimer = setTimeout(function () {
        window.wmTrack('Search', { search_string: q, content_ids: list.slice(0, 10).map(function (p) { return String(p.dbId || p.id); }) });
      }, 1500);
    }
  }
  var searchTrackTimer = null;

  if (searchInput) searchInput.addEventListener('input', runSearch);
  if (searchClear) searchClear.addEventListener('click', function () {
    searchInput.value = '';
    runSearch();
    searchInput.focus();
  });

  if (searchResults) {
    searchResults.addEventListener('click', function (e) {
      var addBtn = e.target.closest('.searchm__rowAdd');
      if (addBtn) {
        addToCart(addBtn.dataset.id, 1);
        addBtn.textContent = t('ADDED ✓');
        setTimeout(function () { addBtn.textContent = t('ADD TO CART'); }, 1200);
        return;
      }
      var wishBtn = e.target.closest('.searchm__rowWish');
      if (wishBtn) {
        var nowOn = toggleWishlist(wishBtn.dataset.wish);
        wishBtn.classList.toggle('is-on', nowOn);
      }
    });
  }

  var searchTabs = document.querySelectorAll('.searchm__tabs button');
  searchTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      searchTabs.forEach(function (t) { t.classList.remove('is-active'); });
      tab.classList.add('is-active');
      // category/brand/product tabs all read from the same small catalog,
      // so for now every tab shows the matching product list
      runSearch();
    });
  });

});


/* ════════════════════════════════════════════════
   BACK BUTTON
   Every page but the homepage carries a .backBtn — it
   returns to wherever the visitor came from (real browser
   history), and only falls back to the homepage when
   there's nowhere to go back to (arrived via a direct link
   or a new tab).
   ════════════════════════════════════════════════ */

(function () {
  'use strict';

  document.querySelectorAll('.backBtn').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      // came from another page on this site within this tab — go back to it
      if (window.history.length > 1 && document.referrer.indexOf(window.location.origin) === 0) {
        e.preventDefault();
        window.history.back();
      }
      // otherwise let the href (index.html) do its normal thing
    });
  });
})();

/* home categories: reveal each tile as it scrolls in */
(function () {
  var tiles = document.querySelectorAll('.cats .tile');
  if (!tiles.length) return;
  if (!('IntersectionObserver' in window)) { tiles.forEach(function (t) { t.classList.add('is-in'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { threshold: 0.15 });
  tiles.forEach(function (t) { io.observe(t); });
})();
