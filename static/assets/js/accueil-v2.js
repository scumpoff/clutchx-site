(function () {
  var r = document.getElementById('essai');
  if (r) {
    var e = r.querySelector('.app-live'), f = e && e.querySelector('iframe'), b = r.querySelector('.rejouer');
    var fit = function () { if (e) e.style.setProperty('--k', e.clientWidth / 1460); };
    fit(); addEventListener('resize', fit);
    if (b && f) b.addEventListener('click', function () { f.src = '/demo-v2/accueil.html'; });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var filis = [].slice.call(document.querySelectorAll('.v2 .bloc.fili')), t = 0;
  var maj = function () { t = 0; var vh = innerHeight;
    filis.forEach(function (x) { var q = x.getBoundingClientRect(); x.style.setProperty('--px', ((q.top - vh / 2) * -.18).toFixed(1) + 'px'); }); };
  addEventListener('scroll', function () { if (!t) { t = 1; requestAnimationFrame(maj); } }, { passive: true });
  maj();
})();
