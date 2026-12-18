/* Pages légales v3 : construit le sommaire à partir des titres h2 du texte et indique la partie en cours de lecture.
   Sans JavaScript, le sommaire reste masqué et la page se lit en une colonne. */
(function () {
  'use strict';
  var corps = document.querySelector('[data-lg-corps]');
  var som = document.querySelector('[data-lg-toc]');
  if (!corps || !som) return;
  var titres = corps.querySelectorAll('h2');
  if (titres.length < 3) return;

  var haut = document.querySelector('header.top');
  if (haut) document.documentElement.style.setProperty('--lg-haut', haut.offsetHeight + 'px');

  function ancre(t) {
    var s = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'partie';
    var id = s, n = 2;
    while (document.getElementById(id)) id = s + '-' + n++;
    return id;
  }

  var nav = som.querySelector('nav');
  var liens = {};
  titres.forEach(function (h) {
    if (!h.id) h.id = ancre(h.textContent);
    var a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent;
    nav.appendChild(a);
    liens[h.id] = a;
  });
  som.hidden = false;
  som.parentNode.classList.add('avec-som');

  var actif = null, prevu = false;
  function marquer() {
    prevu = false;
    var seuil = window.innerHeight * 0.3, id = titres[0].id;
    for (var i = 0; i < titres.length; i++) {
      if (titres[i].getBoundingClientRect().top <= seuil) id = titres[i].id; else break;
    }
    if (actif === id) return;
    if (actif && liens[actif]) liens[actif].removeAttribute('aria-current');
    actif = id;
    liens[id].setAttribute('aria-current', 'true');
  }
  function plus_tard() { if (!prevu) { prevu = true; requestAnimationFrame(marquer); } }
  window.addEventListener('scroll', plus_tard, { passive: true });
  window.addEventListener('resize', plus_tard);
  marquer();
})();
