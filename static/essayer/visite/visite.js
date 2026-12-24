(function () {
  var P = window.VISITE, vue = document.getElementById('vue'), menu = document.getElementById('menu'), vues = {}, mot = document.getElementById('mot'), t = 0;
  var en = /[?&]lang=en/.test(location.search);
  if (en) document.documentElement.lang = 'en';
  function image(p) { return 'i/' + p + '.webp'; }
  function prepare(p) { if (!vues[p]) { vues[p] = new Image(); vues[p].src = image(p); } return vues[p]; }
  function dit(nom) {   // page qui dépend du PC : elle n'est pas dans la visite
    mot.textContent = en ? '“' + nom + '” depends on your PC: you will see it in the app.' : '« ' + nom + ' » dépend de ton PC : tu la verras dans l’app.';
    mot.className = 'vu'; clearTimeout(t); t = setTimeout(function () { mot.className = ''; }, 3200);
  }
  function ouvre(p, clavier) {
    if (!P.pages[p]) return;
    var im = prepare(p), pose = function () {
      vue.src = im.src; vue.alt = (en ? 'ClutchX, page: ' : 'ClutchX, page : ') + P.pages[p].nom;
      menu.textContent = ''; mot.className = '';
      P.pages[p].menu.forEach(function (z) {
        var b = document.createElement('button');
        b.type = 'button'; b.title = z[5]; b.setAttribute('aria-label', z[5]);
        if (z[0] === p) b.setAttribute('aria-current', 'page');
        b.style.cssText = 'left:' + z[1] / 12.8 + '%;top:' + z[2] / 7.97 + '%;width:' + z[3] / 12.8 + '%;height:' + z[4] / 7.97 + '%';
        b.addEventListener('click', function (e) { P.pages[z[0]] ? ouvre(z[0], e.detail === 0) : dit(z[5]); });
        if (P.pages[z[0]]) b.addEventListener('pointerenter', function () { prepare(z[0]); });
        menu.appendChild(b);
      });
      if (clavier) (menu.querySelector('[aria-current]') || menu.firstChild).focus();
    };
    if (im.complete) pose(); else { im.onload = pose; }
  }
  ouvre('Dashboard');
})();
