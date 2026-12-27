<!--
title: Annuler un réglage Windows : comment ClutchX s’y prend
description: Avant de toucher à Windows, ClutchX sauvegarde l’état exact de chaque réglage. Ce qui est gardé, comment annuler, et ce qui se passe si l’app ne s’ouvre plus.
h1: Chaque réglage doit pouvoir s’annuler : comment ClutchX s’y prend
chapo: Optimiser Windows, c’est modifier des réglages profonds. Avant d’en changer un seul, il faut savoir comment revenir en arrière. Voici ce que ClutchX garde, et ce qu’il te laisse faire.
date: 2026-12-18
categorie: dossier
couverture: /assets/img/app-reglages.jpg
couverture_alt: La page Réglages de ClutchX : les réglages rangés par familles (valeurs d’exemple)
une: 1
lies: /logiciel/securite/, /aide/reparation/, /aide/kit-reparation/
cta: essayer
brouillon: 1
-->
## Pourquoi la marche arrière passe avant le gain

Un réglage Windows peut aider sur un PC et gêner sur un autre : même carte graphique, autre pilote, autre jeu, et le résultat change. Personne ne peut te garantir à l’avance qu’un réglage va t’apporter quelque chose. Ce qu’on peut garantir, c’est la possibilité de revenir exactement à l’état d’avant.

C’est pour ça que ClutchX est construit à l’envers de beaucoup d’outils d’optimisation : la question n’est pas « combien de réglages on applique », mais « est-ce qu’on sait tous les défaire ».

::: note Où on en est
La première version publique de ClutchX n’est pas encore sortie. Cet article décrit le fonctionnement prévu de l’app, tel qu’il est écrit dans son code. Il reste à le vérifier sur de vrais PC Windows avant la sortie.
:::

## Ce que ClutchX garde avant de changer un réglage

Avant chaque changement, ClutchX sauvegarde l’**état exact** du réglage qu’il va modifier, tel qu’il est sur ton PC à ce moment-là. C’est cette sauvegarde qui sert au retour.

La différence compte. Beaucoup de scripts d’optimisation « annulent » en remettant une valeur écrite d’avance, censée être celle de Windows par défaut. Si ton PC n’était pas réglé par défaut (un constructeur, un autre outil ou toi-même avez déjà changé quelque chose), cette annulation ne te ramène pas chez toi : elle t’emmène ailleurs. Repartir de l’état réel évite ce piège.

## Un point de restauration avant les gros changements

Pour les changements importants, comme l’application d’un pack, ClutchX crée en plus un point de restauration Windows. C’est un filet indépendant de l’app : il se gère depuis Windows lui-même.

::: attention La protection du système doit être active
Windows ne crée un point de restauration que si la protection du système est activée sur son disque. Si elle est coupée, ClutchX l’active avant de créer le point. [Le guide de réparation](/aide/reparation/) explique comment revenir à un point de restauration.
:::

## L’Historique : tout ce qui a changé, daté

Chaque action est gardée dans l’Historique, avec sa date. De là, tu annules un réglage précis, ou tout d’un coup avec **Tout remettre**.

::: ecran app-historique
L’Historique de ClutchX : chaque changement est daté et annulable. Aperçu de la version 1.0, valeurs d’exemple.
:::

## Ce qui ne s’applique jamais en paquet

Aucun pack ne coupe les protections de Windows : isolation du noyau, protections contre Spectre, hyperviseur. Ces réglages ne s’appliquent qu’à la main, un par un, avec un avertissement. Certains jeux, avec leur anti-triche, peuvent même exiger ces protections : la page [Isolation du noyau](/guides/reglages/isolation-noyau/) explique le compromis.

Le module BIOS fonctionne à part : il est en lecture seule. Il lit tes réglages, explique chacun et te dit où le changer toi-même dans l’UEFI, sans rien écrire dans ton BIOS.

## Et si l’app ne s’ouvre plus ?

Une marche arrière qui dépend de l’app ne sert à rien le jour où l’app ne démarre pas. Le [kit de réparation](/aide/kit-reparation/) est un petit programme à part, qui sait :

- tout remettre comme avant ;
- revenir à un point de restauration Windows ;
- réparer l’installation de ClutchX ;
- préparer un rapport de diagnostic pour le support.

Si Windows lui-même ne démarre plus, le kit ne peut rien : le [guide de réparation](/aide/reparation/) décrit les étapes de récupération de Windows, et le support t’accompagne.

## En résumé

- ClutchX sauvegarde l’état réel de chaque réglage avant de le changer.
- Un point de restauration Windows est créé avant les changements importants.
- L’Historique permet d’annuler un réglage ou tout d’un coup.
- Le kit de réparation prend le relais si l’app ne s’ouvre plus.

Ce n’est pas une promesse de gain : c’est la garantie de pouvoir essayer sans rester coincé.
