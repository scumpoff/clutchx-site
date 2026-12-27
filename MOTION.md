# ClutchX Motion · mode d’emploi

Bibliothèque d’effets du site : deux fichiers, sans dépendance, compatibles avec la CSP stricte du site (`style-src 'self'; script-src 'self'`).

| Fichier | Brut | gzip |
|---|---|---|
| `static/assets/css/motion.css` | 52,0 Ko | 13,4 Ko |
| `static/assets/js/motion.js` | 48,3 Ko | 14,3 Ko |

Tout se pilote par des attributs `data-*` et des classes préfixées `mx-` (pour ne jamais entrer en collision avec `site.css`, qui a déjà `.sec`, `.pri`, `.on`, `.bad`…). Aucun style en ligne n’est écrit dans le HTML : `motion.js` ne pose que des propriétés CSS (`--mx-…`) par le CSSOM, ce que la CSP autorise.

Mesures (Lighthouse 12.8.2, vitrine et page Sécurité de démonstration servies en local) : performance 98 sur téléphone, 100 sur ordinateur ; accessibilité 100 ; bonnes pratiques 100 ; blocage du fil principal 0 ms ; décalage de mise en page ≤ 0,008.

## Brancher la bibliothèque sur une page

Dans le `<head>` (chemins absolus depuis la racine : ils restent bons quand les pages passent dans des dossiers sans `.html`) :

```html
<link rel="stylesheet" href="/assets/css/motion.css">
<script src="/assets/js/motion.js" defer></script>
```

`build.py` ne les ajoute pas encore : à faire dans le gabarit de `<head>` le jour où on l’adopte (à côté de `site.css` et `site.js`). Le script s’initialise seul ; il ajoute `html.mx-pret` quand il est prêt.

Réglages globaux, sur `<html>` :

| Attribut | Effet |
|---|---|
| `data-intensite="douce"`, `"normale"` (défaut), `"forte"` | Amplitude de tout ce qui bouge (`--mx-k` = 0,55 / 1 / 1,45). |
| `data-calme` | Force le mode sans mouvement (comme `prefers-reduced-motion`). |
| `data-curseur` (ou sur `<body>`) | Active le curseur taillé (I3). |

## Règles de comportement (toujours vraies)

- **Mouvement réduit** (`prefers-reduced-motion: reduce` ou `data-calme`) : aucun mouvement, tout s’affiche directement dans son état final (jauges pleines, courbes tracées, compteurs à leur valeur, Historique rempli). `html.mx-calme` est ajouté.
- **Sans JavaScript** : le contenu reste lisible. Les éléments cachés avant leur apparition ne le sont que sous `@media (scripting: enabled)`, et une animation de secours les montre après 2,5 s si `motion.js` ne s’exécute pas.
- **Souris seulement** (`hover: hover` et `pointer: fine`) : inclinaison 3D, aimant, curseur, réaction des fonds à la souris.
- **Appareils légers** (largeur < 768 px, 4 cœurs ou moins, ou économie de données) : pas de canvas (les braises deviennent des lueurs).
- Tout ce qui tourne en continu (fonds, courbe en direct) **s’arrête hors écran et quand l’onglet est caché**. Une seule boucle `requestAnimationFrame` sert tout ce qui suit le défilement.
- **Valeurs d’interface** : seuls les vrais chiffres sont affichés tels quels (111 réglages, 10 sections, 3 packs, 50 €). Toute valeur de démonstration (températures, pourcentages, latence…) porte la marque `<span class="mx-ex">exemple</span>`.

---

## Famille 1 · App vivante (A1 à A11)

Des composants HTML et CSS fidèles à la démo de l’app (`static/demo-v2/`). Un bloc `data-app="…"` se joue la première fois qu’il entre dans l’écran. Base commune :

```html
<div class="mx-carte mx-app" data-app="jauge"> … <span class="mx-ex">exemple</span></div>
```

Pièces communes : `.mx-ch` (en-tête : icône `.mx-tl` — `.mx-tl.mx-rouge` pour l’icône sur rouge —, titre `<b>`, puce `.mx-chip`), `.mx-chip` (variantes `.mx-amb`, `.mx-bad`, `.mx-gris`), `.mx-big` (grand chiffre + `<small>` unité), `.mx-mut` / `.mx-mut3` (textes gris), `.mx-seg` (sélecteur segmenté, `.mx-on` sur l’actif).

