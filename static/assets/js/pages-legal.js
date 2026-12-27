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
    montrer(liens[id]);
  }
  /* Sommaire plus haut que l'écran : garde la partie en cours dans son cadre. Seul le sommaire défile, pas la page. */
  function montrer(a) {
    var c = som.getBoundingClientRect(), r = a.getBoundingClientRect(), marge = 60;
    if (r.top < c.top + marge) som.scrollTop -= c.top + marge - r.top;
    else if (r.bottom > c.bottom - marge) som.scrollTop += r.bottom - c.bottom + marge;
    suite();
  }
  function suite() { som.classList.toggle('suite', som.scrollTop + som.clientHeight < som.scrollHeight - 2); }
  function plus_tard() { if (!prevu) { prevu = true; requestAnimationFrame(marquer); } }
  window.addEventListener('scroll', plus_tard, { passive: true });
  window.addEventListener('resize', plus_tard);
  window.addEventListener('resize', suite);
  som.addEventListener('scroll', suite, { passive: true });
  marquer();
})();
