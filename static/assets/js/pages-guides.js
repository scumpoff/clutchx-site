/* ClutchX · hub Guides : recherche qui filtre en direct, filtres Problèmes et Réglages, compteur.
   Sans JavaScript, toutes les tuiles restent visibles (la recherche et les filtres sont cachés par .no-js).
   La recherche ignore les accents et la casse, et cherche chaque mot dans le titre, le texte et data-k.
   Raccourci : « / » place le curseur dans la recherche ; Échap la vide. */
(function () {
  'use strict';
  var q = document.getElementById('gh-q');
  var boutons = [].slice.call(document.querySelectorAll('[data-gh-f]'));
  var tuiles = [].slice.call(document.querySelectorAll('[data-gh-t]'));
  var compte = document.getElementById('gh-n');
  var vide = document.getElementById('gh-vide');
  if (!tuiles.length || !q) return;

  function norme(s) {
    s = (s || '').toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[’']/g, ' ');
  }
  tuiles.forEach(function (t) { t._k = norme((t.getAttribute('data-k') || '') + ' ' + t.textContent); });

  var unite = compte ? (compte.getAttribute('data-unite') || 'guide') : 'guide';
  var filtre = 'tout';

  function maj() {
    var mots = norme(q.value).split(/\s+/).filter(Boolean), n = 0;
    tuiles.forEach(function (t) {
      var ok = (filtre === 'tout' || t.getAttribute('data-gh-t') === filtre) &&
        mots.every(function (m) { return t._k.indexOf(m) >= 0; });
      t.hidden = !ok;
      if (ok) n++;
    });
    if (compte) compte.textContent = n + ' ' + unite + (n > 1 ? 's' : '');
    if (vide) vide.hidden = n > 0;
  }

  function choisir(f, ancre) {
    filtre = f;
    boutons.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-gh-f') === f ? 'true' : 'false'); });
    if (ancre && history.replaceState) history.replaceState(null, '', f === 'tout' ? location.pathname + location.search : '#' + ancre);
    maj();
  }

  boutons.forEach(function (b) {
    b.addEventListener('click', function () { choisir(b.getAttribute('data-gh-f'), b.getAttribute('data-ancre')); });
  });
  q.addEventListener('input', maj);
  q.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && q.value) { q.value = ''; maj(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    var a = document.activeElement, tag = a && a.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
    e.preventDefault();
    q.focus();
  });

  // Ancre d'arrivée (#problemes, #reglages, #problems, #settings, liens du menu) : choisit le filtre correspondant.
  function depuisAncre() {
    var h = (location.hash || '').slice(1);
    var b = boutons.filter(function (x) { return h && x.getAttribute('data-ancre') === h; })[0];
    choisir(b ? b.getAttribute('data-gh-f') : 'tout');
  }
  window.addEventListener('hashchange', depuisAncre);
  depuisAncre();
})();
