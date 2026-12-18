/* Fiches jeu (maquette v3) : la colonne « Dans Windows » est une liste à cocher faite de vrais interrupteurs (role="switch").
   Rien n’est envoyé ni enregistré : c’est un pense-bête pour le joueur. Sans JavaScript, la liste reste lisible. */
(function () {
  'use strict';
  document.querySelectorAll('[data-liste-windows]').forEach(function (liste) {
    var bts = Array.prototype.slice.call(liste.querySelectorAll('[role=switch]'));
    var compte = liste.parentNode.querySelector('[data-compte]');
    var fait = liste.parentNode.querySelector('[data-fait]');
    var modele = compte ? compte.getAttribute('data-modele') : '';
    function maj() {
      var n = bts.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; }).length;
      if (compte) compte.textContent = modele.replace('{n}', n).replace('{t}', bts.length);
      if (fait) fait.hidden = n !== bts.length;
    }
    bts.forEach(function (b) {
      b.disabled = false;
      b.addEventListener('click', function () {
        b.setAttribute('aria-checked', b.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
        maj();
      });
    });
    maj();
  });
})();
