/* Ancienne adresse .html : renvoie vers la nouvelle (link rel=canonical) en gardant les paramètres et
   l'ancre (#j=… de la désinscription, #recuperation=… de l'espace client), que le meta refresh perd.
   Chargé avant le meta refresh, qui reste la solution de repli sans JavaScript. */
(function () {
  'use strict';
  var c = document.querySelector('link[rel="canonical"]');
  if (!c) return;
  var vers = document.documentElement.getAttribute('data-redirection') || new URL(c.href).pathname;
  var ancre = document.documentElement.getAttribute('data-ancre');   // page fondue dans une autre : sa section
  location.replace(vers + location.search + (location.hash || (ancre ? '#' + ancre : '')));
})();
