/* ════════════════════════════════════════════════
   WATEEN — SCENT PYRAMID
   Turns a product's top / heart / base notes into an
   illustrated pyramid: every note gets a hand-drawn
   line icon on a tinted disc that matches its family.
   window.wmRenderNotes(notes, el) — called by product.html.
   ════════════════════════════════════════════════ */
(function () {
  'use strict';
  var S = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">';
  var E = '</svg>';
  // [regex, icon key, tint, ink]
  var MAP = [
    [/vanill/i, 'vanilla', '#f6ecd9', '#8a6a3c'],
    [/oud|agar/i, 'oud', '#efe3d6', '#5b3b27'],
    [/wood|cedar|sandal|vetiver|guaiac|birch|cypress|pine|patchouli|cashmeran/i, 'wood', '#ede4d8', '#6b4a32'],
    [/smok|incense|frankincense|olibanum|myrrh|resin|labdanum|benzoin|elemi/i, 'smoke', '#e9e5e1', '#5d5650'],
    [/amber|ambergris|ambrox/i, 'amber', '#f8e9d2', '#a0662a'],
    [/musk/i, 'musk', '#f1ece8', '#7c6e66'],
    [/tobacco/i, 'leaf', '#efe4d4', '#7a5430'],
    [/leather|suede|saffron/i, /saffron/i, '#f6e2d6', '#9a4a2c'],
    [/coffee|cacao|cocoa|chocolate|praline|caramel|toffee|honey|sugar|candy|tonka|almond|hazelnut|pistachio|milk|cream|marshmallow|date/i, 'sweet', '#f4e7dc', '#7d4f33'],
    [/cinnamon|nutmeg|clove|cardamom|pepper|ginger|spice|cumin|anise|coriander|caraway/i, 'spice', '#f6e1d3', '#9b4f2a'],
    [/rose/i, 'rose', '#f7e1e3', '#a2485a'],
    [/jasmin|tuberose|orange blossom|neroli|gardenia|lily|ylang|magnolia|freesia|peony|iris|orris|violet|lavender|heliotrope|mimosa|osmanthus|flower|floral|geranium|lotus|orchid/i, 'flower', '#f4e6ee', '#8c4d6e'],
    [/lemon|bergamot|orange|mandarin|grapefruit|lime|citrus|yuzu|tangerine|citron|neroli/i, 'citrus', '#f8f0d4', '#a07a1c'],
    [/apple|pear|peach|plum|berry|cherry|raspberry|strawberry|blackcurrant|cassis|pineapple|mango|coconut|fig|lychee|melon|apricot|fruit|pomegranate|grape|quince|passion/i, 'fruit', '#f8e4dc', '#a2503a'],
    [/sea|marine|aquatic|water|ozon|salt|rain|calone/i, 'water', '#e3eef2', '#3f6f80'],
    [/mint|basil|sage|rosemary|thyme|herb|tea|green|grass|leaf|ivy|artemisia|tarragon|fern|bamboo|galbanum|aromatic/i, 'leaf', '#e6eee0', '#4f6b3e']
  ];
  var ICON = {
    vanilla: S + '<path d="M14 40c6-10 12-22 20-32"/><path d="M16 38c7-9 13-20 20-30" opacity=".5"/><path d="M30 14c4 1 6 4 6 8-4 0-7-3-6-8z"/><path d="M26 20c4 0 7 3 7 7-4 0-7-3-7-7z"/>' + E,
    oud: S + '<path d="M10 36l8-22 6 4 4-8 10 6-6 24z"/><path d="M18 14l4 22M28 10l2 26" opacity=".55"/>' + E,
    wood: S + '<ellipse cx="24" cy="24" rx="14" ry="14"/><ellipse cx="24" cy="24" rx="9" ry="9" opacity=".7"/><ellipse cx="24" cy="24" rx="4" ry="4" opacity=".5"/><path d="M24 10v6" opacity=".5"/>' + E,
    smoke: S + '<path d="M24 40c-6-5 6-9 0-15s6-9 0-15"/><path d="M31 38c-4-4 4-7 0-11" opacity=".55"/><path d="M17 36c-3-3 3-6 0-9" opacity=".55"/>' + E,
    amber: S + '<path d="M24 8l12 9-4 18H16l-4-18z"/><path d="M24 8v27M12 17h24" opacity=".5"/><circle cx="20" cy="24" r="1.5" fill="currentColor"/>' + E,
    musk: S + '<circle cx="24" cy="24" r="5"/><circle cx="24" cy="24" r="11" opacity=".6"/><circle cx="24" cy="24" r="17" opacity=".3"/>' + E,
    saffron: S + '<path d="M24 40V22"/><path d="M24 22c-6-2-9-8-8-14 5 2 8 7 8 14zM24 22c6-2 9-8 8-14-5 2-8 7-8 14z"/><path d="M24 22l-3-8M24 22l3-8" opacity=".6"/>' + E,
    sweet: S + '<path d="M12 22h24v6a12 12 0 0 1-24 0z"/><path d="M36 24h3a4 4 0 0 1 0 8h-4"/><path d="M19 10c-2 3 2 5 0 8M26 10c-2 3 2 5 0 8" opacity=".6"/>' + E,
    spice: S + '<path d="M24 8l3 10 10 1-8 6 3 10-8-6-8 6 3-10-8-6 10-1z"/><circle cx="24" cy="24" r="2.5" opacity=".6"/>' + E,
    rose: S + '<path d="M24 18c3-4 9-2 8 4s-6 10-8 10-8-4-8-10 5-8 8-4z"/><path d="M24 18c-2 3-1 7 2 8M24 32v10M24 38c-4 0-7-3-8-6M24 36c3 0 6-2 7-5" opacity=".6"/>' + E,
    flower: S + '<circle cx="24" cy="22" r="3.5"/><path d="M24 18.5c-2-6 2-10 0-12-2 2 2 6 0 12zM27.5 22c6-2 10 2 12 0-2-2-6 2-12 0zM24 25.5c2 6-2 10 0 12 2-2-2-6 0-12zM20.5 22c-6 2-10-2-12 0 2 2 6-2 12 0z"/>' + E,
    citrus: S + '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="10" opacity=".55"/><path d="M24 14v20M14 24h20M17 17l14 14M31 17L17 31" opacity=".55"/>' + E,
    fruit: S + '<path d="M24 16c-8-4-15 3-13 12s8 14 13 11c5 3 11-2 13-11s-5-16-13-12z"/><path d="M24 16c0-4 2-7 5-8M24 14c-3-3-7-3-9-1 3 2 6 2 9 1z" opacity=".6"/>' + E,
    water: S + '<path d="M24 8c6 9 11 15 11 21a11 11 0 0 1-22 0c0-6 5-12 11-21z"/><path d="M19 30a5 5 0 0 0 5 5" opacity=".6"/>' + E,
    leaf: S + '<path d="M12 36C12 20 22 10 38 10c0 16-10 26-26 26z"/><path d="M12 36l18-18M20 28h-5M25 23v-6" opacity=".6"/>' + E
  };
  var pick = function (n) {
    for (var i = 0; i < MAP.length; i++) if (MAP[i][0].test(n)) {
      var key = typeof MAP[i][1] === 'string' ? MAP[i][1] : 'saffron';
      if (/leather|suede/i.test(n)) key = 'oud';
      return { icon: ICON[key], tint: MAP[i][2], ink: MAP[i][3] };
    }
    return { icon: ICON.musk, tint: '#f1ece8', ink: '#7c6e66' };
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  window.wmRenderNotes = function (notes, el, opts) {
    if (!el) return;
    opts = opts || {};
    var ar = opts.ar, tr = opts.tr || function (s) { return s; };
    var tiers = [
      ['top', ar ? 'الافتتاحية' : 'Top Notes', ar ? 'أول ما تشمّه — أول ١٥ دقيقة' : 'The first impression · 0–15 min'],
      ['heart', ar ? 'القلب' : 'Heart Notes', ar ? 'شخصية العطر — لساعات' : 'The character · 15 min – 3 h'],
      ['base', ar ? 'القاعدة' : 'Base Notes', ar ? 'الأثر اللي بيفضل' : 'The lasting trail · 3 h +']
    ];
    var html = tiers.filter(function (t) { return notes[t[0]]; }).map(function (t, ti) {
      var list = String(notes[t[0]]).split(/\s*[,،&]\s*|\s+and\s+/i).filter(Boolean);
      return '<div class="pyr__tier pyr__tier--' + t[0] + '" style="--t:' + ti + '">' +
        '<div class="pyr__head"><span class="pyr__n">0' + (ti + 1) + '</span><h3>' + t[1] + '</h3><p>' + t[2] + '</p></div>' +
        '<div class="pyr__notes">' + list.map(function (n, i) {
          var a = pick(n);
          return '<div class="pyr__note" style="--i:' + i + ';--tint:' + a.tint + ';--ink:' + a.ink + '">' +
            '<span class="pyr__ico">' + a.icon + '</span><span class="pyr__lbl">' + esc(tr(n)) + '</span></div>';
        }).join('') + '</div></div>';
    }).join('');
    el.innerHTML = html;
    el.closest('.pyr') && (el.closest('.pyr').hidden = !html);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
      }, { threshold: 0.25 });
      el.querySelectorAll('.pyr__tier').forEach(function (t) { io.observe(t); });
    } else el.querySelectorAll('.pyr__tier').forEach(function (t) { t.classList.add('is-in'); });
  };
})();
