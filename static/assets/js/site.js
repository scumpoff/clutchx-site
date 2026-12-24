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
      burger.addEventListener('click', function () {
        var ouvert = nav.classList.toggle('open');
        burger.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open');
          burger.setAttribute('aria-expanded', 'false');
          burger.focus();
        }
      });
    }

    // ── Sous-menus du menu principal : clic, toucher, clavier (Échap, flèches), survol par le CSS ──
    var dds = [].slice.call(document.querySelectorAll('.nav .dd'));
    function fermerDd(sauf) {
      dds.forEach(function (d) {
        if (d !== sauf && d.classList.contains('open')) {
          d.classList.remove('open');
          d.querySelector('.dd-b').setAttribute('aria-expanded', 'false');
        }
      });
    }
    dds.forEach(function (d) {
      var b = d.querySelector('.dd-b');
      b.addEventListener('click', function () {
        var ouvert = d.classList.toggle('open');
        b.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
        fermerDd(d);
      });
      d.addEventListener('keydown', function (e) {
        var liens = [].slice.call(d.querySelectorAll('.dd-m a'));
        var i = liens.indexOf(document.activeElement);
        if (e.key === 'Escape' && d.classList.contains('open')) {
          e.stopPropagation();
          fermerDd(null);
          b.focus();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!d.classList.contains('open')) { d.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
          (liens[i + 1] || liens[0]).focus();
        } else if (e.key === 'ArrowUp' && i >= 0) {
          e.preventDefault();
          (i > 0 ? liens[i - 1] : b).focus();
        }
      });
      d.addEventListener('focusout', function (e) {
        if (!d.contains(e.relatedTarget) && window.innerWidth > 960) fermerDd(null);
      });
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.nav .dd')) fermerDd(null);
    });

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

    // ── Interface vivante : réglages activés un par un, puis tout annulé ──
    var demo = document.querySelector('.demo');
    if (demo) {
      var lignes = [].slice.call(demo.querySelectorAll('.win-list li'));
      var journal = demo.querySelector('[data-k=log]');
      var compteur = demo.querySelector('[data-k=count]');
      var toast = demo.querySelector('[data-k=toast]');
      var toastTxt = toast && toast.querySelector('span');
      var annuler = demo.querySelector('[data-k=undo]');
      var d = demo.dataset;
      var majCompte = function () {
        var n = lignes.filter(function (l) { return l.classList.contains('on'); }).length;
        if (compteur) compteur.textContent = (n < 2 && d.countOne ? d.countOne : d.count).replace('{n}', n);
      };
      var noter = function (nom, retour) {
        var li = document.createElement('li');
        if (retour) li.className = 'back';
        li.innerHTML = '<i></i><span></span><em></em>';
        li.querySelector('span').textContent = nom;
        li.querySelector('em').textContent = retour ? d.undone : d.saved;
        journal.insertBefore(li, journal.firstChild);
        while (journal.children.length > 4) journal.removeChild(journal.lastChild);
      };
      var montrer = function (txt) {
        if (!toast) return;
        toastTxt.textContent = txt;
        toast.classList.add('show');
        setTimeout(function () { toast.classList.remove('show'); }, 2200);
      };
      var nom = function (l) { return l.querySelector('b').textContent; };
      majCompte();
      if (!reduit) {
        var visible = false, minuteur = null, etape = 0;
        var visibles = function () { return lignes.filter(function (l) { return l.offsetParent !== null; }); };
        var suite = function () {
          if (!visible || document.hidden) { minuteur = null; return; }
          var liste = visibles();
          var eteintes = liste.filter(function (l) { return !l.classList.contains('on'); });
          var delai = 1400;
          if (etape === 0 && eteintes.length) {
            var l = eteintes[0];
            l.classList.add('on', 'flash');
            setTimeout(function () { l.classList.remove('flash'); }, 700);
            if (liste.length - eteintes.length === 0) montrer(d.toastOn);
            noter(nom(l), false);
            majCompte();
          } else if (etape === 0) {
            etape = 1; delai = 1600;
          } else if (etape === 1) {
            annuler.classList.add('press');
            setTimeout(function () { annuler.classList.remove('press'); }, 260);
            etape = 2; delai = 380;
          } else {
            var allumees = liste.filter(function (l) { return l.classList.contains('on'); });
            if (allumees.length) {
              var a = allumees[allumees.length - 1];
              a.classList.remove('on');
              noter(nom(a), true);
              majCompte();
              delai = 420;
              if (allumees.length === 1) { montrer(d.toastOff); delai = 2600; etape = 0; }
            }
          }
          minuteur = setTimeout(suite, delai);
        };
        var lancer = function () { if (!minuteur && visible && !document.hidden) minuteur = setTimeout(suite, 900); };
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (e) {
            visible = e[0].isIntersecting;
            demo.classList.toggle('live', visible);
            lancer();
          }, { threshold: 0.25 }).observe(demo);
        }
        document.addEventListener('visibilitychange', lancer);

      }
    }

    // ── En-tête : filet visible dès qu'on a défilé ──
    var haut = document.querySelector('.top');
    var prog = document.querySelector('.gx-prog i');
    var stick = document.querySelector('[data-stick]');
    var prix = document.getElementById('prix');
    var auDefilement = function () {
      if (haut) haut.classList.toggle('sc', window.scrollY > 10);
      if (prog) {
        // menu C : filet rouge de lecture sous la barre
        var max = document.documentElement.scrollHeight - window.innerHeight;
        prog.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : '0');
      }
      if (stick && prix) {
        // barre d'achat mobile : après le héros, cachée quand la carte de prix est à l'écran
        var r = prix.getBoundingClientRect();
        stick.classList.toggle('on', window.scrollY > window.innerHeight * 0.8 && (r.top > window.innerHeight || r.bottom < 0));
      }
    };
    window.addEventListener('scroll', auDefilement, { passive: true });
    auDefilement();

    // ── Choix du problème : un panneau à la fois (sans JS, les quatre restent lisibles) ──
    var pb = document.querySelector('[data-pb]');
    if (pb) {
      var seg = pb.querySelector('.pb-seg');
      var panneaux = [].slice.call(pb.querySelectorAll('.pb-p'));
      var choisir = function (i) {
        panneaux.forEach(function (p, k) { p.classList.toggle('on', k === i); });
        [].forEach.call(seg.children, function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      };
      panneaux.forEach(function (p, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = p.getAttribute('data-label');
        b.setAttribute('aria-controls', p.id || (p.id = 'pb-p' + i));
        b.addEventListener('click', function () { choisir(i); });
        seg.appendChild(b);
      });
      choisir(0);
    }

    // ── Étapes en onglets : la liste devient onglets + capture, avec avance automatique ──
    var gal = document.querySelector('[data-gal]');
    if (gal) {
      var etapes = [].slice.call(gal.children);
      var boite = document.createElement('div');
      boite.className = 'gal-js';
      var onglets = document.createElement('div');
      onglets.className = 'gal-tabs';
      onglets.setAttribute('role', 'tablist');
      onglets.setAttribute('aria-label', fr ? 'Étapes' : 'Steps');
      var vue = document.createElement('div');
      vue.className = 'gal-view';
      etapes.forEach(function (li, i) {
        var o = document.createElement('button');
        o.type = 'button';
        o.className = 'gal-tab';
        o.id = 'gal-t' + i;
        o.setAttribute('role', 'tab');
        o.setAttribute('aria-controls', 'gal-v' + i);
        var b = document.createElement('b'), s = document.createElement('span');
        b.textContent = li.querySelector('h3').textContent;
        s.textContent = li.querySelector('p').textContent;
        o.appendChild(b); o.appendChild(s);
        onglets.appendChild(o);
        var f = li.querySelector('figure');
        f.id = 'gal-v' + i;
        f.setAttribute('role', 'tabpanel');
        f.setAttribute('aria-labelledby', o.id);
        vue.appendChild(f);
      });
      // les boutons de la rubrique (démo, vidéo, fonctionnalités) passent sous les onglets, dans la même colonne
      var cote = document.createElement('div');
      cote.className = 'gal-side';
      cote.appendChild(onglets);
      var boutonsGal = gal.parentNode.querySelector('.how-btns');
      if (boutonsGal) cote.appendChild(boutonsGal);
      boite.appendChild(cote); boite.appendChild(vue);
      gal.parentNode.replaceChild(boite, gal);
      var cour = 0, minut = null, visibleGal = false;
      var tabs = [].slice.call(onglets.children), vues = [].slice.call(vue.children);
      var montrerEtape = function (i, focus) {
        cour = (i + tabs.length) % tabs.length;
        tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === cour ? 'true' : 'false'); t.tabIndex = k === cour ? 0 : -1; });
        vues.forEach(function (v, k) { v.classList.toggle('on', k === cour); });
        if (focus) tabs[cour].focus();
        planifier();
      };
      var planifier = function () {
        clearTimeout(minut);
        if (!reduit && visibleGal && !boite.classList.contains('paused')) minut = setTimeout(function () { montrerEtape(cour + 1); }, 6000);
      };
      onglets.addEventListener('click', function (e) { var t = e.target.closest('.gal-tab'); if (t) montrerEtape(tabs.indexOf(t)); });
      onglets.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); montrerEtape(cour + 1, true); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); montrerEtape(cour - 1, true); }
      });
      // pause au survol et dès que le clavier entre dans les onglets
      boite.addEventListener('pointerenter', function () { boite.classList.add('paused'); clearTimeout(minut); });
      boite.addEventListener('pointerleave', function () { boite.classList.remove('paused'); planifier(); });
      boite.addEventListener('focusin', function () { boite.classList.add('paused'); clearTimeout(minut); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) { visibleGal = e[0].isIntersecting; boite.classList.toggle('live', visibleGal); planifier(); }, { threshold: 0.3 }).observe(boite);
      }
      montrerEtape(0);
    }

    // ── Chiffres qui montent une fois visibles ──
    // ── Effets (planche design/planches-effets) : rien ne bouge si l'utilisateur a demandé moins d'animations ──
    if (!reduit) {
      // E3 : la bande de jeux défile en continu. Les copies servent seulement à boucler :
      // cachées aux lecteurs d'écran et sorties de la navigation au clavier.
      [].forEach.call(document.querySelectorAll('[data-defile]'), function (d) {
        var liste = d.querySelector('ul');
        if (!liste) return;
        [].slice.call(liste.children).forEach(function (li) {
          var copie = li.cloneNode(true);
          copie.setAttribute('aria-hidden', 'true');
          [].forEach.call(copie.querySelectorAll('a'), function (a) { a.setAttribute('tabindex', '-1'); });
          [].forEach.call(copie.querySelectorAll('img'), function (im) { im.alt = ''; });
          liste.appendChild(copie);
        });
        d.classList.add('anime');
      });

      // E5 : halo qui suit la souris dans la carte prix (souris seulement, pas au doigt)
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        [].forEach.call(document.querySelectorAll('.pr-card'), function (c) {
          c.addEventListener('pointermove', function (e) {
            var r = c.getBoundingClientRect();
            c.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
            c.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
          });
        });
      }

      // E7 : parallaxe légère du haut de l'accueil, une mise à jour par image au plus (grands écrans à la souris)
      var hx = document.querySelector('.hx');
      if (hx && window.matchMedia('(min-width: 961px) and (pointer: fine)').matches) {
        var prevu = false;
        var bouger = function () { prevu = false; hx.style.setProperty('--par', Math.min(Math.round(window.scrollY), 1000)); };
        window.addEventListener('scroll', function () { if (!prevu) { prevu = true; requestAnimationFrame(bouger); } }, { passive: true });
      }
    }

    // ── Effets supplémentaires E16 à E20 (planche design/planches-effets) : coupés si l'utilisateur a demandé moins d'animations ──
    if (!reduit) {
      var souris = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      // E16 : au premier survol (ou focus) d'une carte de jeu, son visuel se charge puis apparaît derrière le logo.
      // Rien n'est téléchargé tant qu'on ne survole pas : aucun poids en plus sur téléphone.
      var charger = function (e) {
        var a = e.target.closest && e.target.closest('.jeu');
        var f = a && a.querySelector('.jeu-fond[data-src]');
        if (!f) return;
        var im = new Image();
        im.alt = ''; im.decoding = 'async';
        im.onload = function () { f.classList.add('pret'); };
        im.src = f.getAttribute('data-src');
        f.removeAttribute('data-src');
        f.appendChild(im);
      };
      [].forEach.call(document.querySelectorAll('.jeux-l'), function (l) {
        l.addEventListener('pointerover', charger);
        l.addEventListener('focusin', charger);
      });

      // E17 : la ligne d'analyse passe une fois sur la capture de l'app quand elle devient visible
      var cadre = document.querySelector('.hx .ph-shot .frame');
      if (cadre && 'IntersectionObserver' in window) {
        var oc = new IntersectionObserver(function (e) {
          if (e[0].isIntersecting) { cadre.classList.add('scan'); oc.disconnect(); }
        }, { threshold: 0.35 });
        oc.observe(cadre);
      }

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

    // ── E11 : les chiffres roulent comme un compteur quand la bande apparaît ──
    var chiffres = document.querySelectorAll('.stats b[data-to]');
    if (!reduit && chiffres.length && 'IntersectionObserver' in window) {
      var colonne = '';
      for (var n = 0; n <= 9; n++) colonne += '<span>' + n + '</span>';
      [].forEach.call(chiffres, function (b) {
        var texte = b.textContent.trim();
        b.innerHTML = '<span class="vh">' + texte + '</span><span class="od" aria-hidden="true">' + texte.split('').map(function (ch) {
          return /\d/.test(ch) ? '<span class="od-c" data-v="' + ch + '">' + colonne + '</span>' : '<span>' + ch + '</span>';
        }).join('') + '</span>';
      });
      var obs = new IntersectionObserver(function (e) {
        e.forEach(function (x) {
          if (!x.isIntersecting) return;
          obs.unobserve(x.target);
          [].forEach.call(x.target.querySelectorAll('.od-c'), function (c, k) {
            setTimeout(function () { c.style.setProperty('--d', c.getAttribute('data-v')); }, 90 * k);
          });
        });
      }, { threshold: 0.6 });
      [].forEach.call(chiffres, function (c) { obs.observe(c); });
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

    // ── Bouton « Voir en vidéo » (accueil) : la vidéo se lit en place sous le bouton, sans quitter la page.
    //    Sans JS, le lien ouvre simplement le fichier. Version anglaise : fichier -en, sinon le français (data-repli). ──
    // La démo et la vidéo s'ouvrent au même endroit : en ouvrir une referme l'autre.
    var fermerPanneaux = function () {
      [].forEach.call(document.querySelectorAll('a[data-video],a[data-demo]'), function (b) {
        var p = document.getElementById(b.getAttribute('data-video') || b.getAttribute('data-demo'));
        if (!p || p.hidden) return;
        var v = p.querySelector('video');
        if (v) v.pause();
        p.hidden = true;
        b.setAttribute('aria-expanded', 'false');
      });
    };

    // ── Bouton « Essayer la démo » (accueil) : sur ordinateur, la démo s'ouvre en place, chargée au premier clic ;
    //    sur téléphone ou sans JS, le lien mène à la page de la démo. ──
    [].forEach.call(document.querySelectorAll('a[data-demo]'), function (btn) {
      var bloc = document.getElementById(btn.getAttribute('data-demo'));
      var cadre = bloc && bloc.querySelector('iframe[data-src]');
      if (!cadre) return;
      var grand = window.matchMedia('(min-width: 961px)');
      btn.addEventListener('click', function (e) {
        if (!grand.matches) return;
        e.preventDefault();
        var ouvrir = bloc.hidden;
        fermerPanneaux();
        if (!ouvrir) return;
        if (!cadre.getAttribute('src')) cadre.setAttribute('src', cadre.getAttribute('data-src'));
        bloc.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        bloc.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'nearest' });
      });
    });

    [].forEach.call(document.querySelectorAll('a[data-video]'), function (btn) {
      var bloc = document.getElementById(btn.getAttribute('data-video'));
      var video = bloc && bloc.querySelector('video');
      if (!video) return;
      var soon = bloc.querySelector('.soon');
      var vertical = window.matchMedia('(max-width: 640px) and (orientation: portrait)').matches;
      var essais = vertical
        ? [bloc.getAttribute('data-src-vertical'), bloc.getAttribute('data-repli-vertical'), bloc.getAttribute('data-src'), bloc.getAttribute('data-repli')]
        : [bloc.getAttribute('data-src'), bloc.getAttribute('data-repli')];
      essais = essais.filter(function (x) { return x; });
      var pret = false;
      var montrer = function (ouvert) {
        bloc.hidden = !ouvert;
        btn.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      };
      var charger = function (k) {
        if (k >= essais.length) { if (soon) soon.hidden = false; return; }
        fetch(essais[k], { method: 'HEAD' }).then(function (r) {
          if (!r.ok) throw new Error('absente');
          if (/9x16/.test(essais[k])) bloc.classList.add('vertical');
          var affiche = video.getAttribute('data-poster');
          if (affiche) video.poster = Math.min(window.innerWidth, 1200) * (window.devicePixelRatio || 1) <= 720 ? affiche.replace(/\.jpg$/, '-720.jpg') : affiche;
          video.setAttribute('src', essais[k]);
          video.setAttribute('controls', '');
          pret = true;
          var p = video.play();
          if (p && p.catch) p.catch(function () { /* lecture refusée par le navigateur : les contrôles restent là */ });
        }).catch(function () { charger(k + 1); });
      };
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (!bloc.hidden) { video.pause(); montrer(false); return; }
        fermerPanneaux();
        montrer(true);
        if (!pret) charger(0); else video.play();
        bloc.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'nearest' });
      });
    });

    // ── Vidéo showroom : chargée seulement si le fichier existe ──
    document.querySelectorAll('.showroom[data-src]:not(.video-app)').forEach(function (bloc) {
      var video = bloc.querySelector('video');
      var soon = bloc.querySelector('.soon');
      if (!video) return;
      var vertical = window.matchMedia('(max-width: 640px) and (orientation: portrait)').matches;
      var src = vertical && bloc.getAttribute('data-src-vertical') ? bloc.getAttribute('data-src-vertical') : bloc.getAttribute('data-src');
      fetch(src, { method: 'HEAD' }).then(function (r) {
        if (!r.ok) throw new Error('absente');
        if (vertical && src === bloc.getAttribute('data-src-vertical')) bloc.classList.add('vertical');
        // même choix que le srcset de la capture : 720 px sur petit écran, sinon 1440 px
        var affiche = video.getAttribute('data-poster');
        if (affiche) video.poster = Math.min(window.innerWidth, 1200) * (window.devicePixelRatio || 1) <= 720 ? affiche.replace(/\.jpg$/, '-720.jpg') : affiche;
        video.setAttribute('src', src);
        video.setAttribute('controls', '');
        if (soon) soon.hidden = true;
        var img = bloc.querySelector('img');
        if (img) img.hidden = true;
      }).catch(function () { /* la capture reste affichée avec la mention « bientôt » */ });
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
        if (champ('sha')) champ('sha').textContent = info.sha256 || '?';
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
