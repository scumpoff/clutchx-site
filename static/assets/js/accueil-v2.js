(function () {
  var r = document.getElementById('essai');
  if (r) {
    var f = r.querySelector('.app-live iframe'), b = r.querySelector('.rejouer');
    if (b && f) { var s0 = f.src; b.addEventListener('click', function () { f.src = s0; }); }   // retour au début de la démo (FR ou EN)
    // Téléphone : la visite est trop petite pour être cliquée. Elle reste une image, hors du parcours au clavier.
    if (f && r.classList.contains('visite-tel')) {
      var tel = matchMedia('(max-width:820px)'), fige = function () { f.inert = tel.matches; };
      fige(); if (tel.addEventListener) tel.addEventListener('change', fige);
    }
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var filis = [].slice.call(document.querySelectorAll('.v2 .bloc.fili')), t = 0;
  var maj = function () { t = 0; var vh = innerHeight;
    filis.forEach(function (x) { var q = x.getBoundingClientRect(); x.style.setProperty('--px', ((q.top - vh / 2) * -.18).toFixed(1) + 'px'); }); };
  addEventListener('scroll', function () { if (!t) { t = 1; requestAnimationFrame(maj); } }, { passive: true });
  maj();
})();
