/* Guides et blog : filtre par catégorie (data-cat). Sans JavaScript, tout reste visible.
   Le compteur dit « N guides » ou, avec data-unite="article", « N articles ». */
(function () {
  'use strict';
  var liens = [].slice.call(document.querySelectorAll('.flt [data-filtre]'));
  var cartes = [].slice.call(document.querySelectorAll('.flt-g [data-cat]'));
  var compte = document.querySelector('.flt-n');
  if (!liens.length) return;
  function filtrer(cle) {
    var n = 0;
    cartes.forEach(function (c) {
      var ok = cle === 'tous' || (' ' + c.getAttribute('data-cat') + ' ').indexOf(' ' + cle + ' ') >= 0;
      c.hidden = !ok;
      if (ok) n++;
    });
    liens.forEach(function (l) {
      if (l.getAttribute('data-filtre') === cle) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    if (compte) compte.textContent = n + ' ' + (compte.getAttribute('data-unite') || 'guide') + (n > 1 ? 's' : '');
  }
  function depuisAncre() {
    var id = (location.hash || '').slice(1);
    var l = liens.filter(function (x) { return x.id === id; })[0];
    filtrer(l ? l.getAttribute('data-filtre') : 'tous');
  }
  liens.forEach(function (l) {
    l.addEventListener('click', function (e) {
      e.preventDefault();
      if (history.replaceState) history.replaceState(null, '', '#' + l.id);
      filtrer(l.getAttribute('data-filtre'));
    });
  });
  window.addEventListener('hashchange', depuisAncre);
  depuisAncre();
})();
