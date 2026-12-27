/* ClutchX · comportements du site. Aucun cookie, aucun stockage, aucun traceur.
   Le site reste entièrement lisible sans JavaScript. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');
  var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fr = root.lang !== 'en';

  function pret(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  pret(function () {
    // ── Menu mobile ──
    var burger = document.querySelector('.burger');
    var nav = document.getElementById('nav');
    if (burger && nav) {
      // Menu ouvert : la page derrière est inerte, ni le clavier ni un lecteur d'écran n'y entre.
      var derriere = document.querySelectorAll('.skip, .gx-bas, main, .pd');
      var ouvrirMenu = function (oui) {
        nav.classList.toggle('open', oui);
        burger.setAttribute('aria-expanded', oui ? 'true' : 'false');
        [].forEach.call(derriere, function (x) { x.inert = oui; });
      };
      burger.addEventListener('click', function () { ouvrirMenu(!nav.classList.contains('open')); });
      // Un lien touché ferme le menu, même s'il mène à une ancre de la page déjà ouverte ; le navigateur suit le lien ensuite.
      nav.addEventListener('click', function (e) { if (e.target.closest('a[href]')) ouvrirMenu(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('open')) { ouvrirMenu(false); burger.focus(); }
      });
      // Fenêtre élargie : le menu redevient la barre du haut, la page ne doit pas rester inerte.
      var large = window.matchMedia && window.matchMedia('(min-width: 961px)');
      if (large && large.addEventListener) large.addEventListener('change', function () { if (large.matches) ouvrirMenu(false); });
    }

    // ── Apparition au défilement ──
    var aMontrer = document.querySelectorAll('.rv');
    if (!reduit && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      aMontrer.forEach(function (el) { io.observe(el); });
    } else {
      aMontrer.forEach(function (el) { el.classList.add('in'); });
    }

    // ── En-tête : filet visible dès qu'on a défilé ──
    var haut = document.querySelector('.top');
    var prog = document.querySelector('.gx-prog i');
    var auDefilement = function () {
      if (haut) haut.classList.toggle('sc', window.scrollY > 10);
      if (prog) {
        // menu C : filet rouge de lecture sous la barre
        var max = document.documentElement.scrollHeight - window.innerHeight;
        prog.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : '0');
      }
    };
    window.addEventListener('scroll', auDefilement, { passive: true });
    auDefilement();

    // ── Effets E18 à E20 (planche design/planches-effets) : coupés si l'utilisateur a demandé moins d'animations ──
    if (!reduit) {
      var souris = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      // E18 : chaque titre de rubrique se dévoile une fois, derrière un trait rouge, quand il arrive à l'écran
      var titres = document.querySelectorAll('.sec-h .h2');
      if (titres.length && 'IntersectionObserver' in window) {
        // on observe le bloc du titre, pas le titre : masqué tant qu'il n'est pas dévoilé, il ne serait jamais « visible »
        var ot = new IntersectionObserver(function (e) {
          e.forEach(function (x) {
            if (!x.isIntersecting) return;
            var h = x.target.querySelector('.h2.dv'); if (h) h.classList.add('go');
            ot.unobserve(x.target);
          });
        }, { rootMargin: '0px 0px -15% 0px' });
        [].forEach.call(titres, function (t) {
          // un titre déjà à l'écran au chargement reste tel quel : on ne cache jamais ce qu'on lit déjà
          if (t.getBoundingClientRect().top < window.innerHeight) return;
          t.classList.add('dv'); ot.observe(t.parentNode);
        });
      }

      // E19 : la carte survolée s'incline vers la souris (pas au doigt)
      if (souris) {
        [].forEach.call(document.querySelectorAll('.card.hov'), function (c) {
          c.addEventListener('pointermove', function (e) {
            var r = c.getBoundingClientRect(), kx = (e.clientX - r.left) / r.width, ky = (e.clientY - r.top) / r.height;
            c.style.setProperty('--ry', ((kx - .5) * 12).toFixed(1) + 'deg');
            c.style.setProperty('--rx', ((.5 - ky) * 12).toFixed(1) + 'deg');
            c.style.setProperty('--gx', Math.round(kx * 100) + '%');
            c.style.setProperty('--gy', Math.round(ky * 100) + '%');
            c.classList.add('incl');
          });
          c.addEventListener('pointerleave', function () { c.classList.remove('incl'); });
        });
      }

      // E20 : barre de lecture sous le menu, sur les pages assez longues
      var tete = document.querySelector('.top');
      if (tete && document.documentElement.scrollHeight > window.innerHeight * 2) {
        var barre = document.createElement('div');
        barre.className = 'lu';
        barre.setAttribute('aria-hidden', 'true');
        tete.appendChild(barre);
        var luPrevu = false;
        var lire = function () {
          luPrevu = false;
          var h = document.documentElement.scrollHeight - window.innerHeight;
          barre.style.setProperty('--lu', h > 0 ? Math.min(1, window.scrollY / h).toFixed(4) : 0);
        };
        window.addEventListener('scroll', function () { if (!luPrevu) { luPrevu = true; requestAnimationFrame(lire); } }, { passive: true });
        window.addEventListener('resize', lire);
        lire();
      }
    }

    // ── Désinscription des e-mails : le jeton est dans l'ancre (#j=…), jamais envoyé au site ──
    var desinscr = document.querySelector('[data-desinscription]');
    if (desinscr) {
      var jeton = (location.hash.match(/(?:^#|&)j=([0-9a-f]{32,128})(?:&|$)/) || [])[1];
      var api = desinscr.getAttribute('data-desinscription');
      if (!jeton || !/^https:\/\//.test(api)) {
        desinscr.setAttribute('data-state', 'invalid');
      } else {
        desinscr.setAttribute('data-state', 'ready');
        var confirmer = desinscr.querySelector('[data-confirm]');
        confirmer.addEventListener('click', function () {
          confirmer.disabled = true;
          // Requête simple (sans pré-vérification CORS). Corps « source=page » : le serveur la compte
          // comme un clic sur le lien, distinct du désabonnement en un clic des messageries.
          fetch(api + '?j=' + jeton, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'source=page' }).then(function (r) {
            if (r.status === 404) { desinscr.setAttribute('data-state', 'invalid'); return; }
            if (!r.ok) throw new Error('serveur');
            desinscr.setAttribute('data-state', 'done');
            // Le jeton a servi : il quitte l'adresse et l'historique. Avant, il reste, pour pouvoir réessayer en rechargeant.
            history.replaceState(null, '', location.pathname);
          }).catch(function () {
            confirmer.disabled = false;
            desinscr.setAttribute('data-state', 'error');
          });
        });
      }
    }

    // ── Page de la démo : l'app garde sa vraie largeur (1440) et se met à l'échelle du cadre ──
    [].forEach.call(document.querySelectorAll('.demo-cadre[data-echelle]'), function (c) {
      var fit = function () { if (c.clientWidth) c.style.setProperty('--k', c.clientWidth / 1440); };
      fit(); addEventListener('resize', fit);
    });

    // ── Bouton « Copier » (chemin du dossier dans le guide antivirus) ──
    document.querySelectorAll('.copy button[data-copy]').forEach(function (b) {
      var lib = b.querySelector('span');
      var initial = lib ? lib.textContent : '';
      b.addEventListener('click', function () {
        var texte = b.getAttribute('data-copy');
        var ok = function () {
          if (lib) lib.textContent = fr ? 'Copié' : 'Copied';
          setTimeout(function () { if (lib) lib.textContent = initial; }, 1800);
        };
        // Presse-papiers refusé ou absent : le chemin est sélectionné, il reste à faire Ctrl + C.
        var refus = function () {
          var c = b.parentNode.querySelector('code'), s = window.getSelection && getSelection();
          if (c && s) s.selectAllChildren(c);
          if (lib) lib.textContent = fr ? 'Fais Ctrl + C' : 'Press Ctrl + C';
          setTimeout(function () { if (lib) lib.textContent = initial; }, 4000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(ok, refus); else refus();
      });
    });

    // ── Achat : ouvert seulement si une version est en ligne (décision du 16/12/2026). build.py ferme
    //    déjà les boutons sans version publiée ; ce contrôle couvre une version retirée ou absente du site. ──
    var achats = document.querySelectorAll('a[href^="https://buy.polar.sh/"]');
    if (achats.length && location.protocol === 'https:') {
      fetch('/telechargement/infos.json', { method: 'HEAD', cache: 'no-cache' }).then(function (r) {
        if (r.ok) return;
        achats.forEach(function (lien) {
          var s = document.createElement('span');
          s.className = lien.className + ' off';
          s.setAttribute('data-achat-ferme', '');
          s.setAttribute('aria-disabled', 'true');
          var long = fr ? 'Disponible avec la première version publique' : 'Available with the first public release';
          s.title = long;
          s.textContent = /\bsm\b/.test(lien.className) ? (fr ? 'Première version à venir' : 'First release coming') : long;
          lien.replaceWith(s);
        });
      }).catch(function () { /* réseau : les liens restent tels quels */ });
    }

    // ── Fichier servi par le site (kit de réparation) : bouton désactivé tant qu'il n'est pas en ligne ──
    document.querySelectorAll('a[data-fichier]').forEach(function (lien) {
      var u = new URL(lien.href);   // même site : chemin relatif, valable aussi sur une copie d'essai
      fetch(u.host === 'clutchx.fr' ? u.pathname : u.href, { method: 'HEAD', cache: 'no-cache' }).then(function (r) {
        if (r.status !== 404) return;
        lien.setAttribute('aria-disabled', 'true');
        lien.removeAttribute('href');
        var absent = lien.closest('.btns') && lien.closest('.btns').parentNode.querySelector('[data-absent]');
        if (absent) absent.hidden = false;
      }).catch(function () { /* réseau : le lien reste tel quel */ });
    });

    // ── Kit de réparation : version et empreinte du fichier servi, affichées quand le site les connaît ──
    var kit = document.querySelector('[data-kit]');
    if (kit) {
      fetch(kit.getAttribute('data-kit'), { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (info) {
        if (!info || !info.kit_sha256) return;
        kit.querySelector('[data-k=version]').textContent = info.version;
        kit.querySelector('[data-k=size]').textContent = (info.kit_taille / 1048576).toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 1 }) + (fr ? ' Mo' : ' MB');
        kit.querySelector('[data-k=sha]').textContent = info.kit_sha256.toUpperCase();
        kit.hidden = false;
      }).catch(function () { /* réseau : le bloc reste caché */ });
    }

    // ── Téléchargement : dernière version servie par le site (telechargement/infos.json,
    //    écrit à la mise en ligne par outils/telechargement.py) ──
    var etat = document.querySelector('[data-release]');
    if (etat) {
      var bouton = document.querySelector('[data-download]');
      var champ = function (nom) { return etat.querySelector('[data-f=' + nom + ']'); };
      fetch(etat.getAttribute('data-release'), { cache: 'no-cache' }).then(function (r) {
        if (r.status === 404) throw new Error('aucune');
        if (!r.ok) throw new Error('réseau');
        return r.json();
      }).then(function (info) {
        if (!info || !info.version) throw new Error('aucune');
        champ('version').textContent = info.version;
        champ('date').textContent = new Date(info.publiee_le).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        champ('size').textContent = (info.taille / 1048576).toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 1 }) + (fr ? ' Mo' : ' MB');
        if (champ('sha')) champ('sha').textContent = (info.sha256 || '?').toUpperCase();   // comme Get-FileHash
        etat.setAttribute('data-state', 'ok');
      }).catch(function (e) {
        if (e.message === 'aucune') {
          etat.setAttribute('data-state', 'none');
          if (bouton) { bouton.setAttribute('aria-disabled', 'true'); bouton.removeAttribute('href'); }
        } else {
          etat.setAttribute('data-state', 'error');
        }
      });
    }
  });
})();
