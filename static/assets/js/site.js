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
