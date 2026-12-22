/* ClutchX · pages hors accueil : onglets, volet ouvert par l'adresse, bouton Copier.
   Sans JavaScript, tous les panneaux et tous les textes se lisent. */
(function () {
  'use strict';
  var d = document, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };

  $$('[data-an-onglets]').forEach(function (box) {
    var t = $$('[role=tab]', box);
    function choisir(x, focus) {
      t.forEach(function (b) {
        var on = b === x;
        b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        d.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) x.focus();
    }
    t.forEach(function (b, i) {
      b.addEventListener('click', function () { choisir(b); });
      b.addEventListener('keydown', function (e) {
        var n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: t.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault(); choisir(t[(n + t.length) % t.length], true);
      });
    });
    choisir(t.filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0] || t[0]);
  });

  function ouvrir() {
    var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
    var c = id && d.getElementById(id);
    if (!c) return;
    var v = c.closest('details');
    if (v && !v.open) { v.open = true; c.scrollIntoView(); }
  }
  addEventListener('hashchange', ouvrir); ouvrir();

  $$('[data-an-copier]').forEach(function (b) {
    var dit = b.textContent;
    b.addEventListener('click', function () {
      var fin = function (k) { b.textContent = b.getAttribute(k); setTimeout(function () { b.textContent = dit; }, 1800); };
      if (!navigator.clipboard) return fin('data-refus');
      navigator.clipboard.writeText(d.querySelector(b.getAttribute('data-an-copier')).textContent)
        .then(function () { fin('data-copie'); }, function () { fin('data-refus'); });
    });
  });
})();
