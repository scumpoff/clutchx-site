# Site d’Unlag

Site de présentation et de vente d’Unlag, optimiseur Windows pour le jeu.
Statique, sans framework : `python3 build.py` génère `dist/` à partir de `src/` (pages FR et EN),
`static/` (CSS, JS, images) et `config.json` (adresses et identité de l’éditeur).
GitHub Actions publie `dist/` sur GitHub Pages à chaque envoi sur `main`.

Les sources de référence vivent dans le dépôt privé du logiciel (dossier `site/`) et sont
recopiées ici par `publier.sh`. Ne modifie pas ce dépôt à la main.

## Police

Les titres utilisent **Clash Display** (Indian Type Foundry, via Fontshare), auto-hébergée pour ce
site seulement, sous la licence ITF Free Font License : `static/assets/fonts/ClashDisplay-LICENCE-FFL.txt`.
Le fichier de police n’est pas couvert par une éventuelle licence de ce dépôt et ne doit pas être
réutilisé ailleurs : récupère-le directement sur fontshare.com.
