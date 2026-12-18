/* Article du blog (maquette v3) : filet de lecture sous l’en-tête et sommaire qui suit la lecture.
   Sans JavaScript, le filet reste vide et le sommaire reste une simple liste de liens. */
(function () {
  'use strict';
  var filet = document.querySelector('[data-lecture]');
  var corps = document.querySelector('.ba3-corps');
  var entete = document.querySelector('header.top');
  if (entete) document.documentElement.style.setProperty('--b3-haut', entete.getBoundingClientRect().height + 'px');

  if (filet && corps) {
    var attente = false;
    var maj = function () {
      attente = false;
      var r = corps.getBoundingClientRect();
      var total = r.height - window.innerHeight * 0.6;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      filet.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    };
    window.addEventListener('scroll', function () {
      if (!attente) { attente = true; window.requestAnimationFrame(maj); }
    }, { passive: true });
    window.addEventListener('resize', maj);
    maj();
  }

  var liens = [].slice.call(document.querySelectorAll('.ba3-toc a[href^="#"]'));
  if (!liens.length || !('IntersectionObserver' in window)) return;
  var parId = {};
  liens.forEach(function (l) { parId[l.getAttribute('href').slice(1)] = l; });
  var titres = liens.map(function (l) { return document.getElementById(l.getAttribute('href').slice(1)); }).filter(Boolean);
  if (!titres.length) return;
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