Rejouer : un bouton `data-rejouer="#id"` (ou `data-rejouer` seul, dans le bloc) relance l’animation.

### A1 · Jauge en anneau

```html
<div class="mx-carte mx-app" data-app="jauge">
  <div class="mx-ch"><span class="mx-tl"><svg viewBox="0 0 24 24" aria-hidden="true">…</svg></span><b>Processeur</b></div>
  <div class="mx-jauge">
    <div><p class="mx-big"><span data-compteur="23">23</span><small>%</small></p><p class="mx-mut3">Ryzen 7 7800X3D</p></div>
    <span class="mx-anneau" data-anneau="23"></span>
  </div>
  <span class="mx-ex">exemple</span>
</div>
```

`data-anneau` = pourcentage rempli. `motion.js` construit le SVG. Variantes : `.mx-xl` (grand anneau du score), `.mx-amb` (ambre). `data-suffixe=""` change le suffixe affiché au centre (par défaut `%`, rien pour `.mx-xl`).

### A2 · Courbe qui se dessine

```html
<svg class="mx-courbe" data-points="62 60 61 55 52 50 49 47 45" data-gris="20 22 21 23" data-direct></svg>
```

- `data-points` : valeurs de 0 à 100 séparées par des espaces ; la courbe est lissée et tracée, l’aire se remplit, un point pulse au bout.
- `data-gris` (facultatif) : seconde courbe grise (repère).
- `data-direct` (facultatif) : après le tracé, la courbe défile en continu comme un graphique en direct (arrêtée hors écran).

### A3 · Pack qui s’applique (+ A7 notification)

```html
<div class="mx-carte mx-app mx-pack" data-app="pack"
     data-texte-pret="Prêt · {n} réglages"
     data-texte-fin="Appliqué · {n} réglages · point de restauration créé">
  <div class="mx-ch"><span class="mx-tl mx-rouge">…</span><b>Pack Latence</b>
    <span class="mx-chip" data-pack-chip data-avant="Basculer" data-apres="Actif">Actif</span></div>
  <ul>
    <li class="mx-on"><span class="mx-ck"></span>Résolution du timer à 0,5 ms</li>
    …
  </ul>
  <div class="mx-barre"><i></i></div>
  <div class="mx-pack-pied"><span data-etat aria-live="polite">Appliqué · 6 réglages · point de restauration créé</span><span class="mx-ex">exemple</span></div>
  <div class="mx-toast mx-toast-bas" role="status"><span class="mx-ck mx-rouge mx-on"></span>
    <div><b>Pack appliqué</b><small>Point de restauration créé</small></div><i class="mx-toast-temps"></i></div>
</div>
```

Les cases se cochent une par une, la barre avance, `[data-etat]` passe de « prêt » à « en cours » (`data-texte-cours`, facultatif, `{i}` = case en cours, `{n}` = total) puis « fini », la puce passe de `data-avant` à `data-apres`, puis la notification apparaît. Le HTML écrit doit être l’état final (c’est ce que voient le mode calme et les visiteurs sans JavaScript).

### A4 · Score qui compte

```html
<div class="mx-carte mx-app" data-app="score">
  <div class="mx-score">
    <span class="mx-anneau mx-xl" data-anneau="86"></span>
    <div><span class="mx-chip">Score de performance</span><h3>Ton PC est bien réglé.</h3><p class="mx-mut">…</p></div>
  </div>
  <span class="mx-ex">exemple</span>
</div>
```

### A5 · Température qui monte

```html
<div class="mx-carte mx-app" data-app="temperature">
  <div class="mx-temp-l"><p class="mx-big"><span data-compteur="57" data-de="34" data-duree="2200">57</span><small>°C</small></p></div>
  <svg class="mx-courbe" data-points="49 51 53 52 50 52 55 58 61 63"></svg>
  <div class="mx-thermo" data-thermo="57" data-de="34" data-max="100"><i></i></div>
  <div class="mx-graduation"><span>0 °C</span><span>seuil 85 °C</span><span>100 °C</span></div>
  <span class="mx-ex">exemple</span>
</div>
```

### A6 · Historique qui se remplit, bouton Annuler

