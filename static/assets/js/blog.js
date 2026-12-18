/* Article du blog : le sommaire collant suit la lecture (lien de la partie visible marqué aria-current). */
(function () {
  'use strict';
  var liens = [].slice.call(document.querySelectorAll('.art-toc a[href^="#"]'));
  if (!liens.length || !('IntersectionObserver' in window)) return;
  var parId = {};
  liens.forEach(function (l) { parId[l.getAttribute('href').slice(1)] = l; });
  var titres = liens.map(function (l) { return document.getElementById(l.getAttribute('href').slice(1)); }).filter(Boolean);
  var marquer = function (id) {
    liens.forEach(function (l) { l.removeAttribute('aria-current'); });
    if (parId[id]) parId[id].setAttribute('aria-current', 'true');
  };
  var obs = new IntersectionObserver(function () {
    var courant = null;
    titres.forEach(function (t) { if (t.getBoundingClientRect().top < window.innerHeight * 0.3) courant = t; });
    marquer(courant ? courant.id : titres[0].id);
  }, { rootMargin: '0px 0px -60% 0px', threshold: [0, 1] });
  titres.forEach(function (t) { obs.observe(t); });
})();
