# Logos et visuels de jeux du site

Ces fichiers appartiennent à leurs éditeurs. Ils servent à illustrer la bande « Tu joues à quoi ? », le haut de l’accueil, le fond de « Ton problème », la page « Par jeu » et les fiches par jeu.
ClutchX n’est affilié à aucun éditeur, n’en a reçu aucune autorisation et ne se présente jamais comme « officiel », « partenaire » ni « approuvé par ».
Décision de l’utilisateur du 16/12/2026 : publier les vrais logos et visuels, risque assumé.

Règles appliquées :
- Les logos sont affichés tels qu’ils sont publiés : ils ne sont ni recolorés ni déformés, seulement recadrés au bord du dessin et réduits. Leur hauteur affichée est harmonisée (coefficients `.jl-*` dans site.css) pour qu’aucun ne paraisse plus gros que les autres.
- Counter-Strike 2 et Fortnite n’ont pas de version blanche trouvée : leur logo d’origine est posé sur un fond clair dans sa carte, sans filtre.
- Les visuels sont réduits à 1920 px de large, avec une copie à 960 px (`-960.jpg`) pour les téléphones et les petits panneaux. Une vignette recadrée de 400 × 280 px (`-400.jpg`) sert au survol des cartes « Tu joues à quoi ? », seulement pour Valorant, Fortnite et Rocket League : elle n’est chargée qu’au premier survol.
- `cod-mw3-960.jpg` et `cod-warzone-960.jpg` (960 × 310) ont été faits le 18/12/2026 en réduisant les fichiers déjà dans le dépôt (sips, qualité 80), sans nouveau téléchargement. La fiche Warzone et la page « Par jeu » les utilisent ; l’accueil garde pour l’instant les versions 1920 px.
- Depuis le 18/12/2026, l’accueil (nouvelle version, `src/fr/index.html`) montre une bande de logos de FPS (Call of Duty, Valorant, Rainbow Six Siege, The Finals, Apex Legends, Battlefield, PUBG, Overwatch 2, DOOM) et trois visuels en fond, seulement assombris : Call of Duty: Modern Warfare III, Call of Duty: Warzone et Counter-Strike 2. Counter-Strike 2 n’est pas dans la bande : son logo n’existe pas en blanc et ne doit pas être recoloré. L’accueil anglais garde l’ancienne version (Valorant, Fortnite et Rocket League). Depuis le 18/12/2026 aussi, la page « Par jeu » (`par-jeu.html`, `en/by-game.html`) est un sommaire de cartes, et chaque jeu a sa fiche (`fps-valorant`, `fps-cs2`, `fps-fortnite`, `fps-warzone`, `fps-lol`, en français et en anglais) : visuel du jeu en fond du haut de page et du bloc final, logo dans la carte « L’essentiel ». Les visuels y sont seulement assombris, jamais recolorés (ceux d’Epic comme les autres).
- Refonte v3 des fiches jeu et de la page « Par jeu » (18/12/2026) : aucun nouveau visuel d’éditeur. L’utilisateur a refusé d’ajouter un deuxième visuel officiel pour Counter-Strike 2, Fortnite et League of Legends : leurs fiches réutilisent le seul visuel existant (haut de page et bande d’action). Les fiches s’appuient sur les fichiers déjà listés ici, seulement assombris.
- Mention sous la bande et dans le pied de page : « Marques, logos et visuels appartenant à leurs propriétaires respectifs. ClutchX n’est affilié à aucun éditeur. »
- Retrait sur demande : adresse indiquée dans les mentions légales (support@clutchx.fr). Un fichier retiré se supprime ici, puis on republie.
- Interrupteur : `visuels_officiels` dans `site/config.json`. À `false`, le site n’utilise aucun de ces fichiers (noms des jeux en texte, pas de visuel de jeu).

