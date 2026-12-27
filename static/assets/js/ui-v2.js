/* ClutchX · effets des pages v2 (data-fx). Provisoire : la bibliothèque « motion » de la session 11
   reprendra les mêmes attributs. Rien ne bouge sous prefers-reduced-motion. */
(function () {
  'use strict';
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var souris = window.matchMedia && window.matchMedia('(hover:hover)').matches;
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* apparition au défilement */
  var vus = $$('[data-fx~=apparait]');
  if (calme || !('IntersectionObserver' in window)) vus.forEach(function (e) { e.classList.add('vu'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    vus.forEach(function (e) { io.observe(e); });
  }

  /* lueur qui suit la souris sur les bords */
  $$('[data-fx~=lueur]').forEach(function (e) {
    e.addEventListener('pointermove', function (ev) {
      var r = e.getBoundingClientRect();
      e.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
      e.style.setProperty('--my', (ev.clientY - r.top) + 'px');
    });
  });

  /* inclinaison au survol (souris seulement) */
  if (!calme && souris) {
    $$('[data-fx~=tilt]').forEach(function (e) {
      e.addEventListener('pointermove', function (ev) {
        var r = e.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        e.style.transform = 'perspective(1200px) rotateY(' + (x * 8).toFixed(2) + 'deg) rotateX(' + (-y * 6).toFixed(2) + 'deg)';
      });
      e.addEventListener('pointerleave', function () { e.style.transform = ''; });
    });
  }

  /* défilement : app qui se redresse (data-fx=redresse), rail qui se remplit (data-fx=rail) */
  var redresse = $$('[data-fx~=redresse]'), rails = $$('[data-fx~=rail]');
  function defile() {
    var h = window.innerHeight;
    redresse.forEach(function (e) {
      var p = Math.min(1, Math.max(0, 1 - e.getBoundingClientRect().top / (h * 0.9)));
      e.style.setProperty('--rx', (24 * (1 - p)).toFixed(2) + 'deg');
      e.style.setProperty('--sc', (0.92 + 0.08 * p).toFixed(3));
    });
    rails.forEach(function (e) {
      var r = e.getBoundingClientRect(), p = Math.min(1, Math.max(0, (h * 0.75 - r.top) / (r.height + h * 0.2)));
      var fil = e.querySelector('.fil');
      if (fil) fil.style.setProperty('--p', (p * 100).toFixed(1) + '%');
      $$('.et', e).forEach(function (et, i, t) { et.classList.toggle('vu', p >= i / t.length + 0.02); });
    });
  }
  if (calme) rails.forEach(function (e) { $$('.et', e).forEach(function (et) { et.classList.add('vu'); }); });
  else if (redresse.length || rails.length) {
    var att = false;
    window.addEventListener('scroll', function () {
      if (!att) { att = true; requestAnimationFrame(function () { att = false; defile(); }); }
    }, { passive: true });
    window.addEventListener('resize', defile);
    defile();
  }

  /* onglets (role=tablist) ; data-fx=vitrine : le survol change aussi l'écran */
  $$('[role=tablist]').forEach(function (liste) {
    var bts = $$('[role=tab]', liste);
    function choisir(b, focus) {
      bts.forEach(function (x) {
        var on = x === b;
        x.setAttribute('aria-selected', on ? 'true' : 'false');
        x.tabIndex = on ? 0 : -1;
        var p = document.getElementById(x.getAttribute('aria-controls'));
        if (p) { if (p.tagName === 'IMG') p.classList.toggle('o', on); else p.hidden = !on; }
      });
      if (focus) b.focus();
    }
    bts.forEach(function (b, i) {
      b.addEventListener('click', function () { choisir(b); });
      b.addEventListener('keydown', function (ev) {
        var k = ev.key, j = (k === 'ArrowDown' || k === 'ArrowRight') ? i + 1 : (k === 'ArrowUp' || k === 'ArrowLeft') ? i - 1 : null;
        if (j === null) return;
        ev.preventDefault();
        choisir(bts[(j + bts.length) % bts.length], true);
      });
      if (souris && liste.matches('[data-fx~=vitrine]')) b.addEventListener('pointerenter', function () { choisir(b); });
    });
  });

  /* copier une commande */
  $$('[data-copier]').forEach(function (b) {
    b.addEventListener('click', function () {
      var cible = document.getElementById(b.getAttribute('data-copier'));
      if (!cible || b.dataset.dit) return;
      var fr = document.documentElement.lang !== 'en', t = b.textContent;
      var dit = function (mot, ms) { b.dataset.dit = '1'; b.textContent = mot; setTimeout(function () { b.textContent = t; delete b.dataset.dit; }, ms); };
      /* copie refusée par le navigateur : le texte est sélectionné, il reste à faire Ctrl + C */
      var refus = function () { getSelection().selectAllChildren(cible); dit(fr ? 'Fais Ctrl + C' : 'Press Ctrl + C', 4000); };
      if (!navigator.clipboard) return refus();
      navigator.clipboard.writeText(cible.textContent.trim()).then(function () { dit(b.getAttribute('data-ok') || (fr ? 'Copié' : 'Copied'), 1600); }, refus);
    });
  });

  /* barre d'action flottante : visible une fois le hero passé, cachée près du pied de page */
  var flot = document.querySelector('[data-fx~=flot]'), hero = document.querySelector('[data-fx~=hero]'), pied = document.querySelector('.pd, .foot');
  if (flot && hero && 'IntersectionObserver' in window) {
    var hv = true, pv = false;
    var maj = function () { flot.classList.toggle('cache', hv || pv); };
    new IntersectionObserver(function (es) { hv = es[0].isIntersecting; maj(); }).observe(hero);
    if (pied) new IntersectionObserver(function (es) { pv = es[0].isIntersecting; maj(); }).observe(pied);
  }

  /* liste d'attente (fonction liste-attente, contrat de la session 10 du 18/12/2026) :
     <form data-attente data-api="…" data-langue="fr" data-source="obtenir" data-m-ok="…">.
     200 dans tous les cas valides (aucune énumération des adresses). Sans data-api : renvoi vers le Discord. */
  var heure = function () { return window.performance ? performance.now() : Date.now(); }, t0 = heure();
  $$('form[data-attente]').forEach(function (f) {
    var api = f.getAttribute('data-api'), sortie = f.querySelector('.retour');
    var dire = function (cle, bon) { sortie.textContent = f.getAttribute('data-m-' + cle) || ''; sortie.className = 'retour ' + (bon ? 'ok' : 'ko'); };
    /* champ refusé : marqué et relié au message, jusqu'à la saisie suivante */
    var faute = function (champ, cle) {
      dire(cle);
      sortie.id = sortie.id || 'attente-retour';
      champ.setAttribute('aria-invalid', 'true');
      champ.setAttribute('aria-describedby', sortie.id);
      champ.focus();
    };
    f.addEventListener('input', function (ev) { ev.target.removeAttribute('aria-invalid'); ev.target.removeAttribute('aria-describedby'); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var email = f.querySelector('input[type=email]'), ok = f.querySelector('input[name=accepte]'), piege = f.querySelector('input[name=piege]');
      if (!email.value || !email.checkValidity()) { faute(email, 'invalide'); return; }
      if (!ok.checked) { faute(ok, 'consentement'); return; }
      if (!api) { dire('bientot'); return; }
      var bt = f.querySelector('button[type=submit]');
      bt.disabled = true;
      var corps = {
        action: 'inscrire', email: email.value.trim(), langue: f.getAttribute('data-langue') || 'fr',
        accepte: true, consentement: ok.value, source: f.getAttribute('data-source') || 'site',
        piege: piege ? piege.value : ''
      };
      /* moins de 3 s après l'affichage, le serveur croit à un robot et jette la demande sans le dire : on attend */
      new Promise(function (suite) { setTimeout(suite, Math.max(0, 3200 - (heure() - t0))); })
        .then(function () {
          corps.delai = Math.round(heure() - t0);
          return fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
        })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j || {} }; }); })
        .then(function (x) {
          if (x.s === 200) { dire('ok', true); f.reset(); return; }
          var e = x.j.error;
          if (e === 'email') faute(email, 'invalide');
          else if (e === 'consentement') faute(ok, 'consentement');
          else dire(x.s === 429 ? 'limite' : x.s === 503 ? 'indisponible' : 'erreur');
        })
        .catch(function () { dire('erreur'); })
        .then(function () { bt.disabled = false; });
    });
  });

  /* page de confirmation : lit #j=<64 hex>, l'efface de l'adresse, puis confirme au clic seulement
     (les antivirus de messagerie ouvrent les liens : l'ouverture seule ne prouve aucun accord) */
  var conf = document.querySelector('[data-confirmer]');
  if (conf) {
    var m = /(?:^#|&)j=([0-9a-f]{64})(?:&|$)/.exec(location.hash);
    var etat = function (e) {
      $$('[data-etat]', conf).forEach(function (p) {
        p.hidden = p.getAttribute('data-etat') !== e;
        var t = !p.hidden && p.getAttribute('data-titre-etat');   // le grand titre dit le résultat, lui aussi
        if (t) conf.querySelector('h1').textContent = t;
      });
    };
    if (!m) etat('inconnu');
    else {
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      etat('pret');
      conf.querySelector('[data-confirmer-clic]').addEventListener('click', function () {
        etat('attente');
        fetch(conf.getAttribute('data-api'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'confirmer', jeton: m[1] })
        })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .then(function (j) {
            var e = j && j.etat;
            etat(e === 'confirme' || e === 'deja_confirme' ? 'confirme' : e === 'expire' || e === 'desinscrit' ? e : e === 'inconnu' ? 'inconnu' : 'erreur');
          })
          .catch(function () { etat('erreur'); });
      });
    }
  }
})();
