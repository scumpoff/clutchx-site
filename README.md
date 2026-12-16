# Site de ClutchX

Site de présentation et de vente de ClutchX, optimiseur Windows pour le jeu.
Statique, sans framework : `python3 build.py` génère `dist/` à partir de `src/` (pages FR et EN),
`static/` (CSS, JS, images) et `config.json` (adresses et identité de l’éditeur).
GitHub Actions publie `dist/` sur GitHub Pages à chaque envoi sur `main`.

Les sources de référence vivent dans le dépôt privé du logiciel (dossier `site/`) et sont
recopiées ici par `publier.sh`. Ne modifie pas ce dépôt à la main.

## Police

Le site utilise uniquement la police système (Segoe UI Variable sous Windows, San Francisco sous macOS) :
aucune police n’est hébergée ni chargée depuis un service tiers.
