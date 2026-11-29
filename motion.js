/* ════════════════════════════════════════════════
   WATEEN — MOTION LAYER
   Studio-style scroll choreography in the spirit of the
   award sites the brand referenced (vonder.ai, ccopadel,
   jeppesen.dev): inertial smooth scroll, masked line
   reveals, words that fill in as you read, images that
   unclip, a pinned horizontal rail, magnetic buttons, a
   soft cursor and a scroll-velocity marquee.
   Everything is progressive: without GSAP, or with
   reduced motion, the page is simply static and visible.
   ════════════════════════════════════════════════ */
(function () {
  'use strict';
  var html = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var desktop = window.matchMedia('(min-width: 901px)').matches;

  function boot() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    if (!gsap || !ST || reduce) { html.classList.add('m-off'); return; }
    gsap.registerPlugin(ST);
    html.classList.add('m-on');

    /* ── inertial smooth scroll (mouse/trackpad only; phones keep native) ── */
    var lenis = null;
    if (window.Lenis && fine) {
      lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
      // inner scrollers (cart, menu, search, accordions) scroll themselves
      document.querySelectorAll('.drawer, .cartd, [id*="cart"], [id*="search"], [class*="modal"], [class*="drawer"]').forEach(function (el) { el.setAttribute('data-lenis-prevent', ''); });
      // pause while a drawer/modal has locked the page
      new MutationObserver(function () {
        if (document.body.style.overflow === 'hidden') lenis.stop(); else lenis.start();
      }).observe(document.body, { attributes: true, attributeFilter: ['style'] });
      // in-page anchors glide
      document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        var t = document.querySelector(a.getAttribute('href'));
        if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -90 }); }
      });
      window.wmLenis = lenis;
    }

    /* ── scroll progress hairline ── */
    var bar = document.createElement('div');
    bar.className = 'mprog'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    /* ── hero: unclip on load, then shrink into a framed card as you leave ── */
    var hero = document.querySelector('.ohero');
    if (hero) {
      var frame = hero.querySelector('.ohero__frame'), img = hero.querySelector('.ohero__pic img');
      var tl = gsap.timeline({ delay: 0.15 });
      tl.fromTo(frame, { clipPath: 'inset(14% 10% 14% 10% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.6, ease: 'expo.inOut' })
        .fromTo(img, { scale: 1.28 }, { scale: 1, duration: 2.2, ease: 'expo.out' }, 0)
        .fromTo(hero.querySelectorAll('.ohero__cta > *'), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.1, ease: 'expo.out' }, 1.0)
        .fromTo(hero.querySelector('.ohero__shine'), { xPercent: -120 }, { xPercent: 220, duration: 1.6, ease: 'power2.inOut' }, 1.1);
      gsap.to(frame, { scale: 0.9, borderRadius: 28, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to(img, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* ── masked line rise: section titles + [data-m=lines] ── */
    function wrapLines(el) {
      if (el.dataset.mSplit) return;
      el.dataset.mSplit = '1';
      var kids = el.querySelectorAll(':scope > span');
      if (!kids.length) { el.innerHTML = '<span>' + el.innerHTML + '</span>'; kids = el.querySelectorAll(':scope > span'); }
      kids.forEach(function (k) {
        var m = document.createElement('span'); m.className = 'mline';
        k.parentNode.insertBefore(m, k); m.appendChild(k); k.classList.add('mline__in');
      });
    }
    gsap.utils.toArray('[data-m="lines"], .shead__title, .col__title, .story__title, .pd__name').forEach(function (el) {
      wrapLines(el);
      gsap.fromTo(el.querySelectorAll('.mline__in'), { yPercent: 115, rotate: 3 }, {
        yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.09, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    /* ── words fill in as you read (about statement) ── */
    gsap.utils.toArray('[data-m="words"]').forEach(function (el) {
      var walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (w) {
              if (!w) return;
              if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
              var s = document.createElement('span'); s.className = 'mword'; s.textContent = w; frag.appendChild(s);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1) walk(n);
        });
      };
      walk(el);
      gsap.fromTo(el.querySelectorAll('.mword'), { opacity: 0.12 }, {
        opacity: 1, stagger: 0.05, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 }
      });
    });

    /* ── fade / rise ── */
    gsap.utils.toArray('[data-m="fade"], .shead__eyebrow, .shead__sub, .col__sub, .story__text').forEach(function (el) {
      gsap.fromTo(el, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    gsap.utils.toArray('[data-m="rise"]').forEach(function (el, i) {
      gsap.fromTo(el, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 1.2, delay: (i % 4) * 0.08, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });

    /* ── product cards rise in waves ── */
    function cards() {
      ST.batch('.card:not([data-m-done]), .wlCard:not([data-m-done])', {
        start: 'top 94%', once: true,
        onEnter: function (b) {
          b.forEach(function (c) { c.setAttribute('data-m-done', ''); });
          gsap.fromTo(b, { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.08, ease: 'expo.out', overwrite: true });
        }
      });
    }
    cards();

    /* ── images unclip (category tiles, story video, banners) ── */
    gsap.utils.toArray('.cats .tile, .story__player, .pd__gallery, .cat-hero, .brhero').forEach(function (el) {
      gsap.fromTo(el, { clipPath: 'inset(12% 8% 12% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
      var im = el.querySelector('img, video');
      if (im && desktop) gsap.fromTo(im, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* ── watch spotlight: pinned horizontal travel on desktop ── */
    var spot = document.querySelector('.wspot');
    var track = spot && spot.querySelector('.wspot__track');
    if (track && desktop) {
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth + 64); };
      gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: spot, start: 'top top', end: function () { return '+=' + dist(); }, pin: spot.querySelector('.wspot__pin'), scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 }
      });
      gsap.utils.toArray('.wcard__img img').forEach(function (im) {
        gsap.fromTo(im, { rotate: -8, scale: 0.9 }, { rotate: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: spot, start: 'top top', end: function () { return '+=' + dist(); }, scrub: true } });
      });
    }

    /* ── best sellers: pinned sideways travel + velocity skew ── */
    var bx = document.querySelector('.bx');
    var bxTrack = bx && bx.querySelector('.bx__track');
    if (bxTrack) {
      var nowEl = document.getElementById('bxNow'), allEl = document.getElementById('bxAll'), barEl = document.getElementById('bxBar');
      var pad = function (n) { return String(n).padStart(2, '0'); };
      var setProg = function (p) {
        var n = bxTrack.querySelectorAll('.card').length || 1;
        if (allEl) allEl.textContent = pad(n);
        if (nowEl) nowEl.textContent = pad(Math.min(n, 1 + Math.round(p * (n - 1))));
        if (barEl) barEl.style.transform = 'scaleX(' + Math.max(0.04, p) + ')';
      };
      setProg(0);
      if (desktop) {
        var bxDist = function () { return Math.max(0, bxTrack.scrollWidth - window.innerWidth); };
        var skew = gsap.quickTo(bxTrack, 'skewX', { duration: 0.5, ease: 'power3.out' });
        gsap.to(bxTrack, {
          x: function () { return -bxDist(); }, ease: 'none',
          scrollTrigger: {
            trigger: bx, start: 'top top', end: function () { return '+=' + Math.max(1, bxDist()); },
            pin: true, scrub: 0.9, invalidateOnRefresh: true, anticipatePin: 1,
            onUpdate: function (self) {
              setProg(self.progress);
              skew(gsap.utils.clamp(-6, 6, self.getVelocity() / -300));
            },
            onLeave: function () { skew(0); }, onLeaveBack: function () { skew(0); }
          }
        });
        // each bottle drifts inside its frame as the rail travels
        gsap.utils.toArray('.bx .card__media img').forEach(function (im) {
          gsap.fromTo(im, { xPercent: 8 }, { xPercent: -8, ease: 'none', scrollTrigger: { trigger: bx, start: 'top top', end: function () { return '+=' + Math.max(1, bxDist()); }, scrub: true, invalidateOnRefresh: true } });
        });
      } else {
        var rail = bx.querySelector('.bx__rail');
        rail.addEventListener('scroll', function () {
          var m = rail.scrollWidth - rail.clientWidth; setProg(m > 0 ? rail.scrollLeft / m : 0);
        }, { passive: true });
      }
    }

    /* ── brand marquee: smooth inertial loop, draggable, clickable ── */
    var mq = document.querySelector('[data-m="marquee"]');
    if (mq) {
      mq.classList.add('is-gsap');
      var vp = mq.parentNode, x = 0, vel = 0, boost = 0, dir = -1, hover = false, drag = null, moved = 0, last = performance.now();
      var BASE = 42; // px per second
      var half = function () { return mq.scrollWidth / 2 || 1; };
      ST.create({ onUpdate: function (self) {
        dir = self.direction > 0 ? -1 : 1;
        boost = Math.min(900, Math.abs(self.getVelocity()) * 0.35);
      } });
      vp.addEventListener('pointerenter', function () { hover = true; });
      vp.addEventListener('pointerleave', function () { hover = false; });
      vp.addEventListener('pointerdown', function (e) {
        drag = { x: e.clientX, t: performance.now(), px: e.clientX }; moved = 0; vel = 0;
        vp.classList.add('is-drag');
      });
      window.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.px, now = performance.now();
        x += dx; moved += Math.abs(dx);
        vel = dx / Math.max(1, now - drag.t) * 1000;
        drag.px = e.clientX; drag.t = now;
        if (moved > 6) vp.setPointerCapture && e.pointerId !== undefined && vp.hasPointerCapture && !vp.hasPointerCapture(e.pointerId) && vp.setPointerCapture(e.pointerId);
      });
      var end = function () { if (!drag) return; drag = null; vp.classList.remove('is-drag'); if (vel) dir = vel < 0 ? -1 : 1; };
      window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      vp.addEventListener('click', function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
      mq.querySelectorAll('img').forEach(function (im) { im.draggable = false; });
      mq.querySelectorAll('a').forEach(function (a) { a.addEventListener('dragstart', function (e) { e.preventDefault(); }); });
      var cur = BASE * dir;
      (function tick(now) {
        var dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!drag) {
          var target = dir * (hover ? BASE * 0.25 : BASE + boost);
          if (Math.abs(vel) > 1) { cur = vel; vel *= Math.pow(0.04, dt); }
          else { vel = 0; cur += (target - cur) * (1 - Math.pow(0.02, dt)); }
          boost *= Math.pow(0.08, dt);
          x += cur * dt;
        }
        var h = half();
        x = ((x % h) - h) % h;
        mq.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
        requestAnimationFrame(tick);
      })(last);
    }

    /* ── product page: tilting bottle + staggered info ── */
    var pdMain = document.querySelector('.pd__main');
    if (pdMain) {
      var pdImg = function () { return pdMain.querySelector('img'); };
      if (fine) {
        pdMain.addEventListener('pointermove', function (e) {
          var r = pdMain.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5, im = pdImg();
          if (im) im.style.transform = 'rotateY(' + (dx * 14).toFixed(2) + 'deg) rotateX(' + (-dy * 10).toFixed(2) + 'deg) scale(1.04)';
        });
        pdMain.addEventListener('pointerleave', function () { var im = pdImg(); if (im) im.style.transform = ''; });
      }
      var info = document.querySelector('.pd__info');
      if (info) gsap.from(info.children, { y: 26, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.07, delay: 0.15, clearProps: 'transform,opacity' });
      gsap.utils.toArray('.pd__aboutCol, .pd__details, .pd__detailsTable tr').forEach(function (el, i) {
        gsap.from(el, { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', delay: (i % 6) * 0.05,
          scrollTrigger: { trigger: el, start: 'top 90%', once: true }, clearProps: 'transform,opacity' });
      });
    }

    /* ── magnetic buttons + soft cursor (mouse only) ── */
    if (fine) {
      gsap.utils.toArray('[data-magnetic], .btn, .ghost, .btabs__b, .nav__icon').forEach(function (el) {
        var xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
        var yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
        el.addEventListener('pointermove', function (e) {
          var r = el.getBoundingClientRect();
          xTo((e.clientX - r.left - r.width / 2) * 0.25);
          yTo((e.clientY - r.top - r.height / 2) * 0.35);
        });
        el.addEventListener('pointerleave', function () { xTo(0); yTo(0); });
      });

      var cur = document.createElement('div');
      cur.className = 'mcur'; cur.innerHTML = '<span class="mcur__dot"></span><span class="mcur__ring"><em>VIEW</em></span>';
      document.body.appendChild(cur);
      var dot = cur.firstChild, ring = cur.lastChild;
      var dx = gsap.quickTo(dot, 'x', { duration: 0.12 }), dy = gsap.quickTo(dot, 'y', { duration: 0.12 });
      var rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });
      window.addEventListener('pointermove', function (e) { cur.classList.add('is-on'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
      document.addEventListener('pointerleave', function () { cur.classList.remove('is-on'); });
      document.addEventListener('pointerover', function (e) {
        var media = e.target.closest('.card__media, .wcard, .tile, .qres');
        var link = e.target.closest('a, button, input, select, textarea, label');
        cur.classList.toggle('is-view', !!media);
        cur.classList.toggle('is-link', !media && !!link);
      });
    }

    window.wmMotionRefresh = function () { cards(); ST.refresh(); };
    // late content (catalog grids, images) changes heights: re-measure
    window.addEventListener('load', function () { ST.refresh(); });
    var mo = null;
    new MutationObserver(function () { clearTimeout(mo); mo = setTimeout(function () { cards(); }, 200); })
      .observe(document.body, { childList: true, subtree: true });
  }

  // GSAP comes in with `defer` just before this file; data-driven grids
  // render after the catalog resolves, so start once both are ready
  var go = function () { (window.__dataReady || Promise.resolve()).then(function () { setTimeout(boot, 0); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