Logos téléchargés le 16/12/2026 ; dates des visuels sous leur tableau.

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
| cod.png | Call of Duty | Activision | https://cdn.cloudflare.steamstatic.com/steam/apps/1938090/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |
| r6.png | Tom Clancy’s Rainbow Six Siege | Ubisoft | https://cdn.cloudflare.steamstatic.com/steam/apps/359550/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |
| finals.png | The Finals | Embark Studios | https://cdn.cloudflare.steamstatic.com/steam/apps/2073850/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |
| bf.png | Battlefield 2042 | Electronic Arts (DICE) | https://cdn.cloudflare.steamstatic.com/steam/apps/1517290/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |
| pubg.png | PUBG: Battlegrounds | Krafton | https://cdn.cloudflare.steamstatic.com/steam/apps/578080/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |
| doom.png | DOOM Eternal | Bethesda (id Software) | https://cdn.cloudflare.steamstatic.com/steam/apps/782330/logo_2x.png (recadré, réduit ; téléchargé le 17/12/2026) |

## Visuels (`fonds/`)

| Fichier | Jeu | Éditeur | Où sur le site | Source |
|---|---|---|---|---|
| valorant.jpg | Valorant | Riot Games | haut de l’accueil (agents armés), survol de la bande | https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/f320567c84ae28aec190e2f3002ce8c3642bd08a-1920x1080.jpg (page officielle « VALORANT Asset Kit », https://playvalorant.com/en-gb/news/game-updates/valorant-asset-kit/) |
| valorant-action.jpg | Valorant | Riot Games | fond de « Ton problème » (capture de combat), seulement assombri | https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/77689751053a9cc507696fce850e345776667f0e-2560x1440.jpg (même page, réduit à 1920 px) |
| fortnite.jpg | Fortnite | Epic Games | haut de l’accueil, survol de la bande, seulement assombri | https://cms-assets.unrealengine.com/cm6l5gfpm05kr07my04cqgy2x/cmxam0jgp08j707oi07gadbpt (affiche « Fortnite : Infinité », article officiel https://www.fortnite.com/news/fortnite-infinite-victory-is-only-the-beginning) |
| rocketleague.jpg | Rocket League | Epic Games (Psyonix) | haut de l’accueil, survol de la bande, Par jeu (course), seulement assombri | https://cms-assets.unrealengine.com/cmkr1i7c9047e07n0es5291ez/cmxi5305745sp07oo1fcdfvfy (voitures et balle dans l’arène, article officiel https://www.rocketleague.com/en/news/rocket-league-season-25-celebrates-the-legends) |
| cs2.jpg | Counter-Strike 2 | Valve | Par jeu (FPS), accueil (bloc Réseau, seulement assombri) | https://cdn.cloudflare.steamstatic.com/steam/apps/730/library_hero_2x.jpg |
| apex-2.jpg | Apex Legends | Electronic Arts | Par jeu (battle royale) | https://drop-assets.ea.com/images/2YcU8XoDXd5Ir7WpX5P2yR/b78b8cfafabfd58d631c009ac0a41379/apex-legends-generic-keyart-16x9.jpg |
| lol.jpg | League of Legends | Riot Games | Par jeu (MOBA) | https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/0eb5bc3bbb7794eceea3a5e7948906e1cbcd027f-5120x1810.png (converti en JPEG) |
| bf6.jpg, bf6-760.jpg | Battlefield 6 | Electronic Arts | accueil, prix et page introuvable (haut de page), couleurs d’origine | visuel d’actualité officiel publié par l’éditeur sur Steam (`clan.akamai.steamstatic.com`), recadré à gauche, sans le texte d’origine, grain lissé |
| cod-mw3.jpg | Call of Duty: Modern Warfare III | Activision | accueil (haut de page, bloc Latence), seulement assombri | https://cdn.cloudflare.steamstatic.com/steam/apps/2519060/library_hero.jpg (téléchargé le 17/12/2026) |
| cod-warzone.jpg | Call of Duty: Warzone | Activision | accueil (fond de « Essaie-la »), seulement assombri | https://cdn.cloudflare.steamstatic.com/steam/apps/1962663/library_hero.jpg (téléchargé le 17/12/2026) |

Visuels de Valorant, Fortnite et Rocket League téléchargés le 17/12/2026 ; les autres le 16/12/2026. Les visuels d’Overwatch 2 et les vignettes de survol de Counter-Strike 2, Overwatch 2, Apex Legends et League of Legends ont été retirés le 17/12/2026 (plus utilisés).
