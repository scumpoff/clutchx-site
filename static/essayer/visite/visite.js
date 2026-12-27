(function () {
  var P = window.VISITE, vue = document.getElementById('vue'), menu = document.getElementById('menu'), vues = {}, mot = document.getElementById('mot'), t = 0, voulue = '';
  var en = /[?&]lang=en/.test(location.search);
  var conseil = document.getElementById('conseil');
  if (en) {
    document.documentElement.lang = 'en';
    document.getElementById('titre').textContent = 'ClutchX app tour';
    menu.setAttribute('aria-label', 'App menu');
    conseil.querySelector('span').textContent = 'Turn your phone, or open the tour on a computer.';
    conseil.querySelector('a').textContent = 'Back to the site';
    conseil.querySelector('a').setAttribute('href', '../../en/');
  }
  if (window.top === window) conseil.hidden = false;   // jamais dans le cadre de l'accueil ni de la page Essayer
  function image(p) { return 'i/' + p + '.webp'; }
  function prepare(p) {
    if (!vues[p]) {
      vues[p] = new Image();
      vues[p].onerror = function () {   // image oubliée : le prochain clic la redemande
        delete vues[p];
        if (voulue === p) { voulue = ''; affiche(en ? 'This page could not load. Try again.' : 'Cette page n’a pas pu se charger. Réessaie.', !menu.firstChild); }
      };
      vues[p].src = image(p);
    }
    return vues[p];
  }
  function affiche(texte, reste) {
    mot.textContent = texte;
    mot.className = 'vu'; clearTimeout(t); if (!reste) t = setTimeout(function () { mot.className = ''; }, 3200);
  }
  function dit(p, nom) {   // page absente de la visite ; seules ces deux-là dépendent vraiment du PC
    if (p === 'GpuStudio' || p === 'Memoire')
      affiche(en ? '“' + nom + '” depends on your PC: you will see it in the app.' : '« ' + nom + ' » dépend de ton PC : tu la verras dans l’app.');
    else affiche(en ? 'The “' + nom + '” page is not in the tour: you will see it in the app.' : 'La page « ' + nom + ' » n’est pas dans la visite : tu la verras dans l’app.');
  }
  function ouvre(p, clavier) {
    if (!P.pages[p]) return;
    voulue = p;
    var im = prepare(p), pose = function () {
      if (voulue !== p) return;   // une autre page a été demandée entre-temps
      vue.src = im.src; vue.alt = (en ? 'ClutchX, page: ' : 'ClutchX, page : ') + P.pages[p].nom;
      document.title = P.pages[p].nom + (en ? ': ClutchX app tour' : ' : visite de l’app ClutchX');
      menu.textContent = ''; mot.className = '';
      var ici = p === 'Jeu' ? 'Jeux' : p, courant = null;   // la fiche d'un jeu n'a pas d'entrée à elle
      // Boutons créés de haut en bas : la touche Tab suit l'écran.
      P.pages[p].menu.slice().sort(function (a, b) { return a[2] - b[2]; }).forEach(function (z) {
        var b = document.createElement('button');
        b.type = 'button'; b.lang = 'fr'; b.title = z[5]; b.setAttribute('aria-label', z[5]);
        if (z[0] === ici) courant = b;
        b.style.cssText = 'left:' + z[1] / 12.8 + '%;top:' + z[2] / 7.97 + '%;width:' + z[3] / 12.8 + '%;height:' + z[4] / 7.97 + '%';
        b.addEventListener('click', function (e) { P.pages[z[0]] ? ouvre(z[0], e.detail === 0) : dit(z[0], z[5]); });
        if (P.pages[z[0]]) b.addEventListener('pointerenter', function () { prepare(z[0]); });
        menu.appendChild(b);
      });
      if (courant) courant.setAttribute('aria-current', 'page');   // une rubrique et sa sous-page : la sous-page, plus bas
      if (clavier) (courant || menu.firstChild).focus();
    };
    if (im.complete && im.naturalWidth) pose(); else { im.onload = pose; }
  }
  ouvre('Dashboard');
})();
