// Anti-cadre : GitHub Pages ne permet ni X-Frame-Options ni frame-ancestors (ignoré en balise meta).
// Si la page est chargée dans un cadre, on la masque et on tente d'en sortir.
"use strict";
if (window.top !== window.self) {
  document.documentElement.style.display = "none";
  try { window.top.location.replace(window.self.location.href); } catch { /* cadre d'une autre origine : la page reste masquée */ }
}
