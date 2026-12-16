/* Unlag · comportements du site. Aucun cookie, aucun stockage, aucun traceur.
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

    // ── Reflet qui suit la souris sur les cartes ──
    if (!reduit) {
      document.querySelectorAll('.card.hov').forEach(function (c) {
        c.addEventListener('pointermove', function (e) {
          var r = c.getBoundingClientRect();
          c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
          c.style.setProperty('--my', (e.clientY - r.top) + 'px');
        });
      });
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

        // La fenêtre se redresse quand on fait défiler la page
        var scene = demo.closest('.stage');
        var enCours = false;
        var incliner = function () {
          enCours = false;
          var r = scene.getBoundingClientRect();
          var p = Math.min(1, Math.max(0, (window.innerHeight - r.top) / (window.innerHeight * 0.9)));
          demo.style.setProperty('--tilt', (10 - 10 * p).toFixed(2) + 'deg');
          demo.style.setProperty('--sc', (0.96 + 0.04 * p).toFixed(3));
        };
        window.addEventListener('scroll', function () { if (!enCours) { enCours = true; requestAnimationFrame(incliner); } }, { passive: true });
        incliner();
      }
    }

    // ── Chiffres qui montent une fois visibles ──
    var chiffres = document.querySelectorAll('.stats b[data-to]');
    if (!reduit && chiffres.length && 'IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (e) {
        e.forEach(function (x) {
          if (!x.isIntersecting) return;
          obs.unobserve(x.target);
          var el = x.target, fin = +el.dataset.to, suf = el.dataset.suffix || '', t0 = null;
          var pas = function (t) {
            if (!t0) t0 = t;
            var k = Math.min(1, (t - t0) / 1100);
            el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))) + (k === 1 ? suf : '');
            if (k < 1) requestAnimationFrame(pas);
          };
          requestAnimationFrame(pas);
        });
      }, { threshold: 0.6 });
      chiffres.forEach(function (c) { obs.observe(c); });
    }

    // ── Nouveautés : journal tiré des versions publiées sur GitHub ──
    var journalRel = document.querySelector('[data-releases]');
    if (journalRel) {
      var liste = journalRel.querySelector('[data-list]');
      fetch(journalRel.getAttribute('data-releases'), { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error('réseau');
        return r.json();
      }).then(function (versions) {
        versions = (versions || []).filter(function (v) { return !v.draft; });
        if (!versions.length) { journalRel.setAttribute('data-state', 'none'); return; }
        versions.forEach(function (v) {
          var li = document.createElement('li');
          var h = document.createElement('h2'); h.className = 'h3'; h.textContent = v.name || v.tag_name;
          var d = document.createElement('p'); d.className = 'small';
          d.textContent = new Date(v.published_at).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + (v.prerelease ? (fr ? ' · préversion' : ' · pre-release') : '');
          var corps = document.createElement('div'); corps.className = 'rel-body';
          (v.body || '').split(/\r?\n/).forEach(function (ligne) {
            ligne = ligne.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
            if (!ligne) return;
            var el = document.createElement(/^[-*]\s+/.test(ligne) ? 'li' : 'p');
            el.textContent = ligne.replace(/^[-*]\s+/, '');
            corps.appendChild(el);
          });
          li.appendChild(h); li.appendChild(d); li.appendChild(corps);
          liste.appendChild(li);
        });
        journalRel.setAttribute('data-state', 'ok');
      }).catch(function () { journalRel.setAttribute('data-state', 'error'); });
    }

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
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(ok, function () {});
      });
    });

    // ── Vidéo showroom : chargée seulement si le fichier existe ──
    document.querySelectorAll('.showroom[data-src]').forEach(function (bloc) {
      var video = bloc.querySelector('video');
      var soon = bloc.querySelector('.soon');
      if (!video) return;
      var vertical = window.matchMedia('(max-width: 640px) and (orientation: portrait)').matches;
      var src = vertical && bloc.getAttribute('data-src-vertical') ? bloc.getAttribute('data-src-vertical') : bloc.getAttribute('data-src');
      fetch(src, { method: 'HEAD' }).then(function (r) {
        if (!r.ok) throw new Error('absente');
        if (vertical && src === bloc.getAttribute('data-src-vertical')) bloc.classList.add('vertical');
        video.setAttribute('src', src);
        video.setAttribute('controls', '');
        if (soon) soon.hidden = true;
        var img = bloc.querySelector('img');
        if (img) img.hidden = true;
      }).catch(function () { /* la capture reste affichée avec la mention « bientôt » */ });
    });

    // ── Téléchargement : dernière version publiée sur GitHub ──
    var etat = document.querySelector('[data-release]');
    if (etat) {
      var api = etat.getAttribute('data-release');
      var bouton = document.querySelector('[data-download]');
      var champ = function (nom) { return etat.querySelector('[data-f=' + nom + ']'); };
      fetch(api, { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
        if (r.status === 404) throw new Error('aucune');
        if (!r.ok) throw new Error('réseau');
        return r.json();
      }).then(function (rel) {
        var msi = (rel.assets || []).filter(function (a) { return /\.msi$/i.test(a.name); })[0];
        champ('version').textContent = rel.tag_name || rel.name || '';
        champ('date').textContent = new Date(rel.published_at).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        if (msi) {
          champ('size').textContent = (msi.size / 1048576).toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 1 }) + (fr ? ' Mo' : ' MB');
          if (bouton) bouton.href = msi.browser_download_url;
        }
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
