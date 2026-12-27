/* Page Aide (maquette v3) : recherche et catégories qui filtrent les questions, en direct.
   Sans JavaScript, la recherche et les catégories restent cachées et toutes les questions se lisent. */
(function () {
  'use strict';
  var liste = document.querySelector('[data-aide-liste]');
  if (!liste) return;
  var cats = document.querySelector('[data-aide-cats]');
  var champ = document.getElementById('a3-q');
  var boite = document.querySelector('[data-aide-recherche]');
  var vide = liste.querySelector('[data-aide-vide]');
  var questions = Array.prototype.slice.call(liste.querySelectorAll('details[data-c]'));
  var boutons = cats ? Array.prototype.slice.call(cats.querySelectorAll('button[data-c]')) : [];
  var plat = function (t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' '); };
  /* résultat lu par les lecteurs d'écran : une ligne masquée, remplie à chaque recherche, jamais au chargement
     (« question » s'écrit pareil en français et en anglais ; liste vide : le message déjà dans la page) */
  var annonce = document.createElement('p');
  annonce.className = 'vh';
  annonce.setAttribute('role', 'status');
  annonce.setAttribute('aria-live', 'polite');
  liste.parentNode.insertBefore(annonce, liste);
  var pret = false;
  var textes = questions.map(function (d) { return plat(d.textContent); });

  function filtre() {
    var actif = boutons.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
    var c = actif ? actif.getAttribute('data-c') : 'tout';
    var mots = plat(champ ? champ.value : '').split(/\s+/).filter(Boolean);
    var n = 0;
    questions.forEach(function (d, i) {
      var ok = (c === 'tout' || d.getAttribute('data-c') === c) &&
        mots.every(function (m) { return textes[i].indexOf(m) >= 0; });
      d.hidden = !ok;
      if (ok) n++;
    });
    if (vide) vide.hidden = n > 0;
    if (pret) annonce.textContent = n > 0 ? n + (n > 1 ? ' questions' : ' question') : (vide ? vide.textContent : '');
  }

  if (cats) cats.hidden = false;
  if (boite) boite.hidden = false;
  boutons.forEach(function (b) {
    b.addEventListener('click', function () {
      boutons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      filtre();
    });
  });
  if (champ) {
    champ.addEventListener('input', filtre);
    champ.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { champ.value = ''; filtre(); }
    });
  }
  filtre();
  pret = true;
})();