```html
<div class="mx-carte mx-app" data-app="historique">
  <div><b>Aujourd’hui</b> <span data-histo-total>5</span> actions</div>
  <div class="mx-histo">
    <div class="mx-hl"><div class="mx-r">
      <time>11:42</time>
      <span class="mx-o"><svg viewBox="0 0 24 24" aria-hidden="true">…</svg></span>
      <span class="mx-t"><b>Planification GPU accélérée</b><span data-alt="Revenu à la valeur d’origine">Carte graphique · Désactivé → Activé</span></span>
      <span class="mx-chip" data-alt="Annulé">Activé</span>
      <button class="mx-annuler" type="button" aria-pressed="false"><svg …/><span data-alt="Rétablir">Annuler</span></button>
    </div></div>
    …
  </div>
  <div class="mx-toast mx-toast-bas" data-toast data-annule="Réglage annulé" data-retabli="Réglage rétabli" role="status">
    <span class="mx-ck mx-rouge mx-on"></span><div><b data-toast-titre>Réglage annulé</b><small>Valeur sauvegardée remise · exemple</small></div><i class="mx-toast-temps"></i></div>
  <span class="mx-ex">exemple</span>
</div>
```

Les lignes arrivent de la plus ancienne à la plus récente et le total compte. Un clic sur `.mx-annuler` barre la ligne, échange les textes `data-alt` (et les remet au second clic) et rejoue la notification `[data-toast]` avec `data-annule` / `data-retabli`.

### A7 · Notification seule

```html
<div class="mx-toast mx-app" data-app="toast" data-delai="500" role="status">
  <span class="mx-ck mx-rouge mx-on"></span><div><b>Réglage annulé</b><small>Valeur sauvegardée remise · exemple</small></div>
  <i class="mx-toast-temps"></i>
</div>
```

`.mx-toast-bas` la place en bas de son bloc ; `.mx-toast-temps` est la barre de temps qui se vide.

### A8 à A11 · Écrans de l’app reconstitués (pour les fiches jeu)

Quatre écrans qui n’existent ni en capture ni dans la démo, recomposés d’après le code de l’app (`src/App/Views/Controller`, `Devices`, `src/UI/Shell/GameModeWindow.cs`, carte Pack de `Dashboard`) : textes, ordre, puces et états viennent de là. Les valeurs sont des exemples ; de vraies captures Windows les vérifieront. Exemples complets : page « Écrans de l’app » de la vitrine (sources dans le dossier de notes, `motion-vitrine/ecrans.html`).

**Séquence par étapes** (`data-app="manette"`, `"souris"`, `"packs"`) : le HTML décrit l’**état final** ; chaque élément `data-pas="n"` part d’un état « avant » et rejoint l’état écrit à l’étape *n* (`data-cadence` sur le bloc, 800 ms par étape par défaut, décimales permises) :

| Élément | Avant | À son étape |
|---|---|---|
| avec `data-avant="texte"` | affiche ce texte | reprend le texte du HTML |
| sans `data-avant` | classe `mx-on` inversée (interrupteur éteint, bouton non choisi, ligne inactive) | classe du HTML ; un interrupteur qui s’allume lance l’onde rouge sur sa carte |
| `data-appui` (bouton) | normal | pressé, sa barre se remplit |
| `.mx-toast` | caché | apparaît |

Pièces : `.mx-ecran` (fond de page de l’app), `.mx-pt` (titre de page + trait rouge + sous-titre), `.mx-stats` (bandeau de 3 chiffres), `.mx-act` (carte d’action : `.mx-ch` + note + `.mx-act-l` libellé et interrupteur), `.mx-sh` (titre de section + compte), `.mx-tws` / `.mx-tw` (cartes de réglage compactes), `.mx-imp` (puce « Impact léger », `.mx-fort`), `.mx-sw` (interrupteur taillé, `.mx-on`), `.mx-vit` (vitesse du pointeur).

