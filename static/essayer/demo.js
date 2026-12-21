/* ClutchX · démo web de l'app. SIMULATION : rien n'est lu ni modifié sur le PC du visiteur.
   Les tweaks, les packs, le menu et les textes viennent de donnees.json, généré depuis le code de
   l'app (scripts/demo). Les textes de l'app passent par t('Clé') : le générateur relève ces clés
   dans ce fichier et exporte leur français et leur anglais. Les textes propres à la démo sont dans D.
   Aucun cookie, aucun stockage, aucun appel réseau autre que donnees.json et les captures. */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var L = params.get('lang') === 'en' ? 'en' : 'fr';
  var APERCU = params.get('apercu') === '1';
  var REDUIT = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.lang = L;

  var D = {
    fr: {
      simu: 'Simulation · rien n’est mesuré ni modifié sur ton PC',
      titre: 'ClutchX · démo',
      pc: 'PC-DEMO · Windows 11 Pro',
      cpuSous: '8 cœurs · valeurs simulées',
      gpuSous: 'valeurs simulées',
      Go: 'Go', To: '1 To',
      capture: 'Capture réelle de l’app',
      captureSous: 'cette page n’est pas jouable dans la démo',
      captureAbsente: 'Cette page a changé dans l’app. Nouvelle capture à venir.',
      toastTitre: 'Simulation',
      toastTexte: 'Dans l’app, ce réglage est sauvegardé avant d’être changé et s’annule en un clic. Ici, rien n’est modifié.',
      fin: 'Rien n’a été mesuré ni modifié sur ton PC : c’est une démo.',
      erreur: 'La démo n’a pas pu se charger. Recharge la page.',
      min1: '1 min', min5: '5 min', min15: '15 min',
      sur: 'sur'
    },
    en: {
      simu: 'Simulation · nothing is measured or changed on your PC',
      titre: 'ClutchX · demo',
      pc: 'PC-DEMO · Windows 11 Pro',
      cpuSous: '8 cores · simulated values',
      gpuSous: 'simulated values',
      Go: 'GB', To: '1 TB',
      capture: 'Real screenshot of the app',
      captureSous: 'this page is not playable in the demo (French interface)',
      captureAbsente: 'This page has changed in the app. New screenshot coming.',
      toastTitre: 'Simulation',
      toastTexte: 'In the app, this setting is backed up before it changes and can be undone in one click. Here, nothing is changed.',
      fin: 'Nothing was measured or changed on your PC: this is a demo.',
      erreur: 'The demo could not load. Reload the page.',
      min1: '1 min', min5: '5 min', min15: '15 min',
      sur: 'of'
    }
  };
  function d(k) { return D[L][k]; }

  var data = null;
  var textes = {};
  function t(k) { var v = textes[k]; return v ? v[L] : k; }
  function x(paire) { return paire ? paire[L] : ''; }
  function f(s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nb(v, dec) { return v.toLocaleString(L === 'en' ? 'en-US' : 'fr-FR', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }); }

  // ── Icônes (traits, 24 × 24) ──
  var IC = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    pad: '<path d="M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6L14 14h-4l-1 1.6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v3M5.5 12.5h3M16 12h0M18 13.5h0"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    spark: '<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
    chip: '<rect x="6" y="6" width="12" height="12"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    gpu: '<rect x="2" y="6" width="20" height="12"/><circle cx="9" cy="12" r="2.5"/><path d="M15 10h4M15 14h4"/>',
    ram: '<rect x="3" y="7" width="18" height="10"/><path d="M7 17v3M11 17v3M15 17v3M7 10v4M11 10v4M15 10v4"/>',
    disk: '<rect x="3" y="12" width="18" height="7"/><path d="M5 12l3-7h8l3 7M17 15.5h0"/>',
    plug: '<rect x="3" y="8" width="15" height="9"/><path d="M18 11h3v3h-3M7 12.5h3"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    win: '<path d="M3 5.5l7.5-1v7H3zM12.5 4.2L21 3v8.5h-8.5zM3 12.5h7.5v7L3 18.5zM12.5 12.5H21V21l-8.5-1.2z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    temp: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    gauge: '<circle cx="12" cy="13" r="8"/><path d="M12 13l3-3M10 2h4"/>'
  };
  function ic(nom, taille) { return '<svg class="i" viewBox="0 0 24 24"' + (taille ? ' style="width:' + taille + 'px;height:' + taille + 'px"' : '') + '>' + IC[nom] + '</svg>'; }
  function icPath(d0) { return '<svg class="i" viewBox="0 0 24 24"><path d="' + esc(d0) + '"/></svg>'; }
  var IC_FAMILLE = { Cpu: 'chip', Perf: 'bolt', Memory: 'ram', Storage: 'disk', Power: 'plug', Interface: 'layers', Privacy: 'eye', Ads: 'eye', System: 'win', Gaming: 'pad' };
  var IC_OPTION = { network: 'globe', background: 'layers', windowed: 'win' };
  // Logotype « Clutch » + X rouge (design/logo-clutchx), seul usage décoratif du rouge.
  var LOGO = '<svg viewBox="180 18.48 44.64 34.72" aria-hidden="true"><path d="M180 18.48h14.88l7.5 8.6H187.5zM187.5 44.49h14.88l-7.5 8.71H180zM209.76 18.48h14.88l-14.88 17.42 14.88 17.3h-14.88l-14.88-17.3z"/></svg>';
  // Filigrane : le X seul, blanc, très discret.
  var X_FILIGRANE = '<path fill="#fff" d="M0 0h135l68 78H68zM68 236h135l-68 79H0zM270 0h135L270 158l135 157H270L135 158z"/>';

  // ── État de la simulation ──
  // options : cases enregistrées avec le pack actif ; choix : cases changées et pas encore appliquées (null : aucune).
  var etat = { actifs: {}, pack: null, options: null, choix: null, page: 'Dashboard', famille: null, plage: 1, toastVu: false };
  var parId = {};
  var PAGES_JOUABLES = { Dashboard: 1, Tweaks: 1, Monitoring: 1 };

  function tweaksPage() { return data.tweaks.filter(function (tw) { return tw.pageTweaks; }); }
  function deFamille(cle) { return tweaksPage().filter(function (tw) { return tw.famille === cle; }); }
  function actif(id) { return !!etat.actifs[id]; }
  function nbActifs(liste) { return liste.filter(function (tw) { return actif(tw.id); }).length; }
  var ORDRE_IMPACT = { fort: 0, moyen: 1, leger: 2 };
  // Même règle que l'app (TweaksHubPage.Recommended) : inactifs, fiables, impact fort d'abord, sans redémarrage d'abord.
  function recommandes(liste) {
    return liste.filter(function (tw) { return !actif(tw.id) && tw.fiable; })
      .sort(function (a, b) { return (ORDRE_IMPACT[a.impact] - ORDRE_IMPACT[b.impact]) || ((a.redemarrage ? 1 : 0) - (b.redemarrage ? 1 : 0)); });
  }
  // Score : même barème que l'app (PcScoreService, exporté dans donnees.json), sur un PC de bureau réglé
  // par défaut. Un critère vaut son maximum dès qu'un de ses réglages est actif, sinon sa valeur par défaut.
  function score() {
    var tot = 0, pts = 0;
    data.score.criteres.forEach(function (c) {
      tot += c.max;
      pts += c.ids.some(actif) ? c.max : c.defaut;
    });
    return tot ? Math.round(pts * 100 / tot) : 0;
  }
  // Le pack « Jeu » : un socle toujours compris et trois options à cocher (mêmes règles que DashboardPage).
  function jeu() { return data.packs[0]; }
  function optionsGardees() {
    if (etat.pack) return etat.options;
    var c = {}; jeu().options.forEach(function (o) { c[o.cle] = o.cochee; }); return c;
  }
  function choixActuel() { return etat.choix || optionsGardees(); }
  function copie(c) { var r = {}; Object.keys(c).forEach(function (k) { r[k] = c[k]; }); return r; }
  function memeChoix(a, b) { return jeu().options.every(function (o) { return !!a[o.cle] === !!b[o.cle]; }); }
  function idsPack(choix) {
    return jeu().options.reduce(function (l, o) { return choix[o.cle] ? l.concat(o.tweaks) : l; }, jeu().socle.slice());
  }
  // Réglages rendus parce que leur option vient d'être décochée.
  function retires(choix) {
    if (!etat.pack) return [];
    var garde = idsPack(choix);
    return idsPack(etat.options).filter(function (id) { return garde.indexOf(id) < 0 && actif(id); });
  }
  function redemarre(id) { return !!(parId[id] && parId[id].redemarrage); }
  function attendRedemarrage(ids) { return ids.some(function (id) { return !actif(id) && redemarre(id); }); }

  // ── Construction de la fenêtre ──
  var win = document.getElementById('win');
  function ajuster() {
    var s = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    win.style.transform = 'scale(' + s + ')';
  }
  window.addEventListener('resize', ajuster);
  ajuster();

  fetch('donnees.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
    data = j; textes = j.textes;
    j.tweaks.forEach(function (tw) { parId[tw.id] = tw; });
    document.title = d('titre') + ' ' + j.version;
    monter();
  }).catch(function () { win.innerHTML = '<p class="charge">' + d('erreur') + '</p>'; });

  function monter() {
    win.innerHTML =
      '<div class="top">' +
        '<div class="brand" role="img" aria-label="ClutchX">Clutch' + LOGO + '</div>' +
        '<label class="search">' + ic('search', 18) + '<input id="q" type="search" autocomplete="off" placeholder="' + esc(t('Hist_JrSearch')) + '" aria-label="' + esc(t('Hist_JrSearch')) + '"><kbd>Ctrl K</kbd></label>' +
        '<div class="simu" title="' + esc(d('simu')) + '">' + d('simu') + '</div>' +
        '<div class="tools" aria-hidden="true"><span>' + ic('pad', 18) + '</span><span>' + ic('bell', 18) + '</span><span>PC</span></div>' +
        '<div class="wb" aria-hidden="true"><span>&#8211;</span><span>&#9633;</span><span>&#10005;</span></div>' +
      '</div>' +
      '<div class="res" id="res" role="listbox"></div>' +
      '<nav class="side" id="side" aria-label="Menu"></nav>' +
      '<main class="ct" id="ct"></main>' +
      '<div class="toasts" id="toasts" aria-live="polite"></div>';
    menu();
    recherche();
    aller('Dashboard');
    setInterval(tic, 1000);
  }

  function groupeDe(page) {
    return data.menu.filter(function (g) { return g.pages.some(function (p) { return p.cle === page; }); })[0];
  }

  function menu() {
    var side = document.getElementById('side');
    var g0 = groupeDe(etat.page);
    var h = '';
    data.menu.forEach(function (g) {
      if (g.separateur) h += '<div class="sep"></div>';
      var on = g === g0;
      h += '<button class="it' + (on ? ' on' : '') + '" data-page="' + g.pages[0].cle + '"' + (on ? ' aria-current="page"' : '') + '><span class="tl">' + icPath(g.icone) + '</span>' + esc(x(g.nom)) + '</button>';
      if (on && g.pages.length > 1) {
        h += '<div class="sub">';
        g.pages.forEach(function (p) {
          h += '<button data-page="' + p.cle + '"' + (p.cle === etat.page ? ' class="on" aria-current="page"' : '') + '>' + esc(x(p.nom)) + '</button>';
        });
        h += '</div>';
      }
    });
    h += '<svg class="deco" width="70" height="54" viewBox="0 0 405 315" aria-hidden="true">' + X_FILIGRANE + '</svg>';
    side.innerHTML = h;
    side.querySelectorAll('[data-page]').forEach(function (b) {
      b.addEventListener('click', function () { aller(b.getAttribute('data-page')); });
    });
  }

  function aller(page, famille) {
    etat.page = page;
    if (page === 'Tweaks') etat.famille = famille || null;
    menu();
    var ct = document.getElementById('ct');
    var cap = document.getElementById('cap');
    if (cap) cap.remove();
    if (PAGES_JOUABLES[page]) {
      ct.style.display = '';
      if (page === 'Dashboard') accueil();
      else if (page === 'Tweaks') tweaks();
      else surveillance();
    } else {
      ct.style.display = 'none';
      var c = document.createElement('div');
      c.id = 'cap'; c.className = 'cap';
      c.style.backgroundImage = 'url("captures/' + encodeURIComponent(page) + '.jpg")';
      c.setAttribute('role', 'img');
      var g = groupeDe(page), p = g && g.pages.filter(function (q) { return q.cle === page; })[0];
      c.setAttribute('aria-label', d('capture') + ' : ' + (p ? x(p.nom) : page));
      c.innerHTML = '<div class="cap-note">' + ic('eye', 15) + '<span><b>' + d('capture') + '</b> · ' + d('captureSous') + '</span></div>';
      win.insertBefore(c, document.getElementById('toasts'));
      // Capture absente (page refaite depuis) : on le dit au lieu de montrer un fond vide.
      var essai = new Image();
      essai.onerror = function () { c.className = 'cap cap-vide'; c.setAttribute('aria-label', d('captureAbsente')); c.innerHTML = '<p>' + d('captureAbsente') + '</p>'; };
      essai.src = 'captures/' + encodeURIComponent(page) + '.jpg';
    }
  }

  // ── Graphiques ──
  function anneau(val, taille, ep, coulFond, coul) {
    var r = (taille - ep) / 2, c = 2 * Math.PI * r;
    return '<svg width="' + taille + '" height="' + taille + '" viewBox="0 0 ' + taille + ' ' + taille + '" aria-hidden="true"><circle cx="' + taille / 2 + '" cy="' + taille / 2 + '" r="' + r + '" fill="none" stroke="' + coulFond + '" stroke-width="' + ep + '"/>' +
      '<circle class="arc" cx="' + taille / 2 + '" cy="' + taille / 2 + '" r="' + r + '" fill="none" stroke="' + coul + '" stroke-width="' + ep + '" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - val / 100)) + '" transform="rotate(-90 ' + taille / 2 + ' ' + taille / 2 + ')" style="transition:stroke-dashoffset .8s"/></svg>';
  }
  function courbe(points, l, h, min, max, coul, aire) {
    var n = points.length, pas = l / (n - 1);
    var pts = points.map(function (v, i) { return [i * pas, h - (v - min) / (max - min) * h]; });
    var dd = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < n; i++) {
      var p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2;
      dd += ' C' + mx + ' ' + p0[1] + ' ' + mx + ' ' + p1[1] + ' ' + p1[0] + ' ' + p1[1];
    }
    var der = pts[n - 1];
    return (aire ? '<path d="' + dd + ' L' + l + ' ' + h + ' L0 ' + h + 'Z" fill="url(#deg)"/>' : '') +
      '<path d="' + dd + '" fill="none" stroke="' + coul + '" stroke-width="2.4"/>' +
      (aire ? '<circle cx="' + der[0] + '" cy="' + der[1] + '" r="5" fill="' + coul + '"/>' : '');
  }
  function svgCourbes(series, l, h, min, max) {
    return '<svg viewBox="0 0 ' + l + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="deg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6F6F1" stop-opacity=".14"/><stop offset="1" stop-color="#F6F6F1" stop-opacity="0"/></linearGradient></defs>' +
      series.map(function (s) { return courbe(s.v, l, h, min, max, s.c, s.aire); }).join('') + '</svg>';
  }

  // Séries simulées : marche aléatoire bornée, une valeur par seconde.
  function serie(n, base, amp, min, max) {
    var v = [], c = base;
    for (var i = 0; i < n; i++) { c = Math.max(min, Math.min(max, c + (Math.random() - .5) * amp)); v.push(c); }
    return v;
  }
  function pousser(s, base, amp, min, max) {
    var c = s[s.length - 1] + (Math.random() - .5) * amp + (base - s[s.length - 1]) * .08;
    s.push(Math.max(min, Math.min(max, c))); s.shift();
  }
  var sim = {
    temp: serie(60, 52, 3, 40, 72), dpc: serie(40, .45, .12, .2, .9),
    cpu: serie(90, 18, 9, 3, 70), gpu: serie(90, 9, 7, 1, 60),
    ram: 11.8, disque: 388
  };

  // ── Accueil ──
  function salut() {
    var hh = new Date().getHours();
    return hh < 12 ? t('RHome_GreetMorning') : hh < 18 ? t('RHome_GreetAfternoon') : t('RHome_GreetEvening');
  }
  function accueil() {
    var ct = document.getElementById('ct');
    ct.innerHTML =
      '<header class="ph"><h1>' + esc(salut()) + '</h1><p>' + d('pc') + ' · ' + esc(f(t('RHome_Analyzed'), t('RHome_AgoNow'))) + '</p></header>' +
      '<div class="g-top">' +
        '<section class="c hero" id="hero"></section>' +
        '<section class="c"><div class="row"><span class="ic"><span class="tl">' + ic('gauge', 16) + '</span></span><span style="font-size:14.5px">' + esc(t('RHome_LatencyTitle')) + '</span><span class="sp"></span><span class="chip r">' + esc(t('RHome_DpcExcellent')) + '</span></div>' +
          '<div class="big" style="margin-top:16px" id="dpcV"></div><p class="mut" style="font-size:12.5px;margin-top:6px">' + esc(t('RHome_DpcSub')) + '</p>' +
          '<div class="chart" style="height:58px" id="dpcC"></div></section>' +
      '</div>' +
      '<div class="g-tiles">' +
        tuile('chip', t('RHome_Cpu'), 'cpuV', d('cpuSous'), 'cpuR') +
        tuile('gpu', t('RHome_Gpu'), 'gpuV', d('gpuSous'), 'gpuR') +
        tuile('ram', t('RHome_Ram'), 'ramV', f(t('RHome_RamOf'), 32, d('Go')), 'ramR') +
        tuile('disk', f(t('RHome_DiskOf'), 'C:'), 'dskV', f(t('RHome_DiskFreeOf'), d('To')), 'dskR') +
      '</div>' +
      '<div class="g-bas">' +
        '<section class="c"><div class="row"><span class="h2">' + esc(t('RHome_TempTitle')) + '</span><span class="sp"></span>' +
          '<div class="seg" role="group">' + [t('RHome_Range1h'), t('RHome_Range10m'), t('RHome_RangeLive')].map(function (lib, i) { return '<button data-pl="' + i + '"' + (i === etat.plage ? ' class="on"' : '') + '>' + esc(lib) + '</button>'; }).join('') + '</div></div>' +
          '<div class="row" style="margin-top:8px;align-items:baseline;gap:18px"><div class="big" id="tmpV"></div><span class="mut" id="tmpS"></span></div>' +
          '<div class="chart" style="top:150px" id="tmpC"></div></section>' +
        '<section class="c packs"><div class="h2" style="margin-bottom:8px">' + esc(t('RHome_PackTitle')) + '</div><div id="pks"></div>' +
          '<p class="mut3" style="font-size:12.5px;margin-top:8px">' + esc(t('RHome_PackFoot')) + '</p></section>' +
      '</div>';
    ct.querySelectorAll('[data-pl]').forEach(function (b) {
      b.addEventListener('click', function () { etat.plage = +b.getAttribute('data-pl'); ct.querySelectorAll('[data-pl]').forEach(function (o) { o.classList.toggle('on', o === b); }); majAccueil(); });
    });
    majAccueil(true);
  }
  function tuile(icone, nom, idV, sous, idR) {
    return '<section class="c tile"><div class="ic"><span class="tl">' + ic(icone, 16) + '</span>' + esc(nom) + '</div>' +
      '<div><div class="big" id="' + idV + '"></div><p class="mut3" style="font-size:12.5px;margin-top:8px">' + esc(sous) + '</p></div>' +
      '<div class="rg" id="' + idR + '"></div></section>';
  }
  function heroHtml() {
    var sc = score();
    var reco = recommandes(tweaksPage()).filter(function (tw) { return tw.impact === 'fort'; }).length;
    var titre = sc >= data.score.seuil ? t('RHome_HeroGood') : t('RHome_HeroCanGain');
    var sous = !etat.pack ? t('RHome_HeroNoPack') : reco === 0 ? f(t('RHome_AllSetSub'), t('RHome_AgoNow')) : reco === 1 ? t('RHome_HeroPendingOne') : f(t('RHome_HeroPending'), reco);
    return '<div class="ring">' + anneau(sc, 140, 12, '#2A2A2A', '#F6F6F1') + '<b>' + sc + '</b></div>' +
      '<div><span class="chip">' + esc(t('RHome_ScoreLabel')) + '</span><h2>' + esc(titre) + '</h2><p>' + esc(sous) + '</p>' +
      '<div class="row"><button class="btn pri" id="opt">' + ic('bolt', 16) + esc(t('RHome_OptimizeNow')) + '</button><button class="btn onr" id="det">' + esc(t('RHome_SeeDetail')) + '</button></div></div>';
  }
  function majAccueil(complet) {
    if (etat.page !== 'Dashboard') return;
    var hero = document.getElementById('hero');
    if (complet) {
      hero.innerHTML = heroHtml();
      document.getElementById('opt').addEventListener('click', function () { flux(1); });
      document.getElementById('det').addEventListener('click', function () { aller('Tweaks'); });
      packsAccueil();
    }
    var cpu = Math.round(sim.cpu[sim.cpu.length - 1]), gpu = Math.round(sim.gpu[sim.gpu.length - 1]);
    var dpc = sim.dpc[sim.dpc.length - 1], tmp = Math.round(sim.temp[sim.temp.length - 1]);
    set('dpcV', nb(dpc, 2) + '<small>%</small>');
    set('cpuV', cpu + '<small>%</small>'); set('cpuR', anneau(cpu, 60, 5, '#2A2A2A', '#F6F6F1') + '<b>' + cpu + '%</b>');
    set('gpuV', gpu + '<small>%</small>'); set('gpuR', anneau(gpu, 60, 5, '#2A2A2A', '#F6F6F1') + '<b>' + gpu + '%</b>');
    set('ramV', nb(sim.ram, 1) + '<small>' + d('Go') + '</small>'); set('ramR', anneau(sim.ram / 32 * 100, 60, 5, '#2A2A2A', '#F6F6F1') + '<b>' + Math.round(sim.ram / 32 * 100) + '%</b>');
    set('dskV', sim.disque + '<small>' + d('Go') + '</small>'); set('dskR', anneau(sim.disque / 10.24, 60, 5, '#2A2A2A', '#F6F6F1') + '<b>' + Math.round(sim.disque / 10.24) + '%</b>');
    var vue = etat.plage === 0 ? sim.temp : etat.plage === 1 ? sim.temp.slice(-30) : sim.temp.slice(-12);
    var moy = Math.round(vue.reduce(function (a, b) { return a + b; }, 0) / vue.length), pic = Math.round(Math.max.apply(null, vue));
    set('tmpV', tmp + '<small>°C</small>'); set('tmpS', esc(f(t('RHome_TempStats'), moy, pic)));
    var tc = document.getElementById('tmpC');
    if (tc) tc.innerHTML = svgCourbes([{ v: vue, c: '#F6F6F1', aire: true }], 700, 280, 38, 74);
    set('dpcC', svgCourbes([{ v: sim.dpc, c: '#F6F6F1', aire: true }], 320, 58, 0, 1.2));
  }
  function set(id, h) { var e = document.getElementById(id); if (e) e.innerHTML = h; }

  function infoOption(o) {
    return f(t('RHome_PackTweaks'), o.tweaks.length) + (attendRedemarrage(o.tweaks) ? ' · ' + t('RHome_PackReboot') : '');
  }
  function packsAccueil() {
    var p = jeu(), choix = choixActuel(), ids = idsPack(choix), change = !!etat.pack && !!etat.choix;
    var reboot = etat.pack && !change ? ids.some(redemarre) : attendRedemarrage(ids) || retires(choix).some(redemarre);
    var sous = [];
    if (etat.pack) sous.push(t('RHome_PackActiveLower'));
    if (reboot) sous.push(t('RHome_PackReboot'));
    if (!sous.length) sous.push(f(t('RHome_PackTweaks'), ids.length));
    var h = '<div class="pk" title="' + esc(x(p.desc)) + '"><span class="tl">' + ic('pad', 16) + '</span><div><b>' + esc(x(p.nom)) + '</b><em>' + esc(sous.join(' · ')) + '</em></div><span class="sp"></span>' +
      (etat.pack && !change ? '<span class="chip r">' + esc(t('RHome_ChipActive')) + '</span>'
        : '<button class="btn sec" data-pk>' + esc(change ? t('RHome_PackUpdate') : t('RHome_Switch')) + '</button>') + '</div>';
    p.options.forEach(function (o) {
      h += '<button class="pk op" role="checkbox" aria-checked="' + !!choix[o.cle] + '" data-op="' + o.cle + '" title="' + esc(x(o.desc)) + '"><span class="tl">' + ic(IC_OPTION[o.cle] || 'layers', 16) + '</span>' +
        '<span><b>' + esc(x(o.nom)) + '</b><em>' + esc(infoOption(o)) + '</em></span><span class="sp"></span><i class="cs"></i></button>';
    });
    var el = document.getElementById('pks');
    el.innerHTML = h;
    var b = el.querySelector('[data-pk]');
    if (b) b.addEventListener('click', function () { flux(3); });
    el.querySelectorAll('[data-op]').forEach(function (o) {
      o.addEventListener('click', function () {
        var c = copie(choixActuel()), k = o.getAttribute('data-op');
        c[k] = !c[k];
        etat.choix = memeChoix(c, optionsGardees()) ? null : c;
        packsAccueil();
        document.querySelector('#pks [data-op="' + k + '"]').focus();
      });
    });
  }

  // ── Tweaks ──
  function tweaks() {
    var ct = document.getElementById('ct');
    var tous = tweaksPage();
    ct.innerHTML =
      '<header class="ph"><h1>' + esc(t('ROpt_TweaksTitle')) + '</h1><p>' + esc(f(t('ROpt_TweaksSub'), nbActifs(tous), tous.length)) + '</p></header>' +
      '<div class="g-tw"><section class="c" style="display:flex;flex-direction:column;padding-bottom:10px" id="cats"></section>' +
      '<div style="display:flex;flex-direction:column;gap:18px;min-height:0"><section class="c hero pa" id="pa"></section><section class="c rec" style="flex:1" id="rec"></section></div></div>';
    if (etat.famille) famille(etat.famille); else categories();
    colonne();
  }
  function categories() {
    var el = document.getElementById('cats');
    var h = '<div class="h2" style="margin-bottom:14px">' + esc(t('ROpt_ByCategory')) + '</div><div class="liste">';
    data.familles.forEach(function (fa) {
      var liste = deFamille(fa.cle);
      if (!liste.length) return;
      var a = nbActifs(liste), r = recommandes(liste).length;
      h += '<button class="cat" data-fa="' + fa.cle + '"><span class="tl">' + ic(IC_FAMILLE[fa.cle] || 'layers', 16) + '</span>' +
        '<span><b>' + esc(x(fa.nom)) + '</b><em>' + esc(fa.sousGroupes.map(x).join(', ')) + '</em></span>' +
        '<span class="bar"><i style="width:' + (a / liste.length * 100) + '%"></i></span><span class="cnt">' + a + ' / ' + liste.length + '</span>' +
        (r ? '<span class="reco r">' + esc(f(r === 1 ? t('ROpt_RecOne') : t('ROpt_RecMany'), r)) + '</span>' : '<span class="reco">' + ic('check', 14) + esc(t('ROpt_WellTuned')) + '</span>') +
        '<span class="mut3">' + ic('chev', 16) + '</span></button>';
    });
    el.innerHTML = h + '</div>';
    el.querySelectorAll('[data-fa]').forEach(function (b) { b.addEventListener('click', function () { etat.famille = b.getAttribute('data-fa'); famille(etat.famille); }); });
  }
  function libImpact(tw) { return tw.impact === 'fort' ? t('ROpt_ImpactHigh') : tw.impact === 'moyen' ? t('ROpt_ImpactMedium') : t('ROpt_ImpactLow'); }
  function libRisque(tw) { return tw.risque === 'eleve' ? t('Risk_High') : tw.risque === 'moyen' ? t('Risk_Medium') : t('Risk_Low'); }
  function famille(cle, eclairer) {
    var fa = data.familles.filter(function (q) { return q.cle === cle; })[0];
    var liste = deFamille(cle);
    var el = document.getElementById('cats');
    var r = recommandes(liste).slice(0, 6);
    var h = '<div class="row"><button class="retour" id="ret">' + ic('back', 14) + esc(t('ROpt_AllCategories')) + '</button></div>' +
      '<div class="row" style="margin-bottom:6px"><span class="h2">' + esc(x(fa.nom)) + '</span><span class="mut3">' + esc(f(t('ROpt_DrSub'), nbActifs(liste), liste.length, r.length ? f(r.length === 1 ? t('ROpt_RecOne') : t('ROpt_RecMany'), recommandes(liste).length) : t('ROpt_WellTuned'))) + '</span><span class="sp"></span>' +
      (r.length ? '<button class="btn pri" id="optf">' + ic('bolt', 15) + esc(t('ROpt_Optimize')) + '</button>' : '') + '</div><div class="liste" id="lst">';
    var groupes = {};
    var ordre = [];
    liste.forEach(function (tw) { var k = tw.sousGroupe ? x(tw.sousGroupe) : ''; if (!groupes[k]) { groupes[k] = []; ordre.push(k); } groupes[k].push(tw); });
    ordre.forEach(function (k) {
      if (k) h += '<div class="sg">' + esc(k) + '</div>';
      groupes[k].forEach(function (tw) {
        h += '<div class="tw" id="tw-' + tw.id + '"><div><b>' + esc(x(tw.nom)) + '</b><p>' + esc(x(tw.court)) + '</p></div><div class="tags">' +
          '<span class="chip' + (tw.impact === 'fort' ? ' r' : '') + '">' + esc(libImpact(tw)) + '</span>' +
          (tw.risque !== 'faible' ? '<span class="chip' + (tw.risque === 'eleve' ? ' a' : '') + '">' + esc(libRisque(tw)) + '</span>' : '') +
          (tw.redemarrage ? '<span class="chip">' + esc(t('ROpt_Reboot')) + '</span>' : '') + '</div>' +
          '<button class="sw" role="switch" aria-checked="' + actif(tw.id) + '" aria-label="' + esc(x(tw.nom)) + '" data-tw="' + tw.id + '"></button></div>';
      });
    });
    el.innerHTML = h + '</div>';
    document.getElementById('ret').addEventListener('click', function () { etat.famille = null; categories(); });
    var o = document.getElementById('optf');
    if (o) o.addEventListener('click', function () { cascade(r, x(fa.nom)); });
    el.querySelectorAll('[data-tw]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-tw');
        if (actif(id)) delete etat.actifs[id]; else etat.actifs[id] = true;
        b.setAttribute('aria-checked', actif(id));
        premierToast();
        entete(); colonne();
      });
    });
    if (eclairer) {
      var ligne = document.getElementById('tw-' + eclairer);
      if (ligne) { ligne.scrollIntoView({ block: 'center' }); ligne.classList.add('flash'); }
    }
  }
  function entete() {
    var p = document.querySelector('.ph p'), tous = tweaksPage();
    if (p && etat.page === 'Tweaks') p.textContent = f(t('ROpt_TweaksSub'), nbActifs(tous), tous.length);
  }
  function colonne() {
    var pa = document.getElementById('pa'), rec = document.getElementById('rec');
    if (!pa) return;
    if (etat.pack) {
      var p = jeu(), ids = idsPack(etat.options), nr = ids.filter(redemarre).length;
      pa.innerHTML = '<span class="chip" style="align-self:flex-start">' + esc(t('ROpt_PackActive')) + '</span><h3>' + esc(x(p.nom)) + '</h3>' +
        '<p>' + esc(f(t('ROpt_PackCount'), ids.length)) + ' · ' + esc(nr === 0 ? t('ROpt_PackNoReboot') : f(nr === 1 ? t('ROpt_PackRebootOne') : t('ROpt_PackRebootMany'), nr)) + '</p>' +
        '<button class="btn pri" id="chp">' + ic('layers', 15) + esc(t('ROpt_ChangePack')) + '</button>';
    } else {
      pa.innerHTML = '<span class="chip" style="align-self:flex-start">' + esc(t('ROpt_PackActive')) + '</span><h3>' + esc(t('ROpt_PackNone')) + '</h3>' +
        '<p>' + esc(t('ROpt_NoPackSub')) + '</p><button class="btn pri" id="chp">' + ic('layers', 15) + esc(t('ROpt_ChoosePack')) + '</button>';
    }
    document.getElementById('chp').addEventListener('click', function () { flux(2); });
    var liste = recommandes(tweaksPage()).slice(0, 4);
    var h = '<div class="h2" style="margin-bottom:12px">' + esc(t('ROpt_Recommended')) + '</div>';
    if (!liste.length) h += '<p class="mut">' + esc(t('ROpt_NothingLeft')) + '</p>';
    liste.forEach(function (tw) {
      var fa = data.familles.filter(function (q) { return q.cle === tw.famille; })[0];
      h += '<div class="ri"><div><b title="' + esc(x(tw.nom)) + '">' + esc(x(tw.nom)) + '</b><em>' + esc((fa ? x(fa.nom) : '') + ' · ' + libImpact(tw).toLowerCase()) + '</em></div>' +
        '<button class="btn sec" data-act="' + tw.id + '">' + esc(t('ROpt_Enable')) + '</button></div>';
    });
    rec.innerHTML = h;
    rec.querySelectorAll('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        etat.actifs[b.getAttribute('data-act')] = true;
        premierToast();
        rafraichirTweaks();
      });
    });
  }
  function rafraichirTweaks() {
    if (etat.page !== 'Tweaks') return;
    entete(); colonne();
    if (etat.famille) famille(etat.famille); else categories();
  }

  // ── Surveillance ──
  function surveillance() {
    var ct = document.getElementById('ct');
    ct.innerHTML =
      '<header class="ph"><h1>' + esc(t('RDiag_MonTitle')) + '</h1><p>' + esc(t('RDiag_MonSub')) + '</p><div class="act"><span class="chip r dot">' + esc(t('RDiag_Live')) + '</span></div></header>' +
      '<div class="g-mon">' +
        '<div><span class="mut">' + esc(t('RDiag_Cpu')) + '</span><div class="big" id="mCpu"></div><p id="mCpuS"></p></div>' +
        '<div><span class="mut">' + esc(t('RDiag_Gpu')) + '</span><div class="big" id="mGpu"></div><p id="mGpuS"></p></div>' +
        '<div><span class="mut">' + esc(t('RDiag_Memory')) + '</span><div class="big" id="mRam"></div><p>' + esc(f(t('RHome_RamOf'), 32, d('Go'))) + '</p></div>' +
        '<div><span class="mut">' + esc(t('RDiag_TempMax')) + '</span><div class="big" id="mTmp"></div><p>' + d('gpuSous') + '</p></div>' +
      '</div>' +
      '<div class="g-mb"><section class="c"><div class="row"><span class="h2">' + esc(t('RDiag_LoadLive')) + '</span><span class="sp"></span>' +
          '<div class="seg"><button>' + d('min1') + '</button><button class="on">' + d('min5') + '</button><button>' + d('min15') + '</button></div></div>' +
          '<div class="leg"><span style="--c:#F6F6F1">' + esc(t('RDiag_Gpu')) + '</span><span style="--c:#8A8A84">' + esc(t('RDiag_Cpu')) + '</span></div>' +
          '<div class="chart" style="top:110px" id="mC"></div></section>' +
        '<section class="c" style="display:flex;flex-direction:column"><span class="mut3" style="font-size:12.5px">' + esc(t('RDiag_LiveAnalysis')) + '</span>' +
          '<div class="h2" style="font-size:20px;margin:8px 0">' + esc(t('Mon2_HeadWatching')) + '</div><p class="mut" style="margin-bottom:14px">' + esc(t('Mon2_SubWatching')) + '</p>' +
          '<div class="kv"><span>' + esc(t('RDiag_CpuMargin')) + '</span><b id="mMarge"></b></div>' +
          '<div class="kv"><span>' + esc(t('RDiag_ThermalMargin')) + '</span><b id="mTh"></b></div>' +
          '<button class="btn sec" style="margin-top:auto;justify-content:center" id="stress">' + esc(t('RDiag_RunStress')) + '</button></section></div>';
    ct.querySelectorAll('.seg button').forEach(function (b) { b.addEventListener('click', function () { ct.querySelectorAll('.seg button').forEach(function (o) { o.classList.toggle('on', o === b); }); majSurveillance(); }); });
    document.getElementById('stress').addEventListener('click', function () { aller('StressTest'); });
    majSurveillance();
  }
  function majSurveillance() {
    if (etat.page !== 'Monitoring') return;
    var cpu = Math.round(sim.cpu[sim.cpu.length - 1]), gpu = Math.round(sim.gpu[sim.gpu.length - 1]), tmp = Math.round(sim.temp[sim.temp.length - 1]);
    var picC = Math.round(Math.max.apply(null, sim.cpu)), picG = Math.round(Math.max.apply(null, sim.gpu));
    set('mCpu', cpu + '<small>%</small>'); set('mCpuS', esc(d('cpuSous')) + ' · max ' + picC + ' %');
    set('mGpu', gpu + '<small>%</small>'); set('mGpuS', esc(d('gpuSous')) + ' · max ' + picG + ' %');
    set('mRam', nb(sim.ram, 1) + '<small>' + d('Go') + '</small>');
    set('mTmp', tmp + '<small>°C</small>');
    set('mMarge', (100 - cpu) + ' %'); var th = 90 - tmp; set('mTh', esc(th >= 20 ? t('RDiag_MarginComfort') : th >= 8 ? t('RDiag_MarginOk') : t('RDiag_MarginLow')));
    var seg = document.querySelector('.g-mb .seg .on'), n = seg ? [30, 60, 90][[].indexOf.call(seg.parentNode.children, seg)] : 60;
    set('mC', svgCourbes([{ v: sim.cpu.slice(-n), c: '#8A8A84' }, { v: sim.gpu.slice(-n), c: '#F6F6F1', aire: true }], 760, 420, 0, 100));
  }

  // ── Battement d'une seconde : les mesures simulées avancent ──
  function tic() {
    if (document.hidden) return;
    pousser(sim.temp, 52, 3, 40, 72); pousser(sim.dpc, .45, .1, .2, .9);
    pousser(sim.cpu, 18, 10, 3, 70); pousser(sim.gpu, 9, 8, 1, 60);
    sim.ram = Math.max(9, Math.min(16, sim.ram + (Math.random() - .5) * .3));
    if (etat.page === 'Dashboard') majAccueil(false);
    else if (etat.page === 'Monitoring') majSurveillance();
  }

  // ── Notifications ──
  function toast(titre, texte) {
    var z = document.getElementById('toasts');
    var e = document.createElement('div');
    e.className = 'toast'; e.innerHTML = '<b>' + esc(titre) + '</b><p>' + esc(texte) + '</p>';
    z.appendChild(e);
    setTimeout(function () { e.remove(); }, 5200);
  }
  function premierToast() {
    if (etat.toastVu) return;
    etat.toastVu = true;
    toast(d('toastTitre'), d('toastTexte'));
  }

  // ── Application simulée (point de restauration, puis tweak par tweak) ──
  function appliquer(ids, titre, fini, nRetires) {
    var dlg = ouvrir('<h2>' + esc(titre) + '</h2><div class="an"><span id="apl">' + esc(t('RHome_RestorePointRunning')) + '</span><div class="bar"><i id="apb" style="width:0"></i></div></div>', false);
    var i = 0, n = ids.length, pas = REDUIT ? 0 : Math.max(25, Math.min(70, 1600 / Math.max(1, n)));
    setTimeout(function suivant() {
      if (i < n) {
        etat.actifs[ids[i]] = true; i++;
        var l = document.getElementById('apl'), b = document.getElementById('apb');
        if (l) l.textContent = f(t('ROpt_Applying'), i, n);
        if (b) b.style.width = (i / n * 100) + '%';
        setTimeout(suivant, pas);
      } else {
        fermer(dlg);
        toast(nRetires ? f(t('RHome_PackDoneToast'), titre, n, nRetires) : f(n === 1 ? t('ROpt_AppliedOne') : t('ROpt_AppliedMany'), n), d('fin'));
        if (fini) fini();
        rafraichir();
      }
    }, REDUIT ? 0 : 700);
  }
  function rafraichir() {
    if (etat.page === 'Dashboard') majAccueil(true);
    else if (etat.page === 'Tweaks') rafraichirTweaks();
  }
  function cascade(liste, portee) {
    var ids = liste.map(function (tw) { return tw.id; });
    var h = '<h2>' + esc(f(t('ROpt_CascadeTitle'), portee)) + '</h2><p class="mut">' + esc(f(liste.length === 1 ? t('ROpt_CascadeSubOne') : t('ROpt_CascadeSubMany'), liste.length)) + '</p><div class="chk" style="grid-template-columns:1fr">' +
      '<div class="grp">' + liste.map(function (tw) { return '<div class="ck" aria-checked="true"><i></i>' + esc(x(tw.nom)) + '<span class="chip' + (tw.impact === 'fort' ? ' r' : '') + '">' + esc(libImpact(tw)) + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="pied"><span class="sp"></span><button class="btn sec" data-x>' + esc(t('ROpt_Cancel')) + '</button><button class="btn pri" id="go">' + esc(f(ids.length === 1 ? t('ROpt_ApplyOne') : t('ROpt_ApplyMany'), ids.length)) + '</button></div>';
    var dlg = ouvrir(h, true);
    dlg.querySelector('#go').addEventListener('click', function () { fermer(dlg); appliquer(ids, f(t('ROpt_CascadeTitle'), portee)); });
  }

  // ── « Optimiser mon PC » : analyse, choix des options, vérification, comme dans l'app ──
  function flux(etape) {
    var choix = copie(choixActuel());
    var coches = {};
    var dlg = ouvrir('', true);
    function etapes(n) {
      var lib = [t('RHome_FlowStep1'), t('RHome_FlowStep2'), t('RHome_FlowStep3')];
      return '<div class="steps">' + lib.map(function (l, i) {
        var s = i + 1 < n ? 'done' : i + 1 === n ? 'now' : '';
        return '<div class="' + s + '"><b>' + esc(l) + '</b>' + esc(s === 'done' ? t('RHome_StepDone') : s === 'now' ? t('RHome_StepNow') : t('RHome_StepNext')) + '</div>';
      }).join('') + '</div>';
    }
    function tete(n) { return '<div><h2>' + esc(t('RHome_FlowTitle')) + '</h2><p class="mut">' + esc(t('RHome_FlowSub')) + '</p></div>' + etapes(n); }
    function e1() {
      dlg.innerHTML = tete(1) + '<div class="an"><span>' + esc(t('RHome_FlowAnalysing')) + '</span><div class="bar"><i id="anb" style="width:0;transition:width 1.4s linear"></i></div></div>';
      requestAnimationFrame(function () { requestAnimationFrame(function () { var b = document.getElementById('anb'); if (b) b.style.width = '100%'; }); });
      setTimeout(function () { if (dlg.isConnected) e2(); }, REDUIT ? 300 : 1500);
    }
    function kv(cle, val) { return '<div class="kv"><span>' + esc(cle) + '</span><b>' + esc(val) + '</b></div>'; }
    function e2() {
      var p = jeu(), ids = idsPack(choix);
      var reboot = attendRedemarrage(ids) || retires(choix).some(redemarre);
      var risque = ids.filter(function (id) { return parId[id] && parId[id].risque === 'eleve'; });
      var actuel = etat.pack ? t('RHome_FlowActivePrefix') + x(p.nom) + t('RHome_FlowActiveSuffix') : t('RHome_FlowNoActive');
      var h = tete(2) + '<div><div class="h2">' + esc(t('RHome_FlowChooseTitle')) + '</div><p class="mut" style="margin-top:4px">' + esc(t('RHome_FlowOptionsSub')) + '</p></div><div class="duo">' +
        '<div class="pkc">' + (etat.pack ? '<span class="chip r" style="position:absolute;right:16px;top:16px">' + esc(t('RHome_ActiveNow')) + '</span>' : '') +
          '<span class="tl">' + ic('pad', 16) + '</span><h3>' + esc(x(p.nom)) + '</h3><p>' + esc(x(p.desc)) + '</p>' +
          kv(t('RHome_KvTweaks'), ids.length) + kv(t('RHome_KvReboot'), reboot ? t('RHome_Yes') : t('RHome_No')) +
          kv(t('RHome_KvSecurity'), risque.length ? t('Risk_High') : t('RHome_None')) + '</div><div class="ops">';
      p.options.forEach(function (o) {
        h += '<button class="opc" role="checkbox" aria-checked="' + !!choix[o.cle] + '" data-op="' + o.cle + '"><span class="tl">' + ic(IC_OPTION[o.cle] || 'layers', 16) + '</span>' +
          '<span><b>' + esc(x(o.nom)) + '</b><span>' + esc(x(o.desc)) + '</span><em>' + esc(infoOption(o)) + '</em></span><i class="cs"></i></button>';
      });
      h += '</div></div><div class="pied"><span class="note">' + esc(actuel) + '</span><span class="sp"></span><button class="btn sec" data-x>' + esc(t('ROpt_Cancel')) + '</button><button class="btn pri" id="cont">' + esc(t('RHome_Continue')) + '</button></div>';
      dlg.innerHTML = h;
      dlg.querySelectorAll('[data-op]').forEach(function (b) {
        b.addEventListener('click', function () { var k = b.getAttribute('data-op'); choix[k] = !choix[k]; e2(); dlg.querySelector('[data-op="' + k + '"]').focus(); });
      });
      dlg.querySelector('#cont').addEventListener('click', e3);
      liaisons();
    }
    // L'aperçu ne liste que ce qui reste à appliquer, comme dans l'app.
    function e3() {
      coches = {};
      idsPack(choix).forEach(function (id) { if (parId[id] && !actif(id)) coches[id] = parId[id].risque !== 'eleve'; });
      rendre3();
    }
    function rendre3() {
      var p = jeu(), liste = Object.keys(coches), ancien = retires(choix);
      var risque = liste.filter(function (id) { return parId[id].risque === 'eleve'; }).map(function (id) { return x(parId[id].nom); });
      var noms = p.options.filter(function (o) { return choix[o.cle]; }).map(function (o) { return x(o.nom); });
      var groupes = {}, ordre = [];
      liste.forEach(function (id) {
        var tw = parId[id];
        var fa = data.familles.filter(function (q) { return q.cle === tw.famille; })[0];
        var k = fa ? x(fa.nom) : (tw.sousGroupe ? x(tw.sousGroupe) : tw.famille);
        if (!groupes[k]) { groupes[k] = []; ordre.push(k); }
        groupes[k].push(tw);
      });
      var n = liste.filter(function (id) { return coches[id]; }).length, m = liste.length;
      var h = tete(3) + '<div class="row"><span class="mut">' + esc(t('RHome_FlowVerifyLabel')) + '</span><b style="font-size:15px">' + esc(x(p.nom)) + '</b><span class="sp"></span>' +
        '<span class="note">' + esc(t('RHome_KvRestorePoint')) + ' : ' + esc(t('RHome_KvRestorePointVal')) + '</span></div>' +
        '<p class="note">' + esc(t('RHome_KvOptions')) + ' : ' + esc(noms.length ? noms.join(', ') : t('RHome_None')) + ' · ' + esc(risque.length ? f(t('RHome_SecYes'), risque.join(', ')) : t('RHome_SecNone')) +
        (ancien.length ? ' · ' + esc(t('RHome_KvToRevert')) + ' : ' + ancien.length : '') + '</p>' +
        (m || ancien.length ? '' : '<p class="mut">' + esc(f(t('Dash_AlreadyAppliedBody'), x(p.nom))) + '</p>') + '<div class="chk">';
      ordre.forEach(function (k) {
        var g = groupes[k], c = g.filter(function (tw) { return coches[tw.id]; }).length;
        h += '<div class="grp"><h4>' + esc(k) + '<span>' + c + '/' + g.length + '</span></h4>' + g.map(function (tw) {
          return '<button class="ck" role="checkbox" aria-checked="' + !!coches[tw.id] + '" data-ck="' + tw.id + '"><i class="cs"></i>' + esc(x(tw.nom)) +
            (tw.risque === 'eleve' ? '<span class="chip a">' + esc(t('Risk_High')) + '</span>' : tw.redemarrage ? '<span class="chip">' + esc(t('ROpt_Reboot')) + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      });
      h += '</div><div class="pied">' + (m ? '<span><b>' + n + '</b> ' + esc(f(t('RHome_PstSelectedOf'), m).trim()) + '</span>' : '') + '<span class="sp"></span><button class="btn sec" data-x>' + esc(t('ROpt_Cancel')) + '</button>' +
        '<button class="btn pri" id="apply"' + (n || ancien.length ? '' : ' disabled') + '>' + ic('check', 15) + esc(ancien.length || !n ? t('RHome_PackUpdate') : n === 1 ? t('RHome_PstApplyOne') : f(t('RHome_PstApplyN'), n)) + '</button></div>';
      dlg.innerHTML = h;
      dlg.querySelectorAll('[data-ck]').forEach(function (b) {
        b.addEventListener('click', function () { var id = b.getAttribute('data-ck'); coches[id] = !coches[id]; var s = dlg.querySelector('.chk').scrollTop; rendre3(); dlg.querySelector('.chk').scrollTop = s; dlg.querySelector('[data-ck="' + id + '"]').focus(); });
      });
      dlg.querySelector('#apply').addEventListener('click', function () {
        var ids = liste.filter(function (id) { return coches[id]; });
        ancien.forEach(function (id) { delete etat.actifs[id]; });
        fermer(dlg);
        appliquer(ids, x(p.nom), function () { etat.pack = p.cle; etat.options = copie(choix); etat.choix = null; }, ancien.length);
      });
      liaisons();
    }
    function liaisons() { dlg.querySelectorAll('[data-x]').forEach(function (b) { b.addEventListener('click', function () { fermer(dlg); }); }); }
    if (etape === 1) e1(); else if (etape === 2) e2(); else e3();
  }

  // ── Fenêtres par-dessus ──
  var ouverte = null;
  function ouvrir(h, fermable) {
    var v = document.createElement('div');
    v.className = 'voile';
    v.innerHTML = '<div class="dlg" role="dialog" aria-modal="true">' + h + '</div>';
    win.appendChild(v);
    var dlg = v.firstChild;
    dlg._voile = v; dlg._fermable = fermable;
    if (fermable) v.addEventListener('click', function (e) { if (e.target === v) fermer(dlg); });
    ouverte = dlg;
    return dlg;
  }
  function fermer(dlg) { if (dlg && dlg._voile) dlg._voile.remove(); if (ouverte === dlg) ouverte = null; }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ouverte && ouverte._fermable) fermer(ouverte);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { var q = document.getElementById('q'); if (q) { e.preventDefault(); q.focus(); } }
  });

  // ── Recherche (comme Ctrl K dans l'app : tweaks et pages) ──
  function sansAccent(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function recherche() {
    var q = document.getElementById('q'), res = document.getElementById('res');
    function fermerRes() { res.classList.remove('open'); res.innerHTML = ''; }
    q.addEventListener('input', function () {
      var v = sansAccent(q.value.trim());
      if (v.length < 2) return fermerRes();
      var pages = [];
      data.menu.forEach(function (g) { g.pages.forEach(function (p) { if (sansAccent(x(p.nom)).indexOf(v) >= 0) pages.push(p); }); });
      var tws = tweaksPage().filter(function (tw) { return sansAccent(x(tw.nom)).indexOf(v) >= 0 || sansAccent(x(tw.court)).indexOf(v) >= 0; }).slice(0, 7);
      var h = pages.slice(0, 3).map(function (p) { return '<button data-pg="' + p.cle + '"><b>' + esc(x(p.nom)) + '</b></button>'; }).join('') +
        tws.map(function (tw) { var fa = data.familles.filter(function (q2) { return q2.cle === tw.famille; })[0]; return '<button data-tr="' + tw.id + '"><b>' + esc(x(tw.nom)) + '</b><em>' + esc(fa ? x(fa.nom) : '') + '</em></button>'; }).join('');
      if (!h) return fermerRes();
      res.innerHTML = h; res.classList.add('open');
      res.querySelectorAll('[data-pg]').forEach(function (b) { b.addEventListener('click', function () { fermerRes(); q.value = ''; aller(b.getAttribute('data-pg')); }); });
      res.querySelectorAll('[data-tr]').forEach(function (b) {
        b.addEventListener('click', function () {
          var tw = parId[b.getAttribute('data-tr')];
          fermerRes(); q.value = '';
          aller('Tweaks', tw.famille);
          famille(tw.famille, tw.id);
        });
      });
    });
    q.addEventListener('keydown', function (e) { if (e.key === 'Escape') { q.value = ''; fermerRes(); q.blur(); } if (e.key === 'Enter') { var b = res.querySelector('button'); if (b) b.click(); } });
    document.addEventListener('click', function (e) { if (!res.contains(e.target) && e.target !== q) fermerRes(); });
  }

  if (APERCU) document.documentElement.classList.add('apercu');
})();
