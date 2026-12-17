# Logos et visuels de jeux du site

Ces fichiers appartiennent à leurs éditeurs. Ils servent à illustrer la bande « Tu joues à quoi ? », le haut de l’accueil, les fonds de rubriques et la page « Par jeu ».
ClutchX n’est affilié à aucun éditeur, n’en a reçu aucune autorisation et ne se présente jamais comme « officiel », « partenaire » ni « approuvé par ».
Décision de l’utilisateur du 16/12/2026 : publier les vrais logos et visuels, risque assumé.

Règles appliquées :
- Les logos sont affichés tels qu’ils sont publiés : ils ne sont ni recolorés ni déformés, seulement recadrés au bord du dessin et réduits. Leur hauteur affichée est harmonisée (coefficients `.jl-*` dans site.css) pour qu’aucun ne paraisse plus gros que les autres.
- Counter-Strike 2 et Fortnite n’ont pas de version blanche trouvée : leur logo d’origine est posé sur un fond clair dans sa carte, sans filtre.
- Les visuels sont réduits à 1920 px de large, avec une copie à 960 px (`-960.jpg`) pour les téléphones et les petits panneaux. Une vignette recadrée de 400 × 280 px (`-400.jpg`) sert au survol des cartes « Tu joues à quoi ? » : elle n’est chargée qu’au premier survol. Le site les passe en duotone rouge et noir, sauf ceux d’Epic Games (Rocket League), qui sont seulement assombris (Epic interdit de modifier ses visuels), et le fond de « Ton problème », lui aussi seulement assombri.
- Mention sous la bande et dans le pied de page : « Marques, logos et visuels appartenant à leurs propriétaires respectifs. ClutchX n’est affilié à aucun éditeur. »
- Retrait sur demande : adresse indiquée dans les mentions légales (support@clutchx.fr). Un fichier retiré se supprime ici, puis on republie.
- Interrupteur : `visuels_officiels` dans `site/config.json`. À `false`, le site n’utilise aucun de ces fichiers (noms des jeux en texte, pas de visuel de jeu).

Tous les fichiers ont été téléchargés le 16/12/2026.

## Logos (`logos/`)

| Fichier | Jeu | Éditeur | Source |
|---|---|---|---|
| valorant.svg | Valorant | Riot Games | https://upload.wikimedia.org/wikipedia/commons/f/fc/Valorant_logo_-_pink_color_version.svg |
| cs2.svg | Counter-Strike 2 | Valve | https://upload.wikimedia.org/wikipedia/commons/b/b8/Counter-Strike_2_logo.svg |
| overwatch2.png | Overwatch 2 | Blizzard Entertainment | https://cdn.cloudflare.steamstatic.com/steam/apps/2357570/logo_2x.png (recadré, réduit) |
| fortnite.svg | Fortnite | Epic Games | https://upload.wikimedia.org/wikipedia/commons/0/0e/FortniteLogo.svg |
| apex.png | Apex Legends | Electronic Arts (Respawn) | https://cdn.cloudflare.steamstatic.com/steam/apps/1172470/logo_2x.png (recadré, réduit) |
| lol.svg | League of Legends | Riot Games | https://upload.wikimedia.org/wikipedia/commons/d/d8/League_of_Legends_2019_vector.svg |
| rocketleague.png | Rocket League | Epic Games (Psyonix) | https://cdn.cloudflare.steamstatic.com/steam/apps/252950/logo.png (recadré, réduit) |

## Visuels (`fonds/`)

| Fichier | Jeu | Éditeur | Où sur le site | Source |
|---|---|---|---|---|
| cs2.jpg | Counter-Strike 2 | Valve | collage de l’accueil, Par jeu (FPS) | https://cdn.cloudflare.steamstatic.com/steam/apps/730/library_hero_2x.jpg |
| valorant.jpg | Valorant | Riot Games | collage de l’accueil | https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/41a9316861671756f6f2bdedcde60f99e37de0d4-3840x2160.jpg |
| overwatch2.jpg | Overwatch 2 | Blizzard Entertainment | fond de « Ton problème », seulement assombri | https://cdn.cloudflare.steamstatic.com/steam/apps/2357570/library_hero_2x.jpg |
| overwatch2-2.jpg | Overwatch 2 | Blizzard Entertainment | collage de l’accueil | https://blz-contentstack-images.akamaized.net/v3/assets/blt2477dcaf4ebd440c/blt8ee714c3a0095d0f/6509d6e6fc2ae472f4044625/2600_F2P_Masthead_Fallback.jpg |
| apex-2.jpg | Apex Legends | Electronic Arts | collage de l’accueil, Par jeu (battle royale) | https://drop-assets.ea.com/images/2YcU8XoDXd5Ir7WpX5P2yR/b78b8cfafabfd58d631c009ac0a41379/apex-legends-generic-keyart-16x9.jpg |
| lol.jpg | League of Legends | Riot Games | Par jeu (MOBA) | https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/0eb5bc3bbb7794eceea3a5e7948906e1cbcd027f-5120x1810.png (converti en JPEG) |
| rocketleague.jpg | Rocket League | Epic Games (Psyonix) | collage de l’accueil, Par jeu (course), assombri sans duotone | https://cdn.cloudflare.steamstatic.com/steam/apps/252950/library_hero_2x.jpg |

Pas de visuel Fortnite : les sites d’Epic refusent les téléchargements automatiques. Rocket League le remplace.