```html
<div class="mx-carte mx-app mx-ecran" data-app="manette">
  <div class="mx-pt"><h3>Manette</h3><p>Réduit la latence d’entrée de tes manettes en coupant leurs économies d’énergie USB. Réversible.</p></div>
  <div class="mx-stats">
    <div><span class="mx-tl">…</span><div><small>Manettes connectées</small><strong data-compteur="1">1</strong><small>Manette Xbox sans fil</small></div></div>
    <div><div><small>Boost ULTRA</small><strong data-pas="1" data-avant="Inactif">Actif</strong><small data-pas="1" data-avant="Non installé">présentes et futures</small></div></div>
    …
  </div>
  <div class="mx-acts"><div class="mx-act">
    <div class="mx-ch"><span class="mx-tl">…</span><b>Boost manette ULTRA</b><span class="mx-chip">Puissant</span></div>
    <p>…</p>
    <div class="mx-act-l"><span>Activer pour toutes les manettes</span><i class="mx-sw mx-on" data-pas="1" aria-hidden="true"></i></div>
  </div> … </div>
  <div class="mx-sh"><b>Réglages manette (système)</b><span>Coupe les interférences de la Game Bar</span></div>
  <div class="mx-tws">
    <div class="mx-tw"><div><b>Le bouton Xbox n’ouvre plus la Game Bar</b><span class="mx-imps"><span class="mx-imp">Impact léger</span></span><p>…</p></div><i class="mx-sw mx-on" data-pas="2" aria-hidden="true"></i></div>
  </div>
  <div class="mx-toast mx-toast-bas" data-pas="1.6" role="status">…<b>Boost manette activé</b>…</div>
  <span class="mx-ex">exemple</span>
</div>
```

**A11 · carte Pack** (`data-app="packs"`) : une ligne `.mx-pk` par pack, la ligne active porte `.mx-on` (puce « Actif » + bouton Restaurer `.mx-pk-r`), les autres montrent `.mx-pk-bas` « Basculer ». Pour rejouer la bascule de Latence vers Stabilité : `data-pas="2"` sur les deux lignes, `data-pas="1" data-appui` sur le Basculer de Stabilité, `data-avant` sur les sous-titres (« actif · redémarrage » / « redémarrage »). Un seul pack actif à la fois. Pas de notification : dans l’app, la bascule se termine par la demande de redémarrage.

**Choisir le pack actif sans réécrire le HTML** : `data-actif="latence"` (ou `"stabilite"`, `"performance"`) sur la carte, chaque ligne repérée par `data-pack="latence"`, etc. Le script règle alors seul la ligne active, les sous-titres et les étapes (le pack d’avant est le premier autre pack, ou celui de `data-depart="…"`). Les `data-pas`, `data-avant` et `data-appui` écrits dans les lignes sont ignorés dans ce cas. Changer `data-actif` puis appeler `ClutchMotion.joue(carte)` rejoue la bascule.

```html
<!-- fiche Valorant, CS2, LoL : Latence actif ; fiche Fortnite, Warzone : data-actif="stabilite" -->
<div class="mx-carte mx-app mx-packs" data-app="packs" data-actif="latence" data-cadence="900">
  <h3>Pack</h3>
  <div class="mx-pk" data-pack="latence"><span class="mx-tl">…</span><div><b>Latence</b><small>redémarrage</small></div>
    <span class="mx-pk-actif"><span class="mx-chip">Actif</span><span class="mx-pk-r" title="Restaurer">…</span></span><span class="mx-pk-bas">Basculer</span></div>
  <div class="mx-pk" data-pack="stabilite">… même structure …</div>
  <div class="mx-pk" data-pack="performance">… même structure …</div>
  <p>Un seul pack actif · point de restauration avant chaque changement.</p>
</div>
```

**A10 · overlay de mesures** (`data-app="overlay"`, ancien « mode jeu ») : `.mx-ov` (360 px, coin taillé de 12 px, ombre), en-tête `.mx-ov-h` (logo, « Overlay de mesures », `.mx-ov-live` « En direct », `.mx-ov-ag` « Agrandir »), ping Internet `.mx-ov-ping` (« ms · ping Internet (1.1.1.1) »), grille `.mx-ov-g` (Processeur, Carte graphique, Fréq. processeur, Temp. carte graphique), rappel `.mx-ov-k`. Chaque valeur `data-direct-v="34" data-ecart="7" data-suffixe=" %"` bouge chaque seconde autour de sa base (`data-periode="2"` pour le ping, comme l’app), seulement à l’écran et onglet visible ; fixe en mode calme. **Jamais d’images par seconde** : l’app n’en mesure pas. À poser par-dessus une image de jeu (positionnement laissé à la page).

---

## Famille 2 · Fonds rouges animés (F1 à F7)

```html
<section data-fond="circuit lueurs grain"> … </section>
```

`motion.js` insère en premier enfant un `<div class="mx-fond" aria-hidden="true">` (vignette + lueur rouge basse communes) et y empile les variantes demandées, dans l’ordre :

