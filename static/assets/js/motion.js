/* ClutchX Motion · moteur des effets du site (mode d'emploi : site/MOTION.md, styles : assets/css/motion.css).
   Sans dépendance, sans style en ligne écrit dans le HTML (CSP « style-src 'self' ») : seules des propriétés CSS sont posées par le CSSOM.
   - prefers-reduced-motion (ou <html data-calme>) : aucun mouvement, tout est montré dans son état final.
   - Souris seulement (hover + pointer fine) : inclinaison, curseur, aimant, réaction des fonds.
   - Petits appareils ou mode économie de données : pas de canvas (braises), fonds simplifiés.
   - Tout ce qui tourne en continu s'arrête hors écran et quand l'onglet est caché.
   API : window.ClutchMotion = { joue(el), fond(el, variantes), init(racine) }. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, W = window;
  if (root.classList.contains('mx-pret')) return;

  var calme = matchMedia('(prefers-reduced-motion: reduce)').matches || root.hasAttribute('data-calme');
  var souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var cnx = navigator.connection || {};
  var leger = W.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4 || !!cnx.saveData;
  var kk = function () { return { douce: .55, forte: 1.45 }[root.getAttribute('data-intensite')] || 1; }; // intensité lue à chaque usage
  if (calme) root.classList.add('mx-calme');

  /* ── outils ── */
  var $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var pose = function (el, k, v) { el.style.setProperty(k, v); };
  var borne = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var sortie = function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); };
  var douce = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var lang = (root.lang || 'fr').slice(0, 2) === 'en' ? 'en-GB' : 'fr-FR';
  var SVG = 'http://www.w3.org/2000/svg';
  var svg = function (tag, attrs, parent) {
    var e = d.createElementNS(SVG, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  var nb = function (s) { return parseFloat(String(s).replace(/\s/g, '').replace(',', '.')) || 0; };
  var decs = function (s) { var m = String(s).match(/[.,](\d+)/); return m ? m[1].length : 0; };
  var fmt = function (v, n) { return v.toLocaleString(lang, { minimumFractionDigits: n, maximumFractionDigits: n }); };
  var uid = 0;
  // pseudo-aléatoire déterministe : même dessin à chaque chargement
  var graine = function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

  /* ── une seule boucle d'images pour tout ce qui suit le défilement ── */
  var aFaire = new Set(), demande = 0;
  var tic = function (f) { aFaire.add(f); if (!demande) demande = requestAnimationFrame(tourne); };
  function tourne() { demande = 0; var l = Array.from(aFaire); aFaire.clear(); l.forEach(function (f) { f(); }); }

  /* ── observateur « une fois » : ajoute .mx-in quand l'élément entre dans l'écran ── */
  // (une coupe CSS vide rend l'élément invisible pour l'observateur : masque, rideau et coupe sont donc guettés sur leur parent)
  var vus = new WeakMap();
  var obsUneFois = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      obsUneFois.unobserve(e.target);
      (vus.get(e.target) || []).forEach(function (f) { f(); });
      vus.delete(e.target);
    });
  }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  var quandVu = function (el, f) {
    var coupe = /^(masque|rideau|coupe)$/.test(el.getAttribute('data-apparition') || ''), guet = coupe && el.parentElement || el;
    var l = vus.get(guet) || []; l.push(f ? function () { f(el); } : function () { el.classList.add('mx-in'); }); vus.set(guet, l);
    obsUneFois.observe(guet);
  };

  /* ─────────── S4 · apparitions, S6 · cascade, S5 · titres, S7 · lames et pentes ─────────── */
  function apparitions(r) {
    $$('[data-apparition]', r).forEach(function (el) {
      var t = el.getAttribute('data-delai'); if (t) pose(el, '--d', (+t || 0) + 'ms');
      calme ? el.classList.add('mx-in') : quandVu(el);
    });
    $$('[data-cascade]', r).forEach(function (el) {
      var pas = +el.getAttribute('data-cascade') || 80, base = +el.getAttribute('data-delai') || 0;
      [].slice.call(el.children).forEach(function (c, i) { pose(c, '--d', (base + Math.min(i, 14) * pas) + 'ms'); });
      calme ? el.classList.add('mx-in') : quandVu(el);
    });
    $$('[data-titre]', r).forEach(function (el) {
      if (el.querySelector('.mx-mot')) return;
      var i = 0, base = +el.getAttribute('data-delai') || 0;
      (function marche(n) {
        [].slice.call(n.childNodes).forEach(function (c) {
          if (c.nodeType === 3) {
            var f = d.createDocumentFragment();
            c.textContent.split(/([ \t\n\r]+)/).forEach(function (p) {
              if (!p) return;
              if (/^[ \t\n\r]+$/.test(p)) { f.appendChild(d.createTextNode(p)); return; }
              var m = d.createElement('span'), s = d.createElement('span');
              m.className = 'mx-mot'; s.textContent = p; pose(s, '--d', (base + i++ * 65) + 'ms');
              m.appendChild(s); f.appendChild(m);
            });
            n.replaceChild(f, c);
          } else if (c.nodeType === 1 && c.tagName !== 'BR' && c.tagName !== 'svg' && c.tagName !== 'IMG') marche(c);
        });
      })(el);
      pose(el, '--d2', (base + i * 65 + 200) + 'ms');
      calme ? el.classList.add('mx-in') : quandVu(el);
    });
    $$('.mx-lame,.mx-pente', r).forEach(function (el) { calme ? el.classList.add('mx-in') : quandVu(el); });
  }

  /* ─────────── I4 · compteurs ─────────── */
  function compte(el, de, a, duree, n, apres, cle) {
    if (calme) { el.textContent = fmt(a, n); if (apres) apres(); return; }
    cle = cle || el; var j = cle._j = (cle._j || 0) + 1, t0 = performance.now();
    (function pas(t) {
      if (cle._j !== j) return; // relancé entre-temps
      var k = borne((t - t0) / duree, 0, 1);
      el.textContent = fmt(de + (a - de) * sortie(k), n);
      if (k < 1) requestAnimationFrame(pas); else if (apres) apres();
    })(t0);
  }
  function lanceCompteur(el) {
    var cible = el.getAttribute('data-compteur') || el.textContent;
    compte(el, nb(el.getAttribute('data-de') || 0), nb(cible), +el.getAttribute('data-duree') || 1700, decs(cible));
  }
  function compteurs(r) {
    $$('[data-compteur]', r).forEach(function (el) {
      if (el.closest('[data-app]')) return; // joués avec leur composant
      if (calme) return;
      el.textContent = fmt(nb(el.getAttribute('data-de') || 0), decs(el.getAttribute('data-compteur') || el.textContent));
      quandVu(el, lanceCompteur);
    });
  }

  /* ─────────── I2 · cartes inclinées, I1 · aimant ─────────── */
  function inclinaisons(r) {
    $$('[data-incline]', r).forEach(function (el) {
      if (el.querySelector(':scope>.mx-bord')) return;
      var b = d.createElement('span'); b.className = 'mx-bord'; b.setAttribute('aria-hidden', 'true');
      var h = d.createElement('span'); h.className = 'mx-reflet3d'; h.setAttribute('aria-hidden', 'true');
      el.appendChild(h); el.appendChild(b);
      if (!souris || calme) return;
      var q = null;
      el.addEventListener('pointerenter', function () { q = el.getBoundingClientRect(); el.classList.add('mx-suit'); });
      el.addEventListener('pointermove', function (e) {
        if (!q) q = el.getBoundingClientRect();
        var x = (e.clientX - q.left) / q.width, y = (e.clientY - q.top) / q.height, v = el.getAttribute('data-incline'), max = (v === '' || isNaN(+v) ? 7 : +v) * kk();
        tic(function () {
          pose(el, '--mx', (x * 100).toFixed(1) + '%'); pose(el, '--my', (y * 100).toFixed(1) + '%');
          el.style.transform = 'perspective(1000px) rotateX(' + ((.5 - y) * 2 * max).toFixed(2) + 'deg) rotateY(' + ((x - .5) * 2 * max).toFixed(2) + 'deg) translateZ(0)';
        });
      });
      el.addEventListener('pointerleave', function () { q = null; el.classList.remove('mx-suit'); el.style.transform = ''; });
    });
    if (!souris || calme) return;
    $$('[data-aimant]', r).forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var f = (+el.getAttribute('data-aimant') || 10) * kk(), q = el.getBoundingClientRect();
        var x = (e.clientX - q.left) / q.width - .5, y = (e.clientY - q.top) / q.height - .5;
        tic(function () { el.style.translate = (x * f).toFixed(1) + 'px ' + (y * f * .7).toFixed(1) + 'px'; });
      });
      el.addEventListener('pointerleave', function () { el.style.transition = 'translate .5s cubic-bezier(.2,1.4,.4,1)'; el.style.translate = ''; });
      el.addEventListener('pointerenter', function () { el.style.transition = ''; });
    });
    // reflet de temps en temps sur les boutons principaux marqués data-reflet
    var reflets = $$('.mx-btn[data-reflet]', r);
    if (reflets.length) setInterval(function () {
      if (d.hidden) return;
      reflets.forEach(function (b) { b.classList.remove('mx-reflet'); void b.offsetWidth; b.classList.add('mx-reflet'); });
    }, 7000);
  }

  /* ─────────── I3 · curseur ─────────── */
  function curseur() {
    if (!souris || calme || !(d.body.hasAttribute('data-curseur') || root.hasAttribute('data-curseur')) || d.querySelector('.mx-curseur')) return;
    var c = d.createElement('div'); c.className = 'mx-curseur'; c.setAttribute('aria-hidden', 'true'); d.body.appendChild(c);
    var x = -100, y = -100, cx = -100, cy = -100, en = 0;
    function suit() {
      cx += (x - cx) * .24; cy += (y - cy) * .24;
      c.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      en = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(suit) : 0;
    }
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY; if (cx < -50) { cx = x; cy = y; }
      c.classList.add('mx-vu'); if (!en) en = requestAnimationFrame(suit);
    }, { passive: true });
    addEventListener('pointerover', function (e) {
      c.classList.toggle('mx-lien', !!(e.target.closest && e.target.closest('a,button,label,select,input,textarea,summary,[role=button],[data-incline],[data-curseur-lien]')));
    }, { passive: true });
    root.addEventListener('mouseleave', function () { c.classList.remove('mx-vu'); });
    addEventListener('pointerdown', function () { c.classList.add('mx-appui'); }, { passive: true });
    addEventListener('pointerup', function () { c.classList.remove('mx-appui'); }, { passive: true });
  }

  /* ─────────── F · fonds animés ─────────── */
  var fondsVisibles = new Set();
  var obsFonds = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var el = e.target;
      el.classList.toggle('mx-dort', !e.isIntersecting);
      if (e.isIntersecting) fondsVisibles.add(el); else fondsVisibles.delete(el);
      if (el._braises) el._braises(e.isIntersecting);
    });
  }, { rootMargin: '80px' });

  var fabriques = {
    grain: function (f) { f.appendChild(Object.assign(d.createElement('i'), { className: 'mx-grain' })); },
    lueurs: function (f) { f.insertAdjacentHTML('beforeend', '<div class="mx-lueur mx-l1"><i></i></div><div class="mx-lueur mx-l2"><i></i></div>'); },
    balayage: function (f, el) {
      f.insertAdjacentHTML('beforeend', '<i class="mx-trame"></i><i class="mx-faisceau"></i><i class="mx-faisceau mx-f2"></i><i class="mx-analyse"></i>');
      pose(f, '--h', el.offsetHeight + 'px');
    },
    grille: function (f) { f.insertAdjacentHTML('beforeend', '<div class="mx-sol"><i><b></b></i></div><i class="mx-horizon"></i>'); },
    circuit: function (f, el) { circuit(f, el); },
    lames: function (f) {
      var X = 'M0,0 L135,0 L203,78 L68,78 Z M68,236 L203,236 L135,315 L0,315 Z M270,0 L405,0 L270,158 L405,315 L270,315 L135,158 Z';
      var w = d.createElement('div'); w.className = 'mx-lames';
      var s = svg('svg', { viewBox: '-10 -10 425 335', preserveAspectRatio: 'xMidYMid meet' }, w);
      svg('path', { d: X, class: 'mx-pl' }, s); svg('path', { d: X, class: 'mx-c' }, s);
      if (!calme) [0, 1].forEach(function (i) {
        var p = svg('path', { d: X, class: 'mx-im mx-lg', pathLength: 1000 }, s); pose(p, '--r', (-i * 3.5) + 's');
        var q = svg('path', { d: X, class: 'mx-im', pathLength: 1000 }, s); pose(q, '--r', (-i * 3.5) + 's');
      });
      f.appendChild(w);
    },
    braises: function (f, el) {
      if (calme || leger) { fabriques.lueurs(f); return; }
      var c = d.createElement('canvas'); c.className = 'mx-braises'; f.appendChild(c);
      braises(c, el);
    }
  };

  function circuit(f, el) {
    var w = Math.max(320, el.offsetWidth), h = Math.max(200, el.offsetHeight), rnd = graine(7 + (w % 13));
    var n = Math.min(26, Math.round(h / 34)), traces = [];
    for (var i = 0; i < n; i++) {
      var gauche = rnd() < .5, y = Math.round((i + .5) / n * h + (rnd() - .5) * 20), x = gauche ? -10 : w + 10, sens = gauche ? 1 : -1;
      var p = 'M' + x + ',' + y, seg = 2 + Math.floor(rnd() * 3), fin = w * (.18 + rnd() * .38);
      for (var s = 0; s < seg && Math.abs(x - (gauche ? -10 : w + 10)) < fin; s++) {
        x += sens * (40 + rnd() * 160); p += ' L' + x.toFixed(0) + ',' + y;
        var dy = (rnd() < .5 ? -1 : 1) * (14 + Math.round(rnd() * 30)); x += sens * Math.abs(dy); y += dy; // biais à 45° : tout taillé
        p += ' L' + x.toFixed(0) + ',' + y;
      }
      x += sens * (20 + rnd() * 60); p += ' L' + x.toFixed(0) + ',' + y;
      traces.push({ d: p, x: x, y: y, im: rnd() < .55, t: 4 + rnd() * 5, r: -rnd() * 8 });
    }
    ['mx-circuit', 'mx-circuit mx-circuit-hi'].forEach(function (cl, j) {
      var s = svg('svg', { class: cl, viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none' });
      traces.forEach(function (t) {
        svg('path', { d: t.d, class: j ? 'mx-h' : 'mx-p' }, s);
        svg('rect', { x: t.x - 3, y: t.y - 3, width: 6, height: 6, class: j ? 'mx-zh' : 'mx-z' }, s);
        if (!j && t.im && !calme) {
          var a = svg('path', { d: t.d, class: 'mx-im mx-lg', pathLength: 1000 }, s), b = svg('path', { d: t.d, class: 'mx-im', pathLength: 1000 }, s);
          [a, b].forEach(function (e) { pose(e, '--t', t.t.toFixed(1) + 's'); pose(e, '--r', t.r.toFixed(1) + 's'); });
        }
      });
      if (j && !souris) return;
      f.appendChild(s);
    });
  }

  function braises(c, el) {
    var x = c.getContext('2d'), dpr = Math.min(1.5, W.devicePixelRatio || 1), w, h, ps = [], marche = false, id = 0, rnd = Math.random;
    function taille() { w = el.offsetWidth; h = el.offsetHeight; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function neuve(p, debut) {
      p.x = rnd() * w; p.y = debut ? rnd() * h : h + 10; p.v = .25 + rnd() * .9; p.s = .8 + rnd() * 2.6;
      p.o = .3 + rnd() * .7; p.dx = (rnd() - .5) * .4; p.ph = rnd() * 6.28; p.a = rnd() < .12; return p;
    }
    taille();
    var nbp = Math.round(Math.min(90, w * h / 16000) * kk());
    for (var i = 0; i < nbp; i++) ps.push(neuve({}, true));
    function image(t) {
      if (!marche) return;
      x.clearRect(0, 0, w, h);
      var mx = (+el._mx || .5) * w, my = (+el._my || .5) * h;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.y -= p.v; p.x += p.dx + Math.sin(t / 900 + p.ph) * .3;
        var ex = p.x - mx, ey = p.y - my, dd = ex * ex + ey * ey;
        if (dd < 14000) { p.x += ex / 40; p.y += ey / 60; }
        if (p.y < -10) neuve(p);
        var vie = borne(p.y / h, 0, 1), al = p.o * vie * (.6 + .4 * Math.sin(t / 300 + p.ph));
        x.globalAlpha = al * .25; x.fillStyle = p.a ? '#F2B33D' : '#FF1438';
        x.fillRect(p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
        x.globalAlpha = al; x.fillStyle = p.a ? '#FFD27A' : '#FF4D6A';
        x.save(); x.translate(p.x, p.y); x.rotate(.785); x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); x.restore();
      }
      x.globalAlpha = 1;
      id = requestAnimationFrame(image);
    }
    el._braises = function (on) {
      on = on && !d.hidden;
      if (on && !marche) { marche = true; id = requestAnimationFrame(image); }
      if (!on) { marche = false; cancelAnimationFrame(id); }
    };
    if (!el._vis) { el._vis = 1; d.addEventListener('visibilitychange', function () { if (el._braises) el._braises(fondsVisibles.has(el)); }); }
    if (el._ro) el._ro.disconnect();
    el._ro = new ResizeObserver(function () { taille(); }); el._ro.observe(el);
  }

  function fond(el, variantes) {
    if (variantes != null) el.setAttribute('data-fond', variantes);
    var vieux = el.querySelector(':scope>.mx-fond'); if (vieux) { if (el._braises) el._braises(false); el._braises = null; vieux.remove(); }
    var f = d.createElement('div'); f.className = 'mx-fond'; f.setAttribute('aria-hidden', 'true');
    (el.getAttribute('data-fond') || 'lueurs').split(/\s+/).forEach(function (v) { if (fabriques[v]) fabriques[v](f, el); });
    el.insertBefore(f, el.firstChild);
    obsFonds.unobserve(el); obsFonds.observe(el);
  }
  function fonds(r) {
    $$('[data-fond]', r).forEach(function (el) { fond(el); });
    if (!souris || calme || fonds.ok) return;
    fonds.ok = 1;
    addEventListener('pointermove', function (e) {
      if (!fondsVisibles.size) return;
      var cx = e.clientX, cy = e.clientY;
      tic(function () {
        fondsVisibles.forEach(function (el) {
          var q = el.getBoundingClientRect();
          var mx = borne((cx - q.left) / q.width, -.2, 1.2), my = borne((cy - q.top) / q.height, -.2, 1.2);
          el._mx = mx; el._my = my;
          pose(el, '--mx', mx.toFixed(3)); pose(el, '--my', my.toFixed(3));
        });
      });
    }, { passive: true });
  }

  /* ─────────── S2 · profondeur, S3 · parallaxe, S1 · progression des scènes ─────────── */
  var suivis = new Set();
  var obsDefil = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) suivis.add(e.target); else suivis.delete(e.target); });
    tic(defile);
  }, { rootMargin: '25% 0px' });
  function defile() {
    var vh = innerHeight;
    majProgs(vh); majFlottants(vh); majRails(vh);
    suivis.forEach(function (el) {
      if (el.hasAttribute('data-parallaxe')) {
        var q = (el.parentElement || el).getBoundingClientRect();
        var v = (q.top + q.height / 2 - vh / 2) * -(+el.getAttribute('data-parallaxe') || .15) * kk();
        pose(el, '--mx-y', v.toFixed(1) + 'px');
      }
      if (el.hasAttribute('data-profondeur')) {
        var r = el.getBoundingClientRect();
        pose(el, '--mx-p', douce(borne((vh - r.top) / (vh * (el.getAttribute('data-profondeur') === 'redresse' ? .9 : .8)), 0, 1)).toFixed(3));
      }
      if (el.hasAttribute('data-scene')) {
        var s = el.getBoundingClientRect();
        pose(el, '--mx-sp', borne((vh * .5 - s.top) / s.height, 0, 1).toFixed(3));
      }
    });
  }
  function defilements(r) {
    if (calme) return;
    $$('[data-parallaxe],[data-profondeur],[data-scene]', r).forEach(function (el) { obsDefil.observe(el); });
    ecoute();
  }

  /* ─────────── S1 · scènes épinglées ─────────── */
  function scenes(r) {
    $$('[data-scene]', r).forEach(function (sc) {
      var etapes = $$('[data-etape]', sc), vis = sc.querySelector('.mx-scene-visuel'), ims = vis ? [].slice.call(vis.children) : [];
      var num = sc.querySelector('[data-scene-num]'), ticks = [];
      if (num && !num.children.length) etapes.forEach(function () { var i = d.createElement('i'); num.appendChild(i); ticks.push(i); });
      if (!sc.querySelector('.mx-scene-prog') && sc.querySelector('.mx-scene-textes')) {
        sc.querySelector('.mx-scene-textes').insertAdjacentHTML('afterbegin', '<div class="mx-scene-prog" aria-hidden="true"><i></i></div>');
      }
      var actif = -1;
      function active(i) {
        if (i === actif) return; actif = i;
        etapes.forEach(function (e, j) { e.classList.toggle('mx-on', j === i); });
        ticks.forEach(function (t, j) { t.classList.toggle('mx-on', j <= i); });
        ims.forEach(function (m, j) {
          var n = +(m.getAttribute('data-etape-visuel') || j);
          m.classList.toggle('mx-on', n === i); m.classList.toggle('mx-avant', n < i);
          if (n === i) $$('[data-app]', m).forEach(function (a) { joue(a); });
        });
      }
      var o = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) active(etapes.indexOf(e.target)); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      etapes.forEach(function (e) { o.observe(e); });
      $$('[data-app]', vis || sc).forEach(function (a) { joue(a, true); });
      active(0);
    });
  }

  /* ─────────── A · app vivante ─────────── */
  var minuteurs = new WeakMap();
  var plus_tard = function (el, f, ms) { var l = minuteurs.get(el) || []; l.push(setTimeout(f, calme ? 0 : ms)); minuteurs.set(el, l); };
  var stop = function (el) { (minuteurs.get(el) || []).forEach(clearTimeout); minuteurs.set(el, []); };
  function anneau(el) {
    if (!el.querySelector('svg')) {
      var v = el.getAttribute('data-anneau'), s = svg('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' });
      var rr = el.classList.contains('mx-xl') ? 27.5 : 28;
      svg('circle', { cx: 32, cy: 32, r: rr, class: 'mx-f' }, s);
      svg('circle', { cx: 32, cy: 32, r: rr, class: 'mx-v', pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100 - nb(v) }, s);
      el.textContent = '';
      el.appendChild(s);
      var suf = el.hasAttribute('data-suffixe') ? el.getAttribute('data-suffixe') : el.classList.contains('mx-xl') ? '' : '%';
      var b = d.createElement('b'); b.setAttribute('data-compteur', v); b.textContent = v + suf;
      if (suf) b.setAttribute('data-suffixe', suf);
      el.appendChild(b);
    }
    return el;
  }
  function joueAnneau(el, delai, prep) {
    var c = el.querySelector('.mx-v'), v = nb(el.getAttribute('data-anneau'));
    if (!c) return;
    if (calme) { c.style.strokeDashoffset = 100 - v; return; }
    c.style.transition = 'none'; c.style.strokeDashoffset = 100; void c.getBoundingClientRect();
    if (prep) return;
    plus_tard(el, function () { c.style.transition = ''; c.style.strokeDashoffset = 100 - v; }, delai || 0);
  }
  function joueCompteur(el, delai, prep) {
    var cible = el.getAttribute('data-compteur'), n = decs(cible), suf = el.getAttribute('data-suffixe') || '';
    var de = nb(el.getAttribute('data-de') || 0), a = nb(cible);
    var ecrit = function () { compte({ set textContent(t) { el.textContent = t + suf; } }, de, a, +el.getAttribute('data-duree') || 1600, n, null, el); };
    if (calme) { el.textContent = fmt(a, n) + suf; return; }
    el._j = (el._j || 0) + 1; el.textContent = fmt(de, n) + suf; if (!prep) plus_tard(el, ecrit, delai || 0);
  }

  // courbe lissée (Catmull-Rom → Bézier) dans un repère 1000 × 100
  function trace(pts, mn, mx, decal) {
    var n = pts.length, sx = 1000 / (n - 1 - (decal ? 1 : 0)), P = pts.map(function (v, i) { return [i * sx, 92 - (v - mn) / (mx - mn || 1) * 80]; });
    var s = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1);
    for (var i = 0; i < n - 1; i++) {
      var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      s += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ',' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ',' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
    }
    return { d: s, fin: P[n - 1 - (decal ? 1 : 0)], P: P };
  }
  function courbe(el) {
    if (el._c) return el._c;
    var pts = (el.getAttribute('data-points') || '').trim().split(/[\s;]+/).map(nb), gris = (el.getAttribute('data-gris') || '').trim();
    var g2 = gris ? gris.split(/[\s;]+/).map(nb) : null;
    var tout = pts.concat(g2 || []), mn = Math.min.apply(0, tout), mx = Math.max.apply(0, tout);
    var pad = (mx - mn) * .15; mn -= pad; mx += pad;
    el.setAttribute('viewBox', '0 0 1000 100'); el.setAttribute('preserveAspectRatio', 'none'); el.setAttribute('aria-hidden', 'true');
    var id = 'mx-aire-' + (++uid), df = svg('defs', {}, el), lg = svg('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, df);
    svg('stop', { offset: 0, 'stop-opacity': .32 }, lg); svg('stop', { offset: 1, 'stop-opacity': 0 }, lg);
    var cl = 'mx-clip-' + uid; svg('rect', { x: 0, y: -20, width: 1000, height: 140 }, svg('clipPath', { id: cl }, df));
    var gr = svg('g', {}, svg('g', { 'clip-path': 'url(#' + cl + ')' }, el));
    var aire = svg('path', { class: 'mx-a', fill: 'url(#' + id + ')' }, gr), gl = g2 ? svg('path', { class: 'mx-g' }, gr) : null, ligne = svg('path', { class: 'mx-l', pathLength: 1 }, gr);
    var enveloppe = el.parentElement.classList.contains('mx-courbe-c') ? el.parentElement : null;
    if (!enveloppe) { enveloppe = d.createElement('div'); enveloppe.className = 'mx-courbe-c'; el.parentNode.insertBefore(enveloppe, el); enveloppe.appendChild(el); }
    var pt = d.createElement('i'); pt.className = 'mx-point'; enveloppe.appendChild(pt);
    var c = { pts: pts, g2: g2, mn: mn, mx: mx, aire: aire, ligne: ligne, gl: gl, gr: gr, pt: pt, el: el };
    c.dessine = function (decal) {
      var t = trace(c.pts, c.mn, c.mx, decal), xf = t.P[t.P.length - 1][0];
      ligne.setAttribute('d', t.d); aire.setAttribute('d', t.d + ' L' + xf.toFixed(1) + ',100 L0,100 Z');
      if (gl) gl.setAttribute('d', trace(c.g2, c.mn, c.mx, decal).d);
      pose(pt, '--px', (t.fin[0] / 10) + '%'); pose(pt, '--py', t.fin[1] + '%');
      c.P = t.P;
    };
    c.dessine(false);
    el._c = c; return c;
  }
  function joueCourbe(el, delai, prep) {
    var c = courbe(el), l = c.ligne;
    if (calme || c.lance) return;
    l.style.transition = 'none'; l.style.strokeDasharray = '1 1'; l.style.strokeDashoffset = 1;
    c.aire.style.transition = 'none'; c.aire.style.opacity = 0; c.pt.style.opacity = 0;
    if (c.gl) { c.gl.style.transition = 'none'; c.gl.style.opacity = 0; }
    if (prep) return;
    void l.getBoundingClientRect();
    plus_tard(el, function () {
      l.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.45,0,.2,1)'; l.style.strokeDashoffset = 0;
      c.aire.style.transition = 'opacity 1.2s ease .9s'; c.aire.style.opacity = 1;
      if (c.gl) { c.gl.style.transition = 'opacity 1s ease .4s'; c.gl.style.opacity = 1; }
      c.pt.style.transition = 'opacity .4s ease 1.7s'; c.pt.style.opacity = 1;
      if (el.hasAttribute('data-direct')) setTimeout(function () { direct(c); }, 1900);
    }, delai || 0);
  }
  // « en direct » : la courbe glisse d'un point par seconde, nouvelle valeur au bout ; arrêtée hors écran et onglet caché
  var obsDirect = new IntersectionObserver(function (es) { es.forEach(function (e) { var c = e.target._c; if (c) { c.vu = e.isIntersecting; c.lance && c.lance(); } }); });
  d.addEventListener('visibilitychange', function () { $$('svg.mx-courbe[data-direct]').forEach(function (e) { e._c && e._c.lance && e._c.lance(); }); });
  function direct(c) {
    if (c.lance) return;
    var moy = c.pts.reduce(function (a, b) { return a + b; }, 0) / c.pts.length, amp = (c.mx - c.mn) * .28, t0 = 0, tourne = false;
    var ajoute = function (s) { var dern = s[s.length - 1], v = dern + (Math.random() - .5) * amp + (moy - dern) * .2; s.push(borne(v, c.mn + 4, c.mx - 4)); };
    ajoute(c.pts); if (c.g2) ajoute(c.g2);
    var pas = 1000 / (c.pts.length - 2);
    c.ligne.style.strokeDasharray = 'none';
    c.dessine(true);
    function image(t) {
      if (!c.el.isConnected || !c.vu || d.hidden) { tourne = false; t0 = 0; return; }
      if (!t0) t0 = t;
      var k = (t - t0) / 1000;
      if (k >= 1) { t0 = t; k = 0; c.pts.shift(); ajoute(c.pts); if (c.g2) { c.g2.shift(); ajoute(c.g2); } c.dessine(true); }
      c.gr.setAttribute('transform', 'translate(' + (-k * pas).toFixed(2) + ',0)');
      var P = c.P, a = P[P.length - 2], b = P[P.length - 1];
      pose(c.pt, '--py', (a[1] + (b[1] - a[1]) * k).toFixed(2) + '%');
      requestAnimationFrame(image);
    }
    c.lance = function () { if (!tourne && c.vu && !d.hidden) { tourne = true; requestAnimationFrame(image); } };
    c.vu = true; obsDirect.observe(c.el); c.lance();
  }
  function joueBarre(i, de, a, duree) {
    if (calme) { pose(i, '--mx-v', a); return; }
    var t0 = performance.now();
    (function p(t) { var k = borne((t - t0) / duree, 0, 1); pose(i, '--mx-v', (de + (a - de) * douce(k)).toFixed(4)); if (k < 1) requestAnimationFrame(p); })(t0);
  }

  // composants : chacun sait se remettre à zéro et se jouer

  // A11 · data-actif="latence|stabilite|performance" sur la carte Pack : choisit le pack actif à l'arrivée
  // (lignes repérées par data-pack) ; data-depart choisit celui qui était actif avant la bascule
  function packsCfg(el) {
    var actif = el.getAttribute('data-actif'); if (!actif) return;
    var rows = $$('[data-pack]', el), depart = el.getAttribute('data-depart'), cle = actif + '>' + depart;
    if (el._pkCfg === cle || !rows.length) return;
    el._pkCfg = cle;
    if (!depart || depart === actif) {
      depart = '';
      rows.some(function (r) { var k = r.getAttribute('data-pack'); if (k !== actif) { depart = k; return true; } });
    }
    rows.forEach(function (r) {
      var k = r.getAttribute('data-pack'), sub = r.querySelector('small'), bas = r.querySelector('.mx-pk-bas'), on = k === actif, avant = k === depart;
      [r, sub, bas].forEach(function (x) { if (x) { x.removeAttribute('data-pas'); x.removeAttribute('data-avant'); x.removeAttribute('data-appui'); x.classList.remove('mx-appuie', 'mx-onde'); x._mxFin = null; } });
      r.classList.toggle('mx-on', on);
      if (sub) sub.textContent = on ? 'actif · redémarrage' : 'redémarrage';
      if (on || avant) {
        r.setAttribute('data-pas', '2');
        if (sub) { sub.setAttribute('data-pas', '2'); sub.setAttribute('data-avant', on ? 'redémarrage' : 'actif · redémarrage'); }
      }
      if (on && bas) { bas.setAttribute('data-pas', '1'); bas.setAttribute('data-appui', ''); }
    });
  }

  var overlays = [];
  var obsOv = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target._vis = e.isIntersecting; lanceOv(e.target); });
  });
  function lanceOv(el) {
    if (overlays.indexOf(el) < 0) overlays.push(el);
    var go = el._ovOn && el._vis && !d.hidden;
    if (go && !el._ovT) {
      var t = 0;
      el._ovT = setInterval(function () {
        t++;
        $$('[data-direct-v]', el).forEach(function (v) {
          if (t % (+v.getAttribute('data-periode') || 1)) return;
          var b = nb(v.getAttribute('data-direct-v')), e = nb(v.getAttribute('data-ecart') || 2);
          v.textContent = fmt(Math.max(0, Math.round(b + (Math.random() * 2 - 1) * e)), 0) + (v.getAttribute('data-suffixe') || '');
          v.classList.remove('mx-bat'); void v.offsetWidth; v.classList.add('mx-bat');
        });
      }, 1000);
    } else if (!go && el._ovT) { clearInterval(el._ovT); el._ovT = 0; }
  }
  d.addEventListener('visibilitychange', function () { overlays.forEach(lanceOv); });

  var composants = {
    pack: function (el, prep) {
      var lis = $$('li', el), barre = el.querySelector('.mx-barre>i'), etat = el.querySelector('[data-etat]'), toast = el.querySelector('.mx-toast'),
        chip = el.querySelector('[data-pack-chip]'), n = lis.length, dt = 330;
      var txt = function (k) { return (el.getAttribute(k) || '').replace('{n}', n); };
      lis.forEach(function (li) { li.classList.remove('mx-on'); });
      if (toast) toast.classList.remove('mx-vu');
      if (chip) { chip.textContent = chip.getAttribute('data-avant') || chip.textContent; chip.classList.add('mx-gris'); }
      if (barre) pose(barre, '--mx-v', 0);
      if (etat) etat.textContent = txt('data-texte-pret') || 'Prêt';
      if (prep) return;
      el.classList.add('mx-joue');
      plus_tard(el, function () { if (barre) joueBarre(barre, 0, 1, n * dt + 300); }, 500);
      lis.forEach(function (li, i) {
        plus_tard(el, function () {
          li.classList.add('mx-on');
          if (etat && !calme) etat.textContent = (el.getAttribute('data-texte-cours') || 'Application… {i}/{n}').replace('{i}', i + 1).replace('{n}', n);
        }, 600 + i * dt);
      });
      plus_tard(el, function () {
        el.classList.remove('mx-joue');
        if (etat) etat.textContent = txt('data-texte-fin') || 'Appliqué';
        if (chip) { chip.textContent = chip.getAttribute('data-apres') || chip.textContent; chip.classList.remove('mx-gris'); }
        if (toast) toast.classList.add('mx-vu');
      }, 900 + n * dt);
    },
    historique: function (el, prep) {
      var ls = $$('.mx-hl', el), c = el.querySelector('[data-histo-total]');
      ls.forEach(function (l) { l.classList.remove('mx-annule', 'mx-neuf'); l.classList.add('mx-attend'); });
      $$('.mx-hl [data-alt-init]', el).forEach(function (x) { x.textContent = x.getAttribute('data-alt-init'); });
      if (c) c.textContent = '0';
      if (calme) { ls.forEach(function (l) { l.classList.remove('mx-attend'); }); if (c) c.textContent = ls.length; return; }
      if (prep) return;
      ls.slice().reverse().forEach(function (l, i) {
        plus_tard(el, function () { l.classList.remove('mx-attend'); l.classList.add('mx-neuf'); if (c) c.textContent = i + 1; }, 300 + i * 650);
      });
    },
    // A8, A9, A11 · écrans reconstitués : chaque [data-pas="n"] part de son état « avant » et rejoint l'état écrit dans le HTML à l'étape n
    // (avec data-avant : le texte change ; sans : la classe mx-on s'inverse ; data-appui : bouton pressé ; .mx-toast : apparaît)
    sequence: function (el, prep) {
      var pas = $$('[data-pas]', el), cad = +el.getAttribute('data-cadence') || 800;
      pas.forEach(function (x) {
        if (!x._mxFin) x._mxFin = { t: x.textContent, on: x.classList.contains('mx-on') };
        x.classList.remove('mx-appuie', 'mx-onde');
        if (x.classList.contains('mx-toast')) { x.classList.remove('mx-vu'); return; }
        if (x.hasAttribute('data-avant')) x.textContent = x.getAttribute('data-avant');
        else if (!x.hasAttribute('data-appui')) x.classList.toggle('mx-on', !x._mxFin.on);
      });
      $$('.mx-onde', el).forEach(function (x) { x.classList.remove('mx-onde'); });
      var fin = function (x) {
        if (x.classList.contains('mx-toast')) { x.classList.add('mx-vu'); return; }
        if (x.hasAttribute('data-appui')) { x.classList.add('mx-appuie'); return; }
        if (x.hasAttribute('data-avant')) { x.textContent = x._mxFin.t; return; }
        x.classList.toggle('mx-on', x._mxFin.on);
        if (x.classList.contains('mx-sw') && x._mxFin.on && !calme) {
          var c = x.closest('.mx-tw,.mx-act,.mx-pk,[data-onde]');
          if (c) { c.classList.remove('mx-onde'); void c.offsetWidth; c.classList.add('mx-onde'); }
        }
      };
      if (calme) { pas.forEach(function (x) { if (!x.hasAttribute('data-appui')) fin(x); }); return; }
      if (prep) return;
      pas.forEach(function (x) { plus_tard(el, function () { fin(x); }, 500 + (nb(x.getAttribute('data-pas')) - 1) * cad); });
    },
    // A10 · overlay de mesures : les mesures bougent chaque seconde (le ping toutes les 2 s), seulement à l'écran et onglet visible
    overlay: function (el, prep) {
      $$('[data-direct-v]', el).forEach(function (v) {
        if (!v.hasAttribute('data-init')) v.setAttribute('data-init', v.textContent);
        v.textContent = v.getAttribute('data-init');
      });
      el._ovOn = !prep && !calme;
      if (!el._ovObs) { el._ovObs = 1; obsOv.observe(el); }
      lanceOv(el);
    },
    toast: function (el, prep) {
      el.classList.remove('mx-vu');
      if (prep) return;
      plus_tard(el, function () { el.classList.add('mx-vu'); }, +el.getAttribute('data-delai') || 300);
    }
  };
  function joue(el, prep) {
    stop(el);
    [el].concat($$('*', el)).forEach(function (x) { if (minuteurs.has(x)) stop(x); });
    var type = el.getAttribute('data-app');
    if (type === 'packs') packsCfg(el);
    if (/^(manette|souris|packs)$/.test(type)) type = 'sequence';
    if (composants[type]) composants[type](el, prep);
    // primitives contenues : anneaux, compteurs, courbes, thermomètres (temporisés en cascade)
    var k = 0;
    $$('.mx-anneau', el).forEach(function (a) { anneau(a); joueAnneau(a, 150 + k * 120, prep); k++; });
    $$('[data-compteur]', el).forEach(function (c, i) { joueCompteur(c, 150 + i * 120, prep); });
    $$('svg.mx-courbe', el).forEach(function (c, i) { joueCourbe(c, 250 + i * 200, prep); });
    $$('.mx-thermo>i', el).forEach(function (t) {
      var v = nb(t.parentElement.getAttribute('data-thermo')) / (nb(t.parentElement.getAttribute('data-max')) || 100), de = nb(t.parentElement.getAttribute('data-de') || 0) / (nb(t.parentElement.getAttribute('data-max')) || 100);
      if (prep) pose(t, '--mx-v', de); else plus_tard(t, function () { joueBarre(t, de, v, 2000); }, 200);
    });
  }
  function apps(r) {
    $$('.mx-anneau', r).forEach(anneau);
    $$('svg.mx-courbe', r).forEach(courbe);
    $$('[data-app]', r).forEach(function (el) {
      if (el.closest('.mx-scene-visuel')) return; // joués par leur scène
      if (calme) { joue(el); return; }
      joue(el, true); quandVu(el, function (x) { joue(x); });
    });
  }
  // boutons Rejouer et Annuler (délégation : marche aussi pour du contenu ajouté plus tard)
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rejouer]');
    if (b) {
      var cible = b.getAttribute('data-rejouer') ? d.querySelector(b.getAttribute('data-rejouer')) : b.closest('[data-app]');
      if (cible) joue(cible);
      return;
    }
    var a = e.target.closest && e.target.closest('.mx-annuler');
    if (a) {
      var l = a.closest('.mx-hl'), h = a.closest('[data-app]'), t = h && h.querySelector('.mx-toast'), annule = !l.classList.contains('mx-annule');
      l.classList.toggle('mx-annule', annule);
      $$('[data-alt]', l).forEach(function (x) {
        if (!x.hasAttribute('data-alt-init')) x.setAttribute('data-alt-init', x.textContent);
        x.textContent = annule ? x.getAttribute('data-alt') : x.getAttribute('data-alt-init');
      });
      a.setAttribute('aria-pressed', annule);
      if (t) {
        var tt = t.querySelector('[data-toast-titre]');
        if (tt) tt.textContent = annule ? (t.getAttribute('data-annule') || 'Réglage annulé') : (t.getAttribute('data-retabli') || 'Réglage rétabli');
        t.classList.remove('mx-vu'); void t.offsetWidth; t.classList.add('mx-vu');
      }
    }
  });

  /* ═══════════ N · navigation et pages (menu, achat, guides) ═══════════ */
  // Une seule écoute du défilement pour tout ce qui suit la position (même en mode calme : ce sont des états, pas des mouvements).
  function ecoute() {
    if (ecoute.ok) return; ecoute.ok = 1;
    var f = function () { tic(defile); };
    addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
  }
  var progs = [], rails = [], flottants = [], entetes = [];

  /* N1 · progression de lecture : <div class="mx-prog" data-progression="#article"><i></i></div> (vide = toute la page) */
  function progressions(r) {
    $$('[data-progression]', r).forEach(function (el) { if (progs.indexOf(el) < 0) progs.push(el); });
    $$('[data-entete]', r).forEach(function (el) { if (entetes.indexOf(el) < 0) entetes.push(el); });
    if (progs.length || entetes.length) ecoute();
  }
  function majProgs(vh) {
    progs.forEach(function (el) {
      var s = el.getAttribute('data-progression'), c = s && d.querySelector(s), v;
      if (c) { var q = c.getBoundingClientRect(); v = q.height > vh ? -q.top / (q.height - vh) : (q.top <= 0 ? 1 : 0); }
      else { var h = root.scrollHeight - vh; v = h > 0 ? scrollY / h : 0; }
      pose(el, '--mx-v', borne(v, 0, 1).toFixed(4));
    });
    // N2 · en-tête : .mx-defile dès qu'on a quitté le haut de page (ombre, fond plus dense)
    entetes.forEach(function (el) { el.classList.toggle('mx-defile', scrollY > 8); });
  }

  /* N3 · élément flottant (barre d'achat) : visible une fois la référence dépassée, caché avant la fin.
     <div class="mx-flottant" data-flottant="#hero" data-flottant-fin="footer">…</div> */
  function flottantsInit(r) {
    $$('[data-flottant]', r).forEach(function (el) { if (flottants.indexOf(el) < 0) { flottants.push(el); el.setAttribute('inert', ''); } });
    if (flottants.length) ecoute();
  }
  function majFlottants(vh) {
    flottants.forEach(function (el) {
      var s = el.getAttribute('data-flottant'), ref = s && d.querySelector(s), f = el.getAttribute('data-flottant-fin'), fin = f && d.querySelector(f);
      var passe = ref ? ref.getBoundingClientRect().bottom < vh * .4 : scrollY > vh * .6;
      var avant = !fin || fin.getBoundingClientRect().top > vh;
      var vu = passe && avant;
      if (vu === el.classList.contains('mx-vu')) return;
      el.classList.toggle('mx-vu', vu);
      if (vu) el.removeAttribute('inert'); else el.setAttribute('inert', '');
    });
  }

  /* N4 · rail d'étapes qui se remplit au défilement :
     <div class="mx-rail" data-rail><span class="mx-rail-fil"><i></i></span><div data-rail-etape>…</div>…</div> */
  function railsInit(r) {
    $$('[data-rail]', r).forEach(function (el) { if (rails.indexOf(el) < 0) rails.push(el); });
    if (rails.length) ecoute();
  }
  function majRails(vh) {
    rails.forEach(function (el) {
      var q = el.getBoundingClientRect();
      if (q.bottom < -vh || q.top > vh * 2) return;
      var p = borne((vh * .75 - q.top) / q.height, 0, 1), et = $$('[data-rail-etape]', el), n = et.length - 1;
      pose(el, '--mx-v', p.toFixed(4));
      et.forEach(function (e, i) { e.classList.toggle('mx-vu', n ? p >= i / n - .001 : p > 0); });
    });
  }

  /* N5 · onglets, bascules et listes qui changent l'image (accessibles au clavier) :
     <div data-onglets> <div role="tablist"><button role="tab" aria-controls="p1" aria-selected="true">…</button>…</div>
     <div class="mx-vues"><div id="p1">…</div>…</div> </div>
     data-onglets="survol" : choisit aussi au survol et au focus. Panneaux dans .mx-vues : fondu enchaîné ; sinon [hidden]. */
  function onglets(r) {
    $$('[data-onglets]', r).forEach(function (box) {
      if (box._mxo) return; box._mxo = 1;
      var tabs = $$('[role=tab]', box), survol = box.getAttribute('data-onglets') === 'survol';
      var choisis = function (t, focus) {
        tabs.forEach(function (x) {
          var on = x === t, p = d.getElementById(x.getAttribute('aria-controls'));
          x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; x.classList.toggle('mx-on', on);
          if (!p) return;
          if (p.parentElement && p.parentElement.classList.contains('mx-vues')) { p.classList.toggle('mx-on', on); p.setAttribute('aria-hidden', !on); if (on) p.removeAttribute('inert'); else p.setAttribute('inert', ''); }
          else p.hidden = !on;
          if (on) $$('[data-app]', p).forEach(function (a) { joue(a); });
        });
        if (focus) t.focus();
      };
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { choisis(t); });
        if (survol) { t.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') choisis(t); }); t.addEventListener('focus', function () { choisis(t); }); }
        t.addEventListener('keydown', function (e) {
          var k = e.key, j = k === 'ArrowRight' || k === 'ArrowDown' ? i + 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : null;
          if (j == null) return; e.preventDefault(); choisis(tabs[(j + tabs.length) % tabs.length], true);
        });
      });
      choisis(tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0]);
    });
  }

  /* N6 · sommaire qui suit la section lue : <nav class="mx-som" data-sommaire><a href="#s1">…</a>…</nav> */
  function sommaires(r) {
    $$('[data-sommaire]', r).forEach(function (nav) {
      if (nav._mxs) return; nav._mxs = 1;
      var liens = $$('a[href^="#"]', nav), cibles = [];
      liens.forEach(function (a) { var c = d.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); if (c) { c._mxl = a; cibles.push(c); } });
      var marque = function (a) {
        liens.forEach(function (x) { x.classList.toggle('mx-on', x === a); if (x === a) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
        if (nav.scrollWidth > nav.clientWidth + 4) nav.scrollTo({ left: a.offsetLeft - 16, behavior: calme ? 'auto' : 'smooth' });
      };
      var o = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) marque(e.target._mxl); });
      }, { rootMargin: '-40% 0px -55% 0px' });
      cibles.forEach(function (c) { o.observe(c); });
      if (liens[0]) marque(liens[0]);
    });
  }

  /* N7 · jauge linéaire qui se remplit en entrant dans l'écran : <span class="mx-jl" data-jauge="72"><i></i></span> */
  function jauges(r) {
    $$('[data-jauge]', r).forEach(function (el) {
      if (el._mxj) return; el._mxj = 1;
      var v = borne(nb(el.getAttribute('data-jauge')) / (nb(el.getAttribute('data-max')) || 100), 0, 1).toFixed(4);
      if (calme) { pose(el, '--mx-v', v); return; }
      pose(el, '--mx-v', 0);
      quandVu(el, function () { pose(el, '--mx-v', v); el.classList.add('mx-in'); });
    });
  }

  /* N8 · bouton Copier : <button data-copier="#cmd" data-copie="Copié" data-refus="Copie refusée">Copier</button> */
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-copier]');
    if (!b) return;
    var c = d.querySelector(b.getAttribute('data-copier')), lab = b.querySelector('[data-copier-texte]') || b;
    if (!lab.hasAttribute('data-copier-init')) lab.setAttribute('data-copier-init', lab.textContent);
    var dit = function (ok) {
      lab.textContent = ok ? (b.getAttribute('data-copie') || 'Copié') : (b.getAttribute('data-refus') || 'Copie refusée');
      b.classList.toggle('mx-ok', ok); clearTimeout(b._mxt);
      b._mxt = setTimeout(function () { lab.textContent = lab.getAttribute('data-copier-init'); b.classList.remove('mx-ok'); }, 1800);
    };
    try { navigator.clipboard.writeText(c ? c.textContent.trim() : '').then(function () { dit(true); }, function () { dit(false); }); }
    catch (x) { dit(false); }
  });

  /* N9 · défilé continu (logos) : <div class="mx-defilant"><div>…</div></div> — le contenu est doublé pour boucler sans saut */
  function defilants(r) {
    $$('.mx-defilant', r).forEach(function (el) {
      var l = el.firstElementChild;
      if (!l || el.children.length > 1 || calme) return;
      var c = l.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $$('a,button', c).forEach(function (x) { x.tabIndex = -1; });
      el.appendChild(c); el.classList.add('mx-boucle');
    });
  }

  /* ─────────── démarrage ─────────── */
  function init(r) {
    r = r || d;
    apparitions(r); compteurs(r); inclinaisons(r); fonds(r); defilements(r); scenes(r); apps(r);
    progressions(r); flottantsInit(r); railsInit(r); onglets(r); sommaires(r); jauges(r); defilants(r);
  }
  function go() {
    init(d); curseur();
    root.classList.add('mx-pret');
    tic(defile);
  }
  W.ClutchMotion = { joue: joue, fond: fond, init: init, calme: calme, souris: souris, leger: leger };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', go); else go();
})();