| Variante | Rendu | Réagit à la souris |
|---|---|---|
| `grain` (F1) | grain fin qui vit | non |
| `lueurs` (F2) | grandes nappes rouges qui dérivent | oui, elles suivent un peu |
| `circuit` (F3) | pistes taillées, impulsions lumineuses | zone éclairée sous la souris |
| `balayage` (F4) | faisceaux obliques, ligne d’analyse, trame | légèrement |
| `grille` (F5) | sol en perspective qui avance, horizon rouge | la perspective suit |
| `braises` (F6) | particules en canvas (ordinateur seulement ; ailleurs, lueurs) | oui |
| `lames` (F7) | le X de ClutchX en filigrane, traversé de reflets | légèrement |

Contraintes : `[data-fond]` reçoit `position:relative; overflow:hidden; isolation:isolate`, donc pas de `position: sticky` d’un enfant qui devrait dépasser la section. Les couches restent derrière le contenu (`z-index:-1`). Changer de fond en direct : `ClutchMotion.fond(section, "grille grain")`.

---

## Famille 3 · Scènes de défilement (S1 à S7)

### S1 · Scène épinglée (l’image de l’app change avec le texte)

```html
<div class="mx-scene" data-scene>
  <div class="mx-scene-visuel">
    <figure><img src="/assets/img/app-accueil.jpg" alt="…" width="1100" height="678"></figure>
    <figure><img src="/assets/img/app-tweaks.jpg" alt="…" width="1100" height="678"></figure>
    <figure><img …>
      <div class="mx-toast mx-toast-bas mx-app" data-app="toast" data-delai="500" role="status">…</div></figure>
  </div>
  <div class="mx-scene-textes">
    <div class="mx-scene-num" data-scene-num aria-hidden="true"></div>
    <article data-etape><h3>Tu vois l’état de ton PC.</h3><p>…</p></article>
    <article data-etape><h3>111 réglages, rangés en 10 sections.</h3><p>…</p></article>
    <article data-etape><h3>3 packs, un point de restauration avant.</h3><p>…</p></article>
  </div>
</div>
```

Le visuel reste épinglé pendant que les étapes défilent ; l’étape au milieu de l’écran choisit l’image (même rang, ou `data-etape-visuel="n"` sur la figure). Les `data-app` contenus dans l’image active se rejouent. Sur téléphone (≤ 820 px), le visuel se colle en haut et les textes passent dessous.

### S2 · Profondeur 3D

```html
<div data-profondeur><div class="cap"><img …></div></div>
```

Les enfants directs basculent en 3D (rotation et échelle) selon la position dans l’écran.

### S3 · Parallaxe

```html
<div data-parallaxe=".2"> … </div>   <!-- négatif pour l’autre sens -->
```

### S4 · Apparitions

```html
<p data-apparition>…</p>
<div data-apparition="masque" data-delai="120">…</div>
```

Valeurs : `monte` (défaut), `masque`, `zoom`, `gauche`, `droite`, `flou`, `rideau` (coupe diagonale taillée), `coupe` (s’ouvre depuis le coin taillé). `data-delai` en millisecondes.

`masque`, `rideau` et `coupe` remplacent le `clip-path` de l’élément : ne pas les mettre sur un élément déjà taillé (`.mx-carte`, bouton…) ; envelopper celui-ci dans un `<div>` qui porte l’apparition.

### S5 · Titres qui se dévoilent

```html
<h2 data-titre>Tout s’annule, <em>à tout moment.</em></h2>
<h2 data-titre="nu">…</h2>   <!-- sans la barre rouge -->
```

Les mots montent un par un, puis une barre rouge se trace sous le titre.

### S6 · Cascade

```html
<ul data-cascade="90"> <li>…</li> <li>…</li> </ul>
```

Les enfants apparaissent l’un après l’autre (pas en millisecondes, défaut 80 ; `data-delai` pour décaler le départ).

### S7 · Transitions entre sections

```html
<div class="mx-lame" aria-hidden="true"></div>       <!-- lame rouge qui se déploie -->
<section class="mx-pente" data-fond="balayage">…</section>  <!-- bord haut en biais, liseré qui court -->
```

---

## Famille 4 · Micro-interactions (I1 à I6)

### I1 · Boutons taillés

```html
<a class="mx-btn mx-pri" href="/telechargement/" data-reflet data-aimant>Télécharger</a>
<a class="mx-btn mx-sec" href="…">Voir les packs</a>
<a class="mx-btn mx-fant" href="…">Lien discret</a>
```

`.mx-pri` (rouge), `.mx-sec` (sombre), `.mx-fant` (cadre seul), `.mx-gd` (grand). Survol : reflet qui traverse et lueur rouge. `data-reflet` : le reflet repasse de lui-même toutes les 7 s. `data-aimant` (ou `data-aimant="14"`) : le bouton suit un peu la souris.

### I2 · Cartes inclinées

```html
<div class="mx-carte" data-incline tabindex="0">…</div>   <!-- data-incline="10" : angle max en degrés, 7 par défaut -->
```

Inclinaison 3D qui suit la souris, bord taillé éclairé en rouge à l’endroit du pointeur, reflet.

### I3 · Curseur

`<body data-curseur>` : anneau taillé qui suit la souris (ordinateur seulement) et s’ouvre sur les liens, boutons, cartes inclinées et éléments `data-curseur-lien`. Le curseur système reste visible.

### I4 · Compteurs

```html
<span data-compteur="111">111</span>
<span data-compteur="0,25" data-de="1,8" data-duree="2000">0,25</span>
```

Le nombre écrit dans le HTML est la valeur finale (lue sans JavaScript et en mode calme). Les décimales et le format (fr ou en, selon `<html lang>`) sont repris de `data-compteur`.

### I5 · Transitions entre pages

Automatique dans les navigateurs qui gèrent les View Transitions entre documents (Chrome, Edge) : la nouvelle page entre par une coupe en biais, l’en-tête (`.top` ou `[data-entete]`) reste en place. Ailleurs, la page change normalement.

### I6 · Focus

Automatique : tout lien, bouton ou élément focalisable au clavier reçoit un contour net et une lueur rouge ; les `.mx-btn` reçoivent un cadre blanc taillé.

---

## Famille 5 · Navigation et pages (N1 à N11)

Pour le menu C, la page Obtenir et le gabarit guide. Tout ce qui suit la position de défilement passe par la même boucle que le reste ; ces états (progression, élément actif) restent actifs en mode calme, sans transition.

### N1 · Filet de progression de lecture

```html
<div class="mx-prog" data-progression aria-hidden="true"><i></i></div>            <!-- toute la page -->
<div class="mx-prog" data-progression="#article" aria-hidden="true"><i></i></div>  <!-- un article -->
```

### N2 · En-tête collant

```html
<header class="…" data-entete> … </header>
```

Reçoit `.mx-defile` dès qu’on quitte le haut de page (ombre ; la page peut densifier le fond avec `[data-entete].mx-defile`). Le collage lui-même (`position: sticky`) reste dans le CSS de la page. `data-entete` garde aussi l’en-tête fixe pendant les transitions entre pages (I5).

### N3 · Élément flottant (barre d’achat)

```html
<div class="mx-flottant" data-flottant="#scene-app" data-flottant-fin=".pied">
  <div class="mx-barre-achat"><div><b>ClutchX · 50 €</b><small>Première version à venir</small></div>
    <a class="mx-btn mx-pri" href="/obtenir/">Préviens-moi</a></div>
</div>
```

Visible quand le bas de la référence (`data-flottant`) passe au-dessus de 40 % de l’écran (sans référence : après 60 % d’écran défilé), caché quand `data-flottant-fin` entre dans l’écran. Caché, il est `inert`. Sa position (`fixed` en bas, `sticky`…) est décidée par la page ; `.mx-barre-achat` donne le style de barre taillée vitrée.

### N4 · Rail d’étapes

```html
<div class="mx-rail" data-rail>
  <span class="mx-rail-fil" aria-hidden="true"><i></i></span>
  <div data-rail-etape><span class="mx-rail-n">1</span><div><h3>…</h3><p>…</p></div></div>
  <div data-rail-etape><span class="mx-rail-n">2</span>…</div>
  <div data-rail-etape><span class="mx-rail-n">3</span>…</div>
</div>
```

Le fil se remplit avec la lecture (`--mx-v`), l’étape *i* s’allume (`.mx-vu`) quand le fil l’atteint. Rail horizontal : `.mx-rail.mx-h` (le placement des étapes reste à la page).

### N5 · Onglets, bascules, liste qui change l’image

```html
<div data-onglets="survol">
  <div role="tablist" aria-label="Ce qui est inclus">
    <button class="mx-choix" role="tab" id="t1" aria-controls="v1" aria-selected="true">111 réglages<span class="mx-fl" aria-hidden="true">→</span></button>
    <button class="mx-choix" role="tab" id="t2" aria-controls="v2" aria-selected="false">3 packs<span class="mx-fl" aria-hidden="true">→</span></button>
  </div>
  <div class="mx-vues">
    <figure id="v1" role="tabpanel" aria-labelledby="t1"><img …></figure>
    <figure id="v2" role="tabpanel" aria-labelledby="t2"><img …></figure>
  </div>
</div>
```

- `data-onglets` : clic et clavier (flèches, Début, Fin) ; `data-onglets="survol"` : choisit aussi au survol de la souris et au focus.
- Panneaux dans `.mx-vues` : fondu enchaîné avec halo rouge (les autres sont `inert`). Ailleurs : `hidden`.
- Styles fournis : `.mx-choix` (ligne qui glisse, fond rouge dégradé, flèche `.mx-fl` qui rougit), `.mx-bascule` (bascule segmentée : `<div class="mx-bascule" role="tablist">` + boutons `role="tab"`).
- Le HTML garde tous les panneaux visibles : sans JavaScript, tout se lit.

### N6 · Sommaire qui suit la lecture

```html
<nav class="mx-som" data-sommaire aria-label="Sommaire">
  <a href="#bref">En bref</a><a href="#causes">D’où vient le retard</a>…
</nav>
```

Le lien de la section lue (le dernier titre arrivé en haut de l’écran, là où un lien du sommaire le pose) reçoit `.mx-on` et `aria-current`. `.mx-som` : colonne collante (`--mx-som-haut`, 80 px par défaut) ; sous 900 px, rangée collante qui défile seule jusqu’au lien actif (`--mx-som-haut-tel`, 56 px). `data-sommaire` marche aussi sur les pastilles du menu.

### N7 · Jauge linéaire

```html
<span class="mx-jl" data-jauge="72"><i></i></span>   <!-- .mx-amb, .mx-gris ; data-max="100" -->
```

Se remplit en entrant dans l’écran. **Ne jamais écrire `style="width:…"`** (bloqué par la CSP) : la valeur passe par `data-jauge`.

### N8 · Bouton Copier

```html
<code id="cmd">…</code>
<button class="mx-btn mx-sec" type="button" data-copier="#cmd" data-copie="Copié" data-refus="Copie refusée">Copier</button>
```

### N9 · Défilé continu (logos, noms de jeux)

```html
<div class="mx-defilant"><div> <img …> <img …> … </div></div>
```

Le contenu est doublé par `motion.js` (copie `aria-hidden`) pour boucler sans saut ; pause au survol ; réglages : `--mx-defilant-duree` (30 s), `--mx-defilant-gap` (48 px). Mode calme : liste fixe.

### N10 · FAQ

```html
<details class="mx-faq"><summary>Un abonnement ?</summary><p>Non. 50 €, une fois.</p></details>
```

Le `+` rouge tourne en `×`, fond rouge dégradé à l’ouverture, dépliage en douceur dans les navigateurs qui le gèrent.

### N11 · Petits effets (CSS seul)

| Classe | Effet |
|---|---|
| `.mx-flotte` (`.mx-f2` décalé) | flotte doucement (6 s) |
| `.mx-appel` | pulsation rouge autour d’un bouton d’action |
| `.mx-lent` | zoom lent sur une image de fond (20 s, aller-retour) |
| `.mx-zoom` | zoom de l’image au survol (sur un conteneur, ou dans un lien survolé) |
| `.mx-contour` | titre en contour |
| `.mx-prix` | prix en dégradé blanc → rose → rouge |

### S2 bis · L’app qui se redresse

```html
<div data-profondeur="redresse"><figure><img …></figure></div>
```

Bascule en arrière en haut de l’écran (28°, échelle 0,9) et se pose à plat en défilant (charnière en haut).

---

## API JavaScript

```js
ClutchMotion.joue(el)            // rejoue un bloc data-app
ClutchMotion.fond(el, "grille")  // change les variantes d’un fond
ClutchMotion.init(racine)        // branche les effets d’un fragment ajouté après le chargement
ClutchMotion.calme / .souris / .leger   // états détectés (lecture seule)
```

## Vitrine

Une vitrine privée montre chaque effet (avec réglage d’intensité, curseur et mode réduit) et une page Sécurité entièrement animée. Ses sources sont rangées dans le dossier de notes de la session Pilotage (`vitrine/`), hors dépôt.
