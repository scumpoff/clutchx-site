#!/usr/bin/env python3
"""Générateur du site ClutchX (aucune dépendance, Python 3.9+).

    python3 build.py            -> écrit le site complet dans dist/

Sources :
  config.json      adresses, e-mail de contact, identité de l'éditeur (champs à remplir)
  arbre.json       adresse de chaque page (en dossiers, sans .html) et pages-listes des rubriques
  src/fr/*.html    pages françaises ; src/en/*.html pages anglaises (servies sous /en/)
  src/fr/blog/*.md articles du blog (src/en/blog/ pour l'anglais), voir BLOG plus bas
  static/          fichiers copiés tels quels (CSS, JS, images, vidéos, favicon)
  CNAME            s'il existe (domaine perso), copié et utilisé pour les adresses absolues

Chaque page est écrite dans <chemin>/index.html (chemin lu dans arbre.json ou dans la métadonnée
« chemin: »). Les sources restent à plat ; tous les liens internes (href, src, srcset, data-src…)
sont réécrits en adresses absolues depuis la racine : « support.html », « ../assets/… » ou
« {{r}}prix.html » deviennent « /aide/support/ », « /assets/… », « /obtenir/ ». Chaque ancienne
adresse .html reçoit une page de redirection (meta refresh, canonical, noindex ; l'ancre et les
paramètres sont gardés par assets/js/redirection.js).

Chaque page commence par un bloc de métadonnées :
  <!--
  title: Titre de l'onglet
  description: Description pour les moteurs de recherche
  nav: identifiant du lien de menu actif (features, pricing, faq, support, download)
  alt: nom du fichier de la même page dans l'autre langue
  updated: (facultatif) AAAA-MM-JJ, date du dernier vrai changement de contenu ; donne lastmod au plan du site
  chemin: (facultatif) adresse de la page, ex. /jeux/valorant/ ; sinon arbre.json
  sans_barre: (facultatif) 1 = pas de barre « Préviens-moi » / « Obtenir » en bas sur téléphone
  -->
Dans le contenu, {{cle}} est remplacé par la valeur de config.json (ou par une marque
« À compléter » bien visible si la valeur est vide), {{r}} par la racine du site (« / »),
{{icon:nom}} par une icône, {{fr:fichier}} / {{en:fichier}} par le lien vers une page,
{{journal}} par la liste des versions et {{version_actuelle}} par le dernier numéro publié
(les deux lus dans versions.json, tenu par la publication : scripts/publication/canal_site.py).

    python3 build.py --brouillons   -> construit aussi la liste du blog avec les brouillons (aperçu)
"""
from __future__ import annotations

import hashlib
import html
import json
import math
import re
import shutil
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urljoin, urlparse

ICI = Path(__file__).resolve().parent
DIST = ICI / "dist"

# ── Icônes (traits, 24 × 24) ─────────────────────────────────────────────────
ICONES = {
    "home": '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    "sliders": '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    "wifi": '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h0"/>',
    "cog": '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    "chip": '<rect x="6" y="6" width="12" height="12"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    "trash": '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    "wrench": '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L3 18l3 3 6.2-6.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    "pulse": '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    "layers": '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "undo": '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    "shield": '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    "check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "x": '<path d="M6 6l12 12M18 6L6 18"/>',
    "download": '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    "bolt": '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    "gauge": '<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4-5"/>',
    "list": '<path d="M9 6h11M9 12h11M9 18h11M4 6h0M4 12h0M4 18h0"/>',
    "chat": '<path d="M4 5h16v11H9l-5 4z"/>',
    "mail": '<rect x="3" y="5" width="18" height="14"/><path d="M3 7l9 6 9-6"/>',
    "windows": '<path d="M3 5.5l7.5-1v7H3zM12.5 4.2L21 3v8.5h-8.5zM3 12.5h7.5v7L3 18.5zM12.5 12.5H21V21l-8.5-1.2z"/>',
    "key": '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
    "refresh": '<path d="M20 11a8 8 0 0 0-14.6-4.4L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.4L20 16"/><path d="M20 20v-4h-4"/>',
    "eye": '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    "lock": '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    "alert": '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h0"/>',
    "flag": '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    "folder": '<path d="M3 6h7l2 2h9v11H3z"/>',
    "copy": '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
    "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "play": '<path d="M7 4l13 8-13 8z"/>',
    "gamepad": '<path d="M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6L14 14h-4l-1 1.6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v3M5.5 12.5h3M16 12h0M18 13.5h0"/>',
    "bell": '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    "card": '<rect x="2" y="5" width="20" height="14"/><path d="M2 10h20M6 15h4"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
}


def icone(nom: str) -> str:
    return ('<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            + ICONES[nom] + "</svg>")


# ── Menu et pied de page (harmonisation validée par QCM le 18/12/2026) ─────────
# Menu court, sans sous-menu, tourné vers l'achat : quatre liens, puis « Visiter l’app » (bouton gris)
# et l'action (bouton rouge). Chaque lien : (clés « nav » qui l'allument, fichier, libellé, icône du panneau
# téléphone). Guides, Jeux, Blog et Mon compte ne sont plus liés que par le pied de page.
NAV = {
    "fr": [(("features", "changelog"), "fonctionnalites.html", "Fonctionnalités", "sliders"),
           (("trust",), "securite.html", "Sécurité", "shield"),
           (("pricing", "download"), "prix.html", "Prix", "card"),
           (("faq", "support", "repairkit"), "faq.html", "Aide", "chat")],
    "en": [(("features", "changelog"), "features.html", "Features", "sliders"),
           (("trust",), "security.html", "Security", "shield"),
           (("pricing", "download"), "pricing.html", "Pricing", "card"),
           (("faq", "support", "repairkit"), "faq.html", "Help", "chat")],
}
DEMO = {"fr": ("essayer.html", "Visiter l’app"), "en": ("try.html", "Tour the app")}
# Action de la barre : achat quand la vente est ouverte, sinon liste d'attente (page Obtenir, ancre #attente).
ACTION = {"fr": ("prix.html#attente", "Préviens-moi à la sortie", "Préviens-moi", "une fois", "Première version à venir"),
          "en": ("pricing.html#waitlist", "Notify me at launch", "Notify me", "one-time", "First release coming")}

# Pied de page en colonnes par thème (QCM du 18/12/2026) : Logiciel, Jeux, Guides, Aide, Légal, environ
# 35 liens. Les 10 réglages Windows passent par « Réglages Windows » (/guides/reglages/) et par le hub
# /guides/ (outils/verifier.py contrôle qu'aucune page du plan du site n'est orpheline). Un lien peut être un
# nom de fichier source (traduit par la réécriture des liens), une adresse depuis la racine (« /aide/ »),
# « fr:fichier » (page française depuis une page anglaise) ou une adresse externe.
DISCORD = "https://discord.gg/knnXjyn68N"
PIED = {
    "fr": [("Logiciel", [("fonctionnalites.html", "Fonctionnalités"), ("securite.html", "Sécurité"),
                         ("comparatif.html", "Comparatif"), ("essayer.html", "Visiter l’app"),
                         ("nouveautes.html", "Nouveautés"), ("prix.html", "Prix"), ("telecharger.html", "Télécharger")]),
           ("Jeux", [("par-jeu.html", "Tous les jeux"), ("fps-valorant.html", "Valorant"), ("fps-cs2.html", "Counter-Strike 2"),
                     ("fps-fortnite.html", "Fortnite"), ("fps-warzone.html", "Warzone"), ("fps-lol.html", "League of Legends")]),
           ("Guides", [("guides.html", "Tous les guides"), ("optimiser-pc-gamer.html", "Optimiser son PC gamer"),
                       ("augmenter-fps.html", "Augmenter ses FPS"), ("fps-qui-chutent.html", "FPS qui chutent"),
                       ("saccades-windows-11.html", "Jeu qui saccade"), ("ping-eleve.html", "Ping élevé"),
                       ("input-lag.html", "Input lag"), ("latence-dpc.html", "Latence DPC"),
                       ("frametime-1-low.html", "Frametime et 1 % low"), ("/guides/reglages/", "Réglages Windows"),
                       ("logiciel-optimisation-pc-gamer.html", "Choisir un logiciel"), ("glossaire.html", "Glossaire")]),
           ("Aide", [("/aide/", "Aide et questions"), ("/aide/#contact", "Nous contacter"),
                     ("antivirus.html", "Antivirus et SmartScreen"), ("reparation.html", "Guide de réparation"),
                     ("kit-reparation.html", "Kit de réparation"), ("compte.html", "Mon compte"), (DISCORD, "Discord")]),
           ("Légal", [("cgu.html", "CGU"), ("confidentialite.html", "Confidentialité"),
                      ("mentions-legales.html", "Mentions légales"), ("remboursement.html", "Remboursement")])],
    "en": [("Software", [("features.html", "Features"), ("security.html", "Security"),
                         ("comparison.html", "Comparison"), ("try.html", "Tour the app"),
                         ("changelog.html", "Changelog"), ("pricing.html", "Pricing"), ("download.html", "Download")]),
           ("Games", [("by-game.html", "All games"), ("fps-valorant.html", "Valorant"), ("fps-cs2.html", "Counter-Strike 2"),
                      ("fps-fortnite.html", "Fortnite"), ("fps-warzone.html", "Warzone"), ("fps-lol.html", "League of Legends")]),
           ("Guides", [("guides.html", "All guides"), ("/guides/reglages/", "Windows settings (French)"),
                       ("fr:glossaire.html", "Glossary (French)")]),
           ("Help", [("/en/help/", "Help and FAQ"), ("/en/help/#contact", "Contact us"),
                     ("antivirus.html", "Antivirus and SmartScreen"), ("repair.html", "Repair guide"),
                     ("repair-kit.html", "Repair kit"), ("account.html", "My account"), (DISCORD, "Discord")]),
           ("Legal", [("terms.html", "Terms of Use"), ("privacy.html", "Privacy"), ("legal-notice.html", "Legal notice"),
                      ("refund.html", "Refunds")])],
}

TEXTES = {
    "fr": {"skip": "Aller au contenu", "menu": "Menu", "buy": "Acheter", "lang_other": "English",
           "lang_code_other": "EN", "lang_label": "Read this page in English", "home": "Accueil ClutchX",
           "nav_label": "Navigation principale", "foot_note": "ClutchX est un logiciel indépendant, sans lien avec Microsoft ni avec un éditeur de jeu ou d’anti-triche. Windows est une marque de Microsoft Corporation. Marques, logos et visuels appartenant à leurs propriétaires respectifs. ClutchX n’est affilié à aucun éditeur.",
           "foot_privacy": "Ce site ne dépose aucun cookie et ne contient aucun traceur ni outil de mesure d’audience.",
           "todo": "À compléter", "home_short": "Accueil", "crumbs": "Fil d’Ariane"},
    "en": {"skip": "Skip to content", "menu": "Menu", "buy": "Buy", "lang_other": "Français",
           "lang_code_other": "FR", "lang_label": "Lire cette page en français", "home": "ClutchX home",
           "nav_label": "Main navigation", "foot_note": "ClutchX is independent software, not affiliated with Microsoft or with any game or anti-cheat publisher. Windows is a trademark of Microsoft Corporation. Trademarks, logos and visuals belong to their respective owners. ClutchX is not affiliated with any publisher.",
           "foot_privacy": "This site sets no cookies and contains no trackers or audience measurement.",
           "todo": "To be completed", "home_short": "Home", "crumbs": "Breadcrumb"},
}

LOCALE = {"fr": "fr_FR", "en": "en_US"}

# Fil d'Ariane : affiché sur les pages qui ont la métadonnée « crumb » (guides), sur les articles du blog
# et sur les pages-listes des rubriques ; ses étapes suivent l'adresse (arbre.json › libelles).


def lire_config() -> dict:
    cfg = json.loads((ICI / "config.json").read_text(encoding="utf-8"))
    cname = ICI / "CNAME"
    if cname.exists() and cname.read_text().strip():
        cfg["base_url"] = "https://" + cname.read_text().strip().strip("/") + "/"
    if not cfg["base_url"].endswith("/"):
        cfg["base_url"] += "/"
    return cfg


MOIS = {"fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre",
               "octobre", "novembre", "décembre"],
        "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September",
               "October", "November", "December"]}

JOURNAL_VIDE = {
    "fr": 'Aucune version publiée pour l’instant. La première arrivera au lancement : <a href="/obtenir/#attente">laisse ton e-mail</a>, on te prévient à la sortie. Tu peux aussi suivre le <a href="{d}" rel="noopener">Discord</a>.',
    "en": 'No version published yet. The first one will arrive at launch: <a href="/en/get/#waitlist">leave your e-mail</a> and we will tell you when it is out. You can also follow the <a href="{d}" rel="noopener">Discord</a>.',
}


def lire_versions() -> list:
    """Versions publiées (versions.json), la plus récente en premier ; les versions retirées sont exclues."""
    f = ICI / "versions.json"
    if not f.exists():
        return []
    donnees = json.loads(f.read_text(encoding="utf-8"))
    vues = [v for v in donnees.get("versions", []) if not v.get("retiree")]
    return sorted(vues, key=lambda v: tuple(int(x) for x in v["version"].split(".")), reverse=True)


def date_longue(iso: str, lang: str) -> str:
    a, m, j = (int(x) for x in iso.split("-"))
    return f"{j} {MOIS['fr'][m - 1]} {a}" if lang == "fr" else f"{MOIS['en'][m - 1]} {j}, {a}"


def journal(lang: str, versions: list, cfg: dict) -> str:
    if not versions:
        return f'<p class="muted">{JOURNAL_VIDE[lang].format(d=html.escape(cfg["discord_url"], quote=True))}</p>'
    lignes = ['<ol class="rel-list">']
    for v in versions:
        notes = v.get("notes_" + lang) or v.get("notes_fr") or []
        quand = date_longue(v["date"], lang)
        if v.get("obligatoire"):
            quand += " · mise à jour importante" if lang == "fr" else " · important update"
        puces = "".join(f"<li>{html.escape(n)}</li>" for n in notes)
        lignes.append(f'<li id="v{html.escape(v["version"])}"><h2 class="h3">ClutchX {html.escape(v["version"])}</h2>'
                      f'<p class="small">{quand}</p><div class="rel-body"><ul>{puces}</ul></div></li>')
    lignes.append("</ol>")
    return "\n".join(lignes)


def version_actuelle(lang: str, versions: list) -> str:
    if not versions:
        return "à venir" if lang == "fr" else "coming soon"
    v = versions[0]
    return f"{html.escape(v['version'])} ({date_longue(v['date'], lang)})"


VERSIONS: list = []

# Vente ouverte seulement quand une version est publiée (décision du 16/12/2026) : on ne vend pas un
# produit qu'on ne peut pas télécharger. Sans version dans versions.json, chaque bouton d'achat devient
# un libellé sans lien de paiement ; site.js refait le contrôle au chargement (telechargement/infos.json).
ACHAT_FERME = {
    "fr": "Disponible avec la première version publique",
    "en": "Available with the first public release",
}
ACHAT_FERME_COURT = {"fr": "Première version à venir", "en": "First release coming"}   # boutons « sm »


def vente_ouverte() -> bool:
    return bool(VERSIONS)


def fermer_achats(page_html: str, cfg: dict, lang: str) -> str:
    """Remplace chaque lien vers le paiement par un libellé inerte (aucune adresse Polar dans la page)."""
    url = re.escape(html.escape(cfg["purchase_url"], quote=True))
    motif = re.compile(r'<a (?P<av>[^>]*?)href="' + url + r'"(?P<ap>[^>]*)>.*?</a>', re.S)

    def rep(m: re.Match) -> str:
        attrs = (m.group("av") + m.group("ap")).replace('rel="noopener"', "").strip()
        attrs = re.sub(r'class="([^"]*)"', lambda c: f'class="{c.group(1)} off"', attrs, count=1)
        court = re.search(r'class="[^"]*\bsm\b', attrs) is not None
        libelle = ACHAT_FERME_COURT[lang] if court else ACHAT_FERME[lang]
        return f'<span {attrs} data-achat-ferme aria-disabled="true" title="{ACHAT_FERME[lang]}">{libelle}</span>'

    return motif.sub(rep, page_html)


def attente_si_ferme(page_html: str, cfg: dict, lang: str) -> str:
    """Bouton d'achat marqué data-ferme="attente" (le héros de l'accueil) : tant que la vente est fermée,
    il mène à la liste d'attente (« Préviens-moi à la sortie ») au lieu de devenir un libellé inerte.
    Appelée avant reecrire_liens, qui transforme prix.html#attente en adresse propre."""
    motif = re.compile(r'<a (?P<attrs>[^>]*?)data-ferme="attente"(?P<suite>[^>]*)>.*?</a>', re.S)

    def rep(m: re.Match) -> str:
        if vente_ouverte():
            return m.group(0).replace(' data-ferme="attente"', "")
        classe = re.search(r'class="([^"]*)"', m.group("attrs") + m.group("suite"))
        return f'<a class="{classe.group(1) if classe else "btn pri lg"}" href="{ACTION[lang][0]}">{ACTION[lang][1]}</a>'

    return motif.sub(rep, page_html)


def passer_par_obtenir(page_html: str, cfg: dict, lang: str, chemin: str) -> str:
    """Vente ouverte : hors de la page Obtenir, les boutons d'achat y mènent au lieu d'ouvrir Polar. C'est là que
    sont rappelés les conditions, le remboursement et les 14 jours, juste sous le bouton de paiement."""
    obtenir = ACTION[lang][0].split("#")[0]
    if not vente_ouverte() or chemin == ("obtenir/" if lang == "fr" else "en/get/"):
        return page_html
    url = re.escape(html.escape(cfg["purchase_url"], quote=True))
    return re.sub(r'href="' + url + r'"(?: rel="noopener")?', lambda m: f'href="{obtenir}"', page_html)


def verifier_production(cfg: dict) -> None:
    """Signale un site indexé dont le paiement ou le portail pointe encore vers le bac à sable Polar."""
    bac = [k for k in ("purchase_url", "portal_url") if "sandbox" in str(cfg.get(k, ""))]
    if bac:
        print("ATTENTION : bac à sable Polar encore utilisé pour " + ", ".join(bac)
              + (" alors que le site est indexable." if cfg.get("indexable", True) else "."))


def verifier_lien_achat(cfg: dict) -> None:
    """Dans le dépôt clutchx, signale un écart avec AppConfig.PurchaseUrl (la source de vérité de l'app)."""
    src = ICI.parent / "src" / "Core" / "Services" / "AppConfig.cs"
    if not src.exists():
        return
    m = re.search(r'PurchaseUrl\s*=\s*"([^"]*)"', src.read_text(encoding="utf-8"))
    if m and m.group(1) and m.group(1) != cfg["purchase_url"]:
        print("ATTENTION : config.json purchase_url diffère de AppConfig.PurchaseUrl :\n  " + m.group(1))


def aplatir(cfg: dict, prefixe: str = "") -> dict:
    plat = {}
    for k, v in cfg.items():
        if isinstance(v, dict):
            plat.update(aplatir(v, prefixe + k + "."))
        elif not k.startswith("_"):
            plat[prefixe + k] = v
    return plat


def lire_page(chemin: Path) -> tuple[dict, str]:
    texte = chemin.read_text(encoding="utf-8")
    m = re.match(r"\s*<!--(.*?)-->", texte, re.S)
    if not m:
        sys.exit(f"Bloc de métadonnées manquant : {chemin}")
    meta = {}
    for ligne in m.group(1).strip().splitlines():
        cle, _, val = ligne.partition(":")
        meta[cle.strip()] = val.strip()
    return meta, texte[m.end():]


def inclure(contenu: str, lang: str) -> str:
    """{{inc:nom}} insère src/_partiels/<lang>/nom.html (blocs partagés entre pages)."""
    def rep(m: re.Match) -> str:
        f = ICI / "src" / "_partiels" / lang / (m.group(1) + ".html")
        if not f.exists():
            sys.exit(f"Partiel introuvable : {f}")
        return f.read_text(encoding="utf-8")
    return re.sub(r"\{\{inc:([a-z0-9\-]+)\}\}", rep, contenu)


def conditions(contenu: str, plat: dict) -> str:
    """<!--si cle-->…<!--sinon-->…<!--fin--> : garde le premier bloc si la clé de config.json est vraie, sinon le second.
    Sert à l'interrupteur « visuels_officiels » (logos et visuels de jeux, voir docs/site/MARQUES.md)."""
    def rep(m: re.Match) -> str:
        if m.group(1) not in plat:
            sys.exit(f"Condition inconnue : {m.group(1)}")
        return m.group(2) if plat[m.group(1)] else (m.group(3) or "")
    return re.sub(r"<!--si ([a-z_]+)-->(.*?)(?:<!--sinon-->(.*?))?<!--fin-->", rep, contenu, flags=re.S)


def remplacer(contenu: str, lang: str, r: str, plat: dict, etiquettes: dict) -> str:
    contenu = conditions(inclure(contenu, lang), plat)

    def rep(m: re.Match) -> str:
        cle = m.group(1)
        if cle == "r":
            return r
        if cle.startswith("icon:"):
            return icone(cle[5:])
        if cle.startswith("fr:"):
            return r + cle[3:]
        if cle.startswith("en:"):
            return r + "en/" + cle[3:]
        if cle == "year":
            return str(date.today().year)
        if cle == "journal":
            return journal(lang, VERSIONS, plat)
        if cle == "version_actuelle":
            return version_actuelle(lang, VERSIONS)
        if cle == "attente_api":   # fonction de liste d'attente (session 10) : vide tant qu'elle n'est pas en ligne
            return html.escape(str(plat.get("attente_api") or ""), quote=True)
        if cle == "email_link":
            email = plat.get("contact_email", "")
            if email:
                return f'<a href="mailto:{html.escape(email)}">{html.escape(email)}</a>'
            cle = "contact_email"
        if cle not in plat:
            sys.exit(f"Variable inconnue : {{{{{cle}}}}}")
        val = plat[cle]
        if val in ("", None):
            nom = etiquettes.get(cle, {}).get(lang, cle)
            return f'<mark class="todo">[{TEXTES[lang]["todo"]} : {html.escape(nom)}]</mark>'
        return html.escape(str(val), quote=True)

    return re.sub(r"\{\{([a-z0-9_.:\-]+)\}\}", rep, contenu)


def insecables(contenu: str) -> str:
    """Typographie française : espace insécable avant ? ! : ; » et après «, dans le texte seulement."""
    morceaux = re.split(r"(<[^>]+>)", contenu)
    ferme = 0
    for i, m in enumerate(morceaux):
        if m.startswith("<"):
            nom = re.match(r"</?([a-zA-Z0-9]+)", m)
            if nom and nom.group(1).lower() in ("code", "pre", "script", "style", "kbd"):
                ferme += -1 if m.startswith("</") else 1
            continue
        if ferme == 0 and m.strip():
            m = re.sub(r"[ \u00a0]([?!;:»])", "\u00a0\\1", m)
            m = re.sub(r"«[ \u00a0]", "«\u00a0", m)
            morceaux[i] = m
    return "".join(morceaux)


def origine_api(cfg: dict) -> str:
    """Origines appelées par les pages (désinscription, espace client : Supabase Auth et fonction compte),
    ajoutées au connect-src du CSP. Seulement en https, sans doublon."""
    origines = []
    for cle in ("desinscription_api", "supabase_url", "attente_api"):
        u = urlparse(cfg.get(cle, ""))
        o = f"{u.scheme}://{u.netloc}"
        if u.scheme == "https" and u.netloc and o not in origines:
            origines.append(o)
    return "".join(" " + o for o in origines)


MARQUES: dict = {}      # « css/site.css » -> début de l'empreinte du fichier


def ressource(r: str, nom: str) -> str:
    """Adresse d'une feuille ou d'un script de static/assets/, avec une marque tirée de son contenu
    (« site.css?v=1a2b3c4d ») : les fichiers restent 10 minutes en cache, une page neuve ne doit pas
    recevoir l'ancien style. Pas pour redirection.js (outils/redirections.py cherche son adresse exacte)."""
    if nom not in MARQUES:
        MARQUES[nom] = hashlib.sha256((ICI / "static" / "assets" / nom).read_bytes()).hexdigest()[:8]
    return f"{r}assets/{nom}?v={MARQUES[nom]}"


def marquer_ressources(page_html: str) -> str:
    """Même marque pour une feuille ou un script appelé à la main dans une page (accueil-v2.css, pages-aide.js).
    Une adresse inconnue reste telle quelle : outils/verifier.py la signale."""
    def rep(m: re.Match) -> str:
        if not (ICI / "static" / "assets" / m.group(2)).is_file():
            return m.group(0)
        return f'{m.group(1)}{ressource(RACINE, m.group(2))}"'
    return re.sub(rf'(\s(?:href|src)="){re.escape(RACINE)}assets/((?:css|js)/[\w./-]+\.(?:css|js))"', rep, page_html)


def script_page(meta: dict, r: str) -> str:
    """Scripts propres à une page, chargés en 'self' dans l'ordre écrit : « js: compte » → assets/js/compte.js ;
    plusieurs noms séparés par des virgules (« js: motion, pages-guides »), comme pour « css: »."""
    sortie, vus = "", set()
    for nom in filter(None, (x.strip() for x in meta.get("js", "").split(","))):
        if not re.fullmatch(r"[a-z0-9-]+", nom) or not (ICI / "static" / "assets" / "js" / f"{nom}.js").exists():
            sys.exit(f"Script de page introuvable : {nom}")
        if nom in vus:
            continue
        vus.add(nom)
        sortie += f'<script src="{ressource(r, f"js/{nom}.js")}" defer></script>\n'
    return sortie




def feuilles_page(meta: dict, r: str) -> str:
    """Feuilles de style propres à une page (métadonnée « css: accueil-v2, blog » → assets/css/<nom>.css)."""
    sortie = ""
    for nom in filter(None, (x.strip() for x in meta.get("css", "").split(","))):
        if not re.fullmatch(r"[a-z0-9-]+", nom) or not (ICI / "static" / "assets" / "css" / f"{nom}.css").exists():
            sys.exit(f"Feuille de style de page introuvable : {nom}")
        sortie += f'<link rel="stylesheet" href="{ressource(r, f"css/{nom}.css")}">\n'
    return sortie


# ── Arborescence : adresses en dossiers ──────────────────────────────────────
ARBRE: dict = {}
PLACES: dict = {}       # (langue, fichier source) -> chemin (« », « aide/faq/ », « 404.html »)
ANCIENNES: dict = {}    # ancienne adresse depuis la racine (« support.html ») -> nouveau chemin
FUSIONS: dict = {}      # page retirée et fondue dans une autre (arbre.json « fusions ») : ancienne adresse -> « chemin/#ancre »
PAGES: dict = {}        # chemin -> {"lang", "h1", "description", "noindex", "alt"}
ORDRE: dict = {}        # chemin -> rang dans arbre.json (ordre des cartes des pages-listes)
RACINE = "/"            # chemin de la racine du site (« / » avec le domaine perso)


def lire_arbre() -> dict:
    return json.loads((ICI / "arbre.json").read_text(encoding="utf-8"))


def normaliser_chemin(c: str) -> str:
    c = c.strip().strip("/")
    return "" if not c else (c if c.endswith(".html") else c + "/")


def place(lang: str, nom: str, meta: dict) -> str:
    """Chemin d'une page source : métadonnée « chemin: », sinon arbre.json, sinon règles par défaut."""
    if meta.get("chemin"):
        return normaliser_chemin(meta["chemin"])
    if nom in ARBRE[lang]:
        return ARBRE[lang][nom]
    base, pre = nom[:-5], ("" if lang == "fr" else "en/")
    jeux, reglages, guides = (("jeux/", "guides/reglages/", "guides/") if lang == "fr"
                              else ("en/games/", "en/guides/settings/", "en/guides/"))
    if base.startswith("fps-"):
        return f"{jeux}{base[4:]}/"
    if base.startswith("reglage-"):
        return f"{reglages}{base[8:]}/"
    if meta.get("crumb") == "guides":
        return f"{guides}{base}/"
    sys.exit(f"Page sans place dans l'arborescence : src/{lang}/{nom} (ajoute-la à arbre.json "
             f"ou mets « chemin: /{pre}… » dans son bloc de métadonnées)")


def adresse(chemin: str) -> str:
    """Adresse depuis la racine du serveur : « /aide/faq/ »."""
    return RACINE + chemin


LIEN_ATTR = re.compile(r'(\s(?:href|src|poster|action|data-[a-z-]+)=")([^"]*)(")')
SRCSET_ATTR = re.compile(r'(\ssrcset=")([^"]*)(")')
RESSOURCE = re.compile(r"^(?:\.\.?/|/)?[A-Za-z0-9_\-./]+\.(?:html|json|mp4|webm|jpe?g|png|svg|webp|avif|css|js|xml)(?:[?#].*)?$")


def nouvelle_adresse(valeur: str, dossier: str, base: str) -> str:
    """Réécrit un lien interne : résolu depuis l'ancienne place de la page (« / » ou « /en/ »),
    puis traduit vers la nouvelle adresse si c'est une page déplacée. Liens externes inchangés."""
    v = valeur.strip()
    if not v or v.startswith(("#", "mailto:", "tel:", "data:", "javascript:", "{{")):
        return valeur
    site = v.startswith(base)           # adresse absolue du site (canonical, hreflang) : reste absolue
    if site:
        v = RACINE + v[len(base):]
    u = urlparse(v)
    if u.scheme or u.netloc:
        return valeur
    absolu = urlparse(urljoin("https://site" + dossier, v))
    chemin = absolu.path
    cle = chemin[len(RACINE):] if chemin.startswith(RACINE) else chemin.lstrip("/")
    fragment = absolu.fragment
    if cle in FUSIONS:
        c, _, ancre = FUSIONS[cle].partition("#")
        chemin, fragment = adresse(c), fragment or ancre
    elif cle in ANCIENNES:
        chemin = adresse(ANCIENNES[cle])
    if site:
        chemin = base + chemin[len(RACINE):]
    return chemin + (f"?{absolu.query}" if absolu.query else "") + (f"#{fragment}" if fragment else "")


def reecrire_liens(page_html: str, dossier: str, base: str) -> str:
    def attr(m: re.Match) -> str:
        nom = m.group(1).strip().split("=")[0]
        val = m.group(2)
        if nom.startswith("data-") and not RESSOURCE.match(val):
            return m.group(0)
        return m.group(1) + nouvelle_adresse(val, dossier, base) + m.group(3)

    def jeu(m: re.Match) -> str:
        parts = []
        for morceau in m.group(2).split(","):
            bouts = morceau.strip().split()
            if bouts:
                bouts[0] = nouvelle_adresse(bouts[0], dossier, base)
            parts.append(" ".join(bouts))
        return m.group(1) + ", ".join(parts) + m.group(3)

    return SRCSET_ATTR.sub(jeu, LIEN_ATTR.sub(attr, page_html))


# Balises de mise en forme : retirées sans espace (« <em>changé</em>, et » donne « changé, et »). Deux balises
# collées (« <b>Titre</b><small>texte</small> ») gardent une espace : ce sont deux blocs à l'écran.
EN_LIGNE = r"(?:a|abbr|b|code|em|i|kbd|mark|small|span|strong|sub|sup)"


def texte_brut(fragment: str) -> str:
    t = re.sub(rf"(</{EN_LIGNE}>)(?=<{EN_LIGNE}\b)", r"\1 ", fragment)
    t = re.sub(rf"</?{EN_LIGNE}(?:\s[^>]*)?>", "", t)
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t))
    return html.unescape(re.sub(r" ([,.])(?=\s|$)", r"\1", t)).strip()


def fil_ariane(lang: str, chemin: str, titre: str) -> list:
    """[(libellé, chemin)] de l'accueil jusqu'à la page (le dernier élément est la page elle-même)."""
    t = TEXTES[lang]
    racine_lang = "" if lang == "fr" else "en/"
    etapes = [(t["home_short"], racine_lang)]
    morceaux = chemin[len(racine_lang):].strip("/").split("/") if chemin.strip("/") else []
    for k in range(1, len(morceaux)):
        prefixe = racine_lang + "/".join(morceaux[:k]) + "/"
        if prefixe in PAGES:
            lib = ARBRE.get("libelles", {}).get(lang, {}).get(prefixe) or PAGES[prefixe]["h1"]
            etapes.append((lib, prefixe))
    etapes.append((titre, chemin))
    return etapes


TITRE_MAX = 60      # au-delà, les moteurs de recherche coupent la fin du titre


def titre_onglet(titre: str) -> str:
    """« Titre · ClutchX », sauf si le nom ferait dépasser TITRE_MAX : il reste dans og:site_name et l'adresse."""
    complet = f"{titre} · ClutchX"
    return complet if len(complet) <= TITRE_MAX else titre


def _page(lang: str, chemin: str, meta: dict, corps: str, cfg: dict) -> str:
    """Gabarit commun. chemin = adresse de la page (« », « aide/faq/ », « 404.html ») ;
    meta["_alt"] = chemin de la page jumelle dans l'autre langue, ou None."""
    t = TEXTES[lang]
    r = RACINE
    base = cfg["base_url"]
    titre = meta["title"]
    # Harmonisation : l'accueil est le modèle et ne change pas ; les autres pages prennent la couche
    # « pages » de commun.css (règles limitées à main.cm) et un visuel gris sous leur appel final.
    accueil = chemin in ("", "en/")
    if not accueil and cfg.get("visuels_officiels"):
        corps = fond_appel(corps, r)
    corps = tableaux_en_fiches(corps)
    fil = fil_ariane(lang, chemin, meta.get("crumb_titre", titre)) if meta.get("crumb") else []
    if fil:
        items = "".join(f'<li><a href="{adresse(c)}">{html.escape(l)}</a></li>' for l, c in fil[:-1])
        corps = (f'<nav class="crumbs wrap" aria-label="{t["crumbs"]}"><ol>{items}'
                 f'<li aria-current="page">{html.escape(fil[-1][0])}</li></ol></nav>\n' + corps)
    ici = r if lang == "fr" else r + "en/"
    autre = "en" if lang == "fr" else "fr"
    url = base + chemin
    alt = meta.get("_alt")
    url_alt = base + (alt if alt is not None else ("" if autre == "fr" else "en/"))
    lien_alt = adresse(alt if alt is not None else ("" if autre == "fr" else "en/"))
    fr_url, en_url = (url, url_alt) if lang == "fr" else (url_alt, url)
    titre_complet = titre if chemin in ("", "en/") else titre_onglet(titre)
    desc = meta["description"]
    actif = meta.get("nav", "")
    def lien(f: str) -> str:
        if f.startswith(("/", "https://")):
            return f
        return (r + f[3:]) if f.startswith("fr:") else ici + f
    def vers_fr(f: str) -> bool:
        # lien d'une page anglaise vers une page française (guides pas encore traduits)
        return f.startswith("fr:") or (lang == "en" and f.startswith("/") and not f.startswith("/en/"))
    liens_menu = "".join(
        f'<li><a href="{lien(f)}"{" aria-current=page" if actif in cles else ""}>{icone(ic)}<span>{lib}</span></a></li>'
        for cles, f, lib, ic in NAV[lang])
    act = ACTION[lang]
    demo_f, demo_lib = DEMO[lang]
    if vente_ouverte():
        achat = html.escape(cfg['purchase_url'], quote=True)
        bouton_action = f'<a class="btn pri hd-b" href="{achat}" rel="noopener">{t["buy"]} · {html.escape(cfg["price_" + lang])}</a>'
        bouton_court = f'<a class="btn pri" href="{achat}" rel="noopener">{t["buy"]}</a>'
    else:
        bouton_action = f'<a class="btn pri hd-b gx-attente" href="{ici}{act[0]}">{act[1]}</a>'
        bouton_court = f'<a class="btn pri gx-attente" href="{ici}{act[0]}">{act[2]}</a>'
    # Barre du bas (téléphone) : absente des pages ouvertes depuis un e-mail pour confirmer ou se désinscrire,
    # où « Préviens-moi » contredirait ce que la personne vient de faire.
    sans_barre = bool(meta.get("sans_barre"))
    barre = "" if sans_barre else (
        f'<div class="gx-bas"><span><b>ClutchX · {html.escape(cfg["price_" + lang])}</b>'
        f'<small>{act[3] if vente_ouverte() else act[4]}</small></span>{bouton_court}</div>\n')
    pied = "".join(
        f'<div><h2>{tit}</h2><ul>' + "".join(
            f'<li><a href="{lien(f)}"{" hreflang=fr" if vers_fr(f) else ""}{" rel=noopener" if f.startswith("https://") else ""}>{lib}</a></li>' for f, lib in liens) + "</ul></div>"
        for tit, liens in pied_avec_blog(lang))
    image = meta.get("_image") or base + "assets/img/og-" + lang + ".jpg"
    ldjson = ""
    if meta.get("schema") == "app":
        donnees = {
            "@context": "https://schema.org", "@type": "SoftwareApplication", "name": "ClutchX",
            "operatingSystem": "Windows 10, Windows 11", "applicationCategory": "UtilitiesApplication",
            "url": url, "image": base + "assets/img/og-" + lang + ".jpg", "description": desc, "inLanguage": "fr",   # l'app est en français seulement, même sur les pages anglaises
            "offers": {"@type": "Offer", "price": cfg["price_amount"], "priceCurrency": "EUR", "url": cfg["purchase_url"],
                       "availability": "https://schema.org/" + ("InStock" if vente_ouverte() else "OutOfStock")},
        }
        if not vente_ouverte():
            donnees["offers"].pop("url")
        if VERSIONS:
            donnees["softwareVersion"] = VERSIONS[0]["version"]
        ldjson = '<script type="application/ld+json">' + json.dumps(donnees, ensure_ascii=False) + "</script>"
    if chemin in ("", "en/"):
        racine = base + ("" if lang == "fr" else "en/")
        site = {"@context": "https://schema.org", "@graph": [
            {"@type": "Organization", "@id": base + "#org", "name": "ClutchX", "url": base,
             "logo": base + "assets/img/logo-512.png", "sameAs": [cfg["discord_url"]]},
            {"@type": "WebSite", "@id": racine + "#site", "name": "ClutchX", "url": racine,
             "inLanguage": lang, "publisher": {"@id": base + "#org"}}]}
        ldjson += '<script type="application/ld+json">' + json.dumps(site, ensure_ascii=False) + "</script>"
    if fil:
        fil_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": l, "item": base + c} for i, (l, c) in enumerate(fil)]}
        ldjson += '<script type="application/ld+json">' + json.dumps(fil_ld, ensure_ascii=False) + "</script>"
    if meta.get("schema") in ("article", "blog"):
        art = {"@context": "https://schema.org", "@type": "BlogPosting" if meta["schema"] == "blog" else "Article",
               "headline": titre, "description": desc,
               "inLanguage": lang, "url": url, "mainEntityOfPage": url, "image": image,
               "datePublished": meta.get("published", meta.get("updated", date.today().isoformat())),
               "dateModified": meta.get("updated", meta.get("published", date.today().isoformat())),
               "author": {"@type": "Organization", "name": "ClutchX", "url": base},
               "publisher": {"@type": "Organization", "name": "ClutchX", "logo": {"@type": "ImageObject", "url": base + "assets/img/logo-512.png"}}}
        ldjson += '<script type="application/ld+json">' + json.dumps(art, ensure_ascii=False) + "</script>"
    if meta.get("schema") == "faq":
        # FAQPage tirée des <details> visibles de la page : question = <summary>, réponse = le reste, sans balises
        questions = []
        for q, rep in re.findall(r"<details[^>]*>\s*<summary>(.*?)</summary>(.*?)</details>", corps, re.S):
            if texte_brut(q) and texte_brut(rep) and "{{" not in q + rep:
                questions.append({"@type": "Question", "name": texte_brut(q),
                                  "acceptedAnswer": {"@type": "Answer", "text": texte_brut(rep)}})
        if questions:
            faq = {"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": lang, "mainEntity": questions}
            ldjson += '<script type="application/ld+json">' + json.dumps(faq, ensure_ascii=False) + "</script>"
    verif = ""
    if cfg.get("google_site_verification"):
        verif += f'<meta name="google-site-verification" content="{html.escape(cfg["google_site_verification"], quote=True)}">\n'
    if cfg.get("bing_site_verification"):
        verif += f'<meta name="msvalidate.01" content="{html.escape(cfg["bing_site_verification"], quote=True)}">\n'
    noindex = '<meta name="robots" content="noindex">' if meta.get("noindex") or not cfg.get("indexable", True) else ""
    html_alt = "" if alt is None else (
        f'<link rel="alternate" hreflang="fr" href="{fr_url}"><link rel="alternate" hreflang="en" href="{en_url}">'
        f'<link rel="alternate" hreflang="x-default" href="{fr_url}">')
    # La taille n'est connue que pour nos deux images de partage ; la couverture d'un article a la sienne.
    og_taille = "" if meta.get("_image") else ('<meta property="og:image:width" content="1200">\n'
                                               '<meta property="og:image:height" content="630">\n')
    og_type = "article" if meta.get("schema") in ("article", "blog") else "website"
    return f"""<!DOCTYPE html>
<html lang="{lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{csp(cfg)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{html.escape(titre_complet)}</title>
<meta name="description" content="{html.escape(desc, quote=True)}">
{noindex}{verif}<link rel="canonical" href="{url}">
{html_alt}{meta.get("_head", "")}
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="ClutchX">
<meta property="og:title" content="{html.escape(titre_complet, quote=True)}">
<meta property="og:description" content="{html.escape(desc, quote=True)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{image}">
{og_taille}<meta property="og:locale" content="{LOCALE[lang]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#050505">
<link rel="icon" href="{r}favicon.svg" type="image/svg+xml">
<link rel="icon" href="{r}assets/img/logo-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="{r}assets/img/logo-180.png">
<link rel="stylesheet" href="{ressource(r, "css/site.css")}">
{feuilles_page(meta, r)}<link rel="stylesheet" href="{ressource(r, "css/commun.css")}">
<noscript><link rel="stylesheet" href="{ressource(r, "css/sans-js.css")}"></noscript>
<script src="{ressource(r, "js/site.js")}" defer></script>
{script_page(meta, r)}{ldjson}
</head>
<body{' class="sans-barre"' if sans_barre else ""}>
<a class="skip" href="#contenu">{t["skip"]}</a>
<header class="top hd">
  <div class="hd-in">
    <a class="brand" href="{ici}index.html" aria-label="{t['home']}"><span class="logotype">Clutch<img class="lx" src="{r}assets/img/logotype-x.svg" alt="X"></span></a>
    <button class="burger" type="button" aria-expanded="false" aria-controls="nav">{icone("menu")}<span>{t["menu"]}</span></button>
    <nav id="nav" class="hd-nav" aria-label="{t['nav_label']}">
      <ul class="hd-liens">{liens_menu}</ul>
      <div class="hd-act"><a class="lang" href="{lien_alt}" hreflang="{autre}" lang="{autre}" aria-label="{t['lang_label']}"><span class="hd-court">{t["lang_code_other"]}</span><span class="hd-long" lang="{autre}">{t["lang_other"]}</span></a><a class="btn sec hd-b" href="{ici}{demo_f}">{demo_lib}</a>{bouton_action}</div>
    </nav>
  </div>
  <div class="gx-prog" aria-hidden="true"><i></i></div>
</header>
{barre}<main id="contenu" tabindex="-1"{"" if accueil else ' class="cm"'}>
{corps}
</main>
<footer class="pd">
  <div class="pd-w">
    <div class="pd-cols">
      <div class="pd-marque"><a class="brand" href="{ici}index.html" aria-label="{t['home']}"><span class="logotype">Clutch<img class="lx" src="{r}assets/img/logotype-x.svg" alt="X"></span></a>
      <p>{t["foot_privacy"]}</p></div>
      {pied}
    </div>
    <div class="pd-mentions"><p>{t["foot_note"]}</p><p>© {date.today().year} ClutchX · <a href="{lien_alt}" hreflang="{autre}" lang="{autre}">{t["lang_other"]}</a></p></div>
  </div>
</footer>
</body>
</html>
"""


def csp(cfg: dict) -> str:
    return ("default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self'; script-src 'self'; "
            f"connect-src 'self'{origine_api(cfg)}; base-uri 'self'; form-action 'none'; object-src 'none'")


# Appels finaux des pages (même dessin que la section .aD de l'accueil : centrés sur un visuel en gris).
APPELS = ("fx-fin", "sx-fin", "cx-fin", "ex-fin", "gd-act", "b3-act", "band")


def fond_appel(corps: str, r: str) -> str:
    """Glisse le visuel gris de l'appel final (celui de l'accueil, cs2) en tête de chaque section d'appel.
    Les fiches jeu (v3-act) ont déjà le visuel de leur jeu."""
    fond = (f'<div class="cm-fond" aria-hidden="true"><img src="{r}media/jeux/fonds/cs2-960.jpg" '
            f'srcset="{r}media/jeux/fonds/cs2-960.jpg 960w, {r}media/jeux/fonds/cs2.jpg 1920w" sizes="100vw" alt="" '
            'loading="lazy" decoding="async"></div>')
    motif = r'(<(?:section|div) class="(?:' + "|".join(APPELS) + r')(?: [^"]*)?"[^>]*>)'
    return re.sub(motif, lambda m: m.group(1) + fond, corps)


def tableaux_en_fiches(corps: str) -> str:
    """<div class="tbl fiches"> : sur téléphone, site.css montre chaque ligne en fiche au lieu de faire défiler le tableau.
    Pose le nom de la colonne sur chaque case (data-col) et les rôles, sinon un lecteur d'écran n'y lirait plus un tableau."""
    def tableau(m):
        tete, lignes = m.group(2), m.group(3)
        noms = [html.escape(html.unescape(re.sub(r"<[^>]+>", "", n)).strip()) for n in re.findall(r"<th\b[^>]*>(.*?)</th>", tete, re.S)]

        def ligne(l):
            cases = re.split(r"<td(?=[\s>])", l.group(1))
            if len(cases) - 1 != len(noms):
                sys.exit(f"Tableau en fiches : {len(cases) - 1} case(s) pour {len(noms)} colonne(s) ({', '.join(noms)})")
            return '<tr role="row">' + cases[0] + "".join(f'<td role="cell" data-col="{n}"' + c for n, c in zip(noms, cases[1:])) + "</tr>"

        tete = re.sub(r"<th(?=[\s>])", '<th role="columnheader"', tete.replace("<tr>", '<tr role="row">'))
        return (m.group(1) + '<table role="table"><thead role="rowgroup">' + tete + '</thead><tbody role="rowgroup">'
                + re.sub(r"<tr>(.*?)</tr>", ligne, lignes, flags=re.S) + "</tbody></table>")
    motif = r'(<div class="tbl fiches">)<table>\s*<thead>(.*?)</thead>\s*<tbody>(.*?)</tbody>\s*</table>'
    return re.sub(motif, tableau, corps, flags=re.S)


def page(lang: str, chemin: str, meta: dict, corps: str, cfg: dict) -> str:
    texte = attente_si_ferme(_page(lang, chemin, meta, corps, cfg), cfg, lang)
    texte = passer_par_obtenir(texte, cfg, lang, chemin)
    texte = marquer_ressources(reecrire_liens(texte, RACINE if lang == "fr" else RACINE + "en/", cfg["base_url"]))
    return texte if vente_ouverte() else fermer_achats(texte, cfg, lang)


# ── Redirections des anciennes adresses .html ────────────────────────────────
REDIRECTION = {
    "fr": ("Page déplacée", "Cette page a changé d’adresse :", "continuer vers la nouvelle page"),
    "en": ("Page moved", "This page has moved:", "continue to the new page"),
}


def redirection(lang: str, cible: str, cfg: dict, ancre: str = "") -> str:
    """Page servie à l'ancienne adresse : GitHub Pages ne sait pas faire de redirection 301.
    redirection.js (chargé avant le meta refresh) garde l'ancre et les paramètres (#j=…, #recuperation=…)."""
    titre, phrase, lien = REDIRECTION[lang]
    vers = adresse(cible)
    attr = f' data-ancre="{ancre}"' if ancre else ""
    return f"""<!DOCTYPE html>
<html lang="{lang}" data-redirection="{vers}"{attr}>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{csp(cfg)}">
<title>{titre} · ClutchX</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="{cfg["base_url"] + cible}">
<script src="{RACINE}assets/js/redirection.js"></script>
<meta http-equiv="refresh" content="0; url={vers}{"#" + ancre if ancre else ""}">
</head>
<body>
<p>{phrase} <a href="{vers}{"#" + ancre if ancre else ""}">{lien}</a>.</p>
</body>
</html>
"""


# ── Pages-listes des rubriques (dossiers sans page source) ───────────────────
def enfants(chemin: str) -> list:
    """Pages indexables placées juste sous ce dossier, dans l'ordre d'arbre.json."""
    liste = [c for c, p in PAGES.items()
             if c.startswith(chemin) and c != chemin and c[len(chemin):].count("/") == 1
             and not p["noindex"] and not c.endswith(".html")]
    return sorted(liste, key=lambda c: (ORDRE.get(c, 10_000), c))


def corps_rubrique(r: dict, chemin: str) -> str:
    """Une carte par page du dossier, puis les cartes « suite ». Dans arbre.json, « cartes » donne au besoin un
    titre ou un texte court pour une page ; sinon : son h1 et sa description."""
    courts, liste = r.get("cartes", {}), []
    for c in enfants(chemin):
        carte = courts.get(c, {})
        liste.append((c, carte.get("titre") or PAGES[c]["h1"], carte.get("texte") or PAGES[c]["description"]))
    liste += [(s["vers"], s["titre"], s["texte"]) for s in r.get("suite", [])]
    for c in [*courts, *(s["vers"].partition("#")[0] for s in r.get("suite", []))]:
        if c not in PAGES:
            sys.exit(f"Rubrique /{chemin} : page inconnue « {c} » dans arbre.json")
    cartes = "".join(
        f'<a class="card hov" href="{adresse(c)}"><span class="go">{icone("arrow")}</span>'
        f'<h2 class="h3">{html.escape(titre)}</h2><p class="muted">{html.escape(texte)}</p></a>'
        for c, titre, texte in liste)
    return (f'<section class="page-hero"><div class="wrap"><h1 class="page-h">{html.escape(r["h1"])}</h1>'
            f'<p class="lead">{html.escape(r["lead"])}</p></div></section>\n'
            f'<section class="sec tight"><div class="wrap"><div class="grid g3">{cartes}</div></div></section>\n')


# ── Blog ─────────────────────────────────────────────────────────────────────
# Articles : src/<langue>/blog/<adresse>.md (Markdown réduit, voir md_blocs) ou .html, avec le même bloc
# de métadonnées que les pages, plus :
#   date: 2026-12-18            date de publication (updated: date de mise à jour, facultative)
#   categorie: dossier          clé de BLOG[langue]["categories"]
#   couverture: /assets/img/app-accueil.jpg   (facultative ; couverture_alt: texte alternatif)
#   chapo: phrase d'introduction sous le titre
#   lies: autre-article, /guides/input-lag/   articles ou pages liés (sinon : derniers de la catégorie)
#   cta: essayer | obtenir | guides            bloc d'appel à l'action (sinon : celui de la catégorie)
#   brouillon: 1                hors liste, hors flux RSS, hors plan du site, noindex, bandeau visible
#   une: 1                      article à la une, choisi à la main (le plus récent qui l'a, sinon aucun)
#   alt: adresse de l'article jumeau dans l'autre langue (sans alt : article sans traduction)
BLOG = {
    "fr": {"chemin": "blog/", "titre": "Blog", "h1": "Blog",
           "description": "Les dossiers longs et les nouveautés de ClutchX : ce qui change dans l’app, comment on la construit, et ce qu’on apprend en chemin.",
           "lead": "Des dossiers pour aller au fond des choses et les nouveautés de l’app. Pour une réponse rapide à un problème précis, va plutôt dans les guides.",
           "vide": "Les premiers articles arrivent bientôt. En attendant, les guides répondent aux problèmes les plus courants.",
           "categories": {"dossier": "Dossiers", "nouveautes": "Nouveautés de l’app"},
           "tous": "Tous", "filtrer": "Filtrer les articles", "unite": "article",
           "lecture": "{n} min de lecture", "maj": "mis à jour le {d}", "sommaire": "Sommaire",
           "lies": "À lire aussi", "brouillon": "Brouillon : cet article n’est pas publié. Il n’apparaît ni dans la liste du blog, ni dans le flux, ni dans le plan du site.",
           "rss": "Flux RSS du blog ClutchX", "note": "À noter", "astuce": "Astuce", "attention": "Attention",
           "lire": "Lire l’article", "une": "À la une", "h1_v3": "Ce qu’on mesure.<br>Ce qu’on change.",
           "chapo_k": "Blog", "lies_k": "À lire aussi", "voir_guides": "Voir les guides"},
    "en": {"chemin": "en/blog/", "titre": "Blog", "h1": "Blog",
           "description": "In-depth articles and ClutchX news: what changes in the app, how we build it, and what we learn along the way.",
           "lead": "In-depth articles and app news. For a quick answer to a specific problem, see the guides.",
           "vide": "The first articles are coming soon. Meanwhile, the guides cover the most common problems.",
           "categories": {"dossier": "In depth", "nouveautes": "App news"},
           "tous": "All", "filtrer": "Filter articles", "unite": "article",
           "lecture": "{n} min read", "maj": "updated {d}", "sommaire": "Contents",
           "lies": "Read next", "brouillon": "Draft: this article is not published. It is not in the blog list, the feed or the sitemap.",
           "rss": "ClutchX blog RSS feed", "note": "Note", "astuce": "Tip", "attention": "Warning",
           "lire": "Read the article", "une": "Featured", "h1_v3": "What we measure.<br>What we change.",
           "chapo_k": "Blog", "lies_k": "Read next", "voir_guides": "See the guides"},
}
# Appels à l'action en fin d'article : (titre, texte, [(libellé, lien, classe)])
CTA = {
    "fr": {"essayer": ("Voir ClutchX sans rien installer", "Visite l’app dans ton navigateur : clique dans le menu, regarde chaque page, rien ne change sur ton PC.",
                       [("Visiter l’app", "essayer.html", "pri"), ("Voir les fonctionnalités", "fonctionnalites.html", "sec")]),
           "obtenir": ("Tout ton PC réglé, chaque réglage annulable", "Un paiement unique, sans abonnement. Chaque réglage est sauvegardé avant d’être appliqué et s’annule en un clic.",
                       [("Obtenir ClutchX", "prix.html", "pri"), ("Sécurité et confiance", "securite.html", "sec")]),
           "guides": ("Un problème précis ?", "Les guides répondent aux questions les plus courantes : FPS qui chutent, saccades, ping, input lag.",
                      [("Voir les guides", "guides.html", "pri"), ("Visiter l’app", "essayer.html", "sec")])},
    "en": {"essayer": ("See ClutchX without installing anything", "Tour the app in your browser: click the menu, look at every page, nothing changes on your PC.",
                       [("Tour the app", "try.html", "pri"), ("See the features", "features.html", "sec")]),
           "obtenir": ("Your whole PC tuned, every setting undoable", "One payment, no subscription. Every setting is saved before it is applied and undone in one click.",
                       [("Get ClutchX", "pricing.html", "pri"), ("Security and trust", "security.html", "sec")]),
           "guides": ("A specific problem?", "The guides answer the most common questions: FPS drops, stutters, ping, input lag.",
                      [("See the guides", "guides.html", "pri"), ("Tour the app", "try.html", "sec")])},
}
CTA_CATEGORIE = {"dossier": "essayer", "nouveautes": "obtenir"}
ARTICLES: list = []     # dicts : lang, slug, chemin, meta, corps (HTML), titres, mots, brouillon
AVEC_BROUILLONS = "--brouillons" in sys.argv


def ancre(texte: str, prises: set) -> str:
    import unicodedata
    s = unicodedata.normalize("NFKD", texte_brut(texte).lower())
    s = re.sub(r"[^a-z0-9]+", "-", "".join(c for c in s if not unicodedata.combining(c))).strip("-")[:60] or "partie"
    base, n = s, 2
    while s in prises:
        s, n = f"{base}-{n}", n + 1
    prises.add(s)
    return s


def md_inline(t: str) -> str:
    codes: list = []
    def garder(m: re.Match) -> str:
        codes.append(m.group(1))
        return f"\x00{len(codes) - 1}\x00"
    t = re.sub(r"`([^`]+)`", garder, t)
    t = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)",
               lambda m: f'<img src="{m.group(2)}" alt="{html.escape(m.group(1), quote=True)}" loading="lazy">', t)
    t = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)",
               lambda m: f'<a href="{m.group(2)}"{" rel=noopener" if m.group(2).startswith("http") else ""}>{m.group(1)}</a>', t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", t)
    return re.sub(r"\x00(\d+)\x00", lambda m: "<code>" + html.escape(codes[int(m.group(1))]) + "</code>", t)


DEBUT_BLOC = re.compile(r"^(#{2,4}\s|:::|>|[-*]\s|\d+\.\s|---\s*$|<)")


def md_blocs(texte: str, ctx: dict) -> str:
    """Markdown réduit, sans dépendance : ## / ### titres (ancre auto ou {#ancre}), paragraphes,
    listes - et 1., citations >, ---, HTML brut (ligne qui commence par <), **gras**, *italique*,
    `code`, [lien](adresse), ![image](adresse), et les blocs :::
      ::: note|astuce|attention Titre facultatif   … :::   encadré
      ::: ecran app-tweaks                         légende :::   écran de l'app (assets/img/<nom>.jpg et -720.jpg)"""
    lignes, out, i = texte.split("\n"), [], 0
    while i < len(lignes):
        s = lignes[i].strip()
        if not s:
            i += 1
            continue
        if s.startswith(":::"):
            tete, prof, j, dedans = s[3:].strip(), 1, i + 1, []
            while j < len(lignes):
                sj = lignes[j].strip()
                if sj == ":::":
                    prof -= 1
                    if prof == 0:
                        break
                elif sj.startswith(":::"):
                    prof += 1
                dedans.append(lignes[j])
                j += 1
            if prof:
                sys.exit(f"Bloc ::: non fermé : {tete} ({ctx['source']})")
            out.append(md_conteneur(tete, "\n".join(dedans), ctx))
            i = j + 1
            continue
        m = re.match(r"(#{2,4})\s+(.*?)(?:\s+\{#([a-z0-9-]+)\})?$", s)
        if m:
            n, contenu = len(m.group(1)), md_inline(m.group(2))
            ident = m.group(3) or ancre(contenu, ctx["ancres"])
            ctx["ancres"].add(ident)
            ctx["titres"].append((n, ident, texte_brut(contenu)))
            out.append(f'<h{n} id="{ident}">{contenu}</h{n}>')
            i += 1
            continue
        if re.fullmatch(r"---+", s):
            out.append("<hr>")
            i += 1
            continue
        if re.match(r"([-*]|\d+\.)\s", s):
            ordonnee = bool(re.match(r"\d+\.\s", s))
            motif = r"\d+\.\s+" if ordonnee else r"[-*]\s+"
            items = []
            while i < len(lignes) and lignes[i].strip():
                l = lignes[i]
                if re.match(motif, l.strip()) and not l.startswith(("  ", "\t")):
                    items.append(re.sub("^" + motif, "", l.strip()))
                elif l.startswith(("  ", "\t")) and items:
                    items[-1] += " " + l.strip()
                else:
                    break
                i += 1
            balise = "ol" if ordonnee else "ul"
            out.append(f"<{balise}>" + "".join(f"<li>{md_inline(x)}</li>" for x in items) + f"</{balise}>")
            continue
        if s.startswith(">"):
            dedans = []
            while i < len(lignes) and lignes[i].strip().startswith(">"):
                dedans.append(re.sub(r"^\s*>\s?", "", lignes[i]))
                i += 1
            out.append("<blockquote>" + md_blocs("\n".join(dedans), ctx) + "</blockquote>")
            continue
        if s.startswith("<"):
            dedans = []
            while i < len(lignes) and lignes[i].strip():
                dedans.append(lignes[i])
                i += 1
            out.append("\n".join(dedans))
            continue
        para = []
        while i < len(lignes) and lignes[i].strip() and (not para or not DEBUT_BLOC.match(lignes[i].strip())):
            para.append(lignes[i].strip())
            i += 1
        out.append("<p>" + md_inline(" ".join(para)) + "</p>")
    return "\n".join(out)


def md_conteneur(tete: str, dedans: str, ctx: dict) -> str:
    sorte, _, reste = tete.partition(" ")
    b = BLOG[ctx["lang"]]
    if sorte in ("note", "astuce", "attention"):
        titre = md_inline(reste.strip()) or b[sorte]
        classe = "callout warn" if sorte == "attention" else "callout"
        return f'<div class="{classe}"><strong>{titre}</strong>{md_blocs(dedans, ctx)}</div>'
    if sorte == "ecran":
        nom = reste.strip()
        if not re.fullmatch(r"[a-z0-9-]+", nom) or not (ICI / "static" / "assets" / "img" / f"{nom}.jpg").exists():
            sys.exit(f"Écran de l'app introuvable : assets/img/{nom}.jpg ({ctx['source']})")
        legende = md_inline(" ".join(x.strip() for x in dedans.split("\n") if x.strip()))
        petit = f"{nom}-720.jpg" if (ICI / "static" / "assets" / "img" / f"{nom}-720.jpg").exists() else f"{nom}.jpg"
        return (f'<figure class="art-ecran"><img src="/assets/img/{petit}" srcset="/assets/img/{petit} 720w, /assets/img/{nom}.jpg 1440w" '
                f'sizes="(max-width: 900px) 100vw, 760px" alt="{html.escape(texte_brut(legende), quote=True)}" loading="lazy">'
                f'<figcaption>{legende}</figcaption></figure>')
    sys.exit(f"Bloc ::: inconnu : {sorte} ({ctx['source']})")


def lire_articles(lang: str) -> None:
    dossier = ICI / "src" / lang / "blog"
    if not dossier.is_dir():
        return
    b = BLOG[lang]
    for f in sorted(dossier.iterdir()):
        if f.suffix not in (".md", ".html") or f.name.startswith("_"):
            continue
        meta, texte = lire_page(f)
        for cle in ("title", "description", "date", "categorie"):
            if not meta.get(cle):
                sys.exit(f"Métadonnée « {cle} » manquante : {f}")
        if meta["categorie"] not in b["categories"]:
            sys.exit(f"Catégorie inconnue « {meta['categorie']} » : {f} (voir BLOG dans build.py)")
        if not re.fullmatch(r"[a-z0-9-]+", f.stem):
            sys.exit(f"Nom d'article invalide (minuscules, chiffres, tirets) : {f}")
        ctx = {"lang": lang, "source": str(f), "titres": [], "ancres": set()}
        if f.suffix == ".md":
            corps = md_blocs(texte, ctx)
        else:
            corps = texte
            for n, ident, contenu in re.findall(r'<h([23])[^>]*\bid="([^"]+)"[^>]*>(.*?)</h\1>', texte, re.S):
                ctx["titres"].append((int(n), ident, texte_brut(contenu)))
        mots = len(texte_brut(corps).split())
        ARTICLES.append({"lang": lang, "slug": f.stem, "chemin": b["chemin"] + f.stem + "/", "meta": meta,
                         "corps": corps, "titres": ctx["titres"], "minutes": max(1, math.ceil(mots / 230)),
                         "brouillon": bool(meta.get("brouillon"))})


def publies(lang: str, avec_brouillons: bool = False) -> list:
    liste = [a for a in ARTICLES if a["lang"] == lang and (avec_brouillons or not a["brouillon"])]
    return sorted(liste, key=lambda a: (a["meta"]["date"], a["slug"]), reverse=True)


def pied_avec_blog(lang: str) -> list:
    """Le Blog, qui n'est plus au menu, est relié par la colonne Aide du pied de page dès qu'un article
    est publié (ou avec --brouillons, pour l'aperçu). Sans article, le lien est retiré : la page /blog/
    reste en ligne, en noindex, mais aucune page n'envoie plus vers une liste vide."""
    colonnes = [list(c) for c in PIED[lang]]
    if publies(lang, avec_brouillons=AVEC_BROUILLONS):
        colonnes[3][1] = list(colonnes[3][1]) + [("blog/", "Blog")]
    return colonnes


def couverture(a: dict, classe: str, grande: bool = False) -> str:
    """Couverture tirée de l'app (métadonnée « couverture »), avec sa version -720 si elle existe."""
    m, b = a["meta"], BLOG[a["lang"]]
    cat = html.escape(b["categories"][m["categorie"]])
    if m.get("couverture"):
        src = m["couverture"]
        petit = re.sub(r"\.jpg$", "-720.jpg", src)
        srcset = ""
        if petit != src and (ICI / "static" / petit.lstrip("/")).exists():
            srcset = f' srcset="{html.escape(petit, quote=True)} 720w, {html.escape(src, quote=True)} 1440w" sizes="{"(max-width: 900px) 100vw, 1240px" if grande else "(max-width: 900px) 100vw, 420px"}"'
            src = src if grande else petit
        return (f'<div class="{classe}"><img src="{html.escape(src, quote=True)}"{srcset} '
                f'alt="{html.escape(m.get("couverture_alt", ""), quote=True)}" loading="lazy" decoding="async"></div>')
    return f'<div class="{classe} vide" aria-hidden="true"><span>{cat}</span></div>'


def carte_article(a: dict, une: bool = False) -> str:
    m, b = a["meta"], BLOG[a["lang"]]
    cat = html.escape(b["categories"][m["categorie"]])
    mt = f'<span>{date_longue(m["date"], a["lang"])}</span><span>{b["lecture"].format(n=a["minutes"])}</span>'
    titre = html.escape(m.get("h1", m["title"]))
    if une:
        return (f'<a class="b3-une" href="{adresse(a["chemin"])}" data-cat="{m["categorie"]}">{couverture(a, "b3-cv", True)}'
                f'<div class="b3-tx"><span class="b3-chips"><span class="b3-chip r">{b["une"]}</span><span class="b3-chip">{cat}</span></span>'
                f'<h2>{titre}</h2><span class="b3-d">{html.escape(m["description"])}</span><span class="b3-mt">{mt}</span>'
                f'<span class="b3-lire">{b["lire"]} <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div></a>')
    return (f'<a class="b3-carte" href="{adresse(a["chemin"])}" data-cat="{m["categorie"]}"><div class="b3-cvw">{couverture(a, "b3-cv")}'
            f'<span class="b3-chip">{cat}</span></div><div class="b3-tx"><h2>{titre}</h2>'
            f'<span class="b3-d">{html.escape(m["description"])}</span><span class="b3-mt">{mt}</span></div></a>')


def articles_lies(a: dict) -> list:
    """Cartes « À lire aussi » : (titre, description, chemin) ; liens explicites, sinon derniers de la catégorie."""
    sortie = []
    for x in filter(None, (y.strip() for y in a["meta"].get("lies", "").split(","))):
        if x.startswith("/"):
            c = normaliser_chemin(x)
            c = FUSIONS.get(c, c).partition("#")[0]     # page fondue dans une autre : on lie celle-ci
            if any(c == y[2] for y in sortie):
                continue
            if c not in PAGES:
                sys.exit(f"Page liée introuvable « {x} » : article {a['slug']}")
            sortie.append((PAGES[c]["h1"], PAGES[c]["description"], c))
        else:
            cible = next((y for y in ARTICLES if y["lang"] == a["lang"] and y["slug"] == x), None)
            if not cible:
                sys.exit(f"Article lié introuvable « {x} » : article {a['slug']}")
            if not cible["brouillon"] or a["brouillon"]:
                sortie.append((cible["meta"].get("h1", cible["meta"]["title"]), cible["meta"]["description"], cible["chemin"]))
    if not sortie:
        for y in publies(a["lang"]):
            if y is not a and y["meta"]["categorie"] == a["meta"]["categorie"]:
                sortie.append((y["meta"].get("h1", y["meta"]["title"]), y["meta"]["description"], y["chemin"]))
    return sortie[:3]


def rubrique(chemin: str, lang: str) -> str:
    """Nom du dossier d'une page liée (« /aide/reparation/ » → « Aide »), pour l'étiquette de sa carte."""
    dossier = "/".join(chemin.split("/")[:1 if lang == "fr" else 2]) + "/"
    return ARBRE.get("libelles", {}).get(lang, {}).get(dossier, BLOG[lang]["lies_k"])


def corps_article(a: dict) -> str:
    m, b, lang = a["meta"], BLOG[a["lang"]], a["lang"]
    quand = date_longue(m["date"], lang)
    if m.get("updated") and m["updated"] != m["date"]:
        quand += " · " + b["maj"].format(d=date_longue(m["updated"], lang))
    bandeau = f'<p class="b3-brouillon" role="note"><span class="wrap">{b["brouillon"]}</span></p>' if a["brouillon"] else ""
    sommaire = ""
    if a["titres"]:
        items = "".join(f'<li class="n{n}"><a href="#{i}">{html.escape(t)}</a></li>' for n, i, t in a["titres"] if n <= 3)
        sommaire = f'<nav aria-label="{b["sommaire"]}"><p>{b["sommaire"]}</p><ol>{items}</ol></nav>'
    lien_action, libelle_action = ACTION[lang][0], ACTION[lang][2]
    titre_cta, texte_cta, boutons = CTA[lang][m.get("cta") or CTA_CATEGORIE.get(m["categorie"], "essayer")]
    btns = "".join(f'<a class="btn {c} lg" href="{l}">{html.escape(t)}</a>' for t, l, c in boutons)
    lies = articles_lies(a)
    bloc_lies = ""
    if lies:
        cartes = "".join(f'<a class="b3-lie" href="{adresse(c)}"><span class="b3-chip">{html.escape(rubrique(c, a["lang"]))}</span><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></a>'
                         for t, d, c in lies)
        bloc_lies = (f'<section class="b3-lies" aria-labelledby="lies-t"><div class="wrap">'
                     f'<h2 id="lies-t">{b["lies"]}</h2><div class="b3-lies-g">{cartes}</div></div></section>')
    return f"""<div class="b3 ba3">
{bandeau}<header class="ba3-h">
  <div class="ba3-lueur" aria-hidden="true"></div>
  <div class="wrap">
    <span class="b3-chip r">{html.escape(b["categories"][m["categorie"]])}</span>
    <h1>{html.escape(m.get("h1", m["title"]))}</h1>
    {f'<p class="ba3-chapo">{html.escape(m["chapo"])}</p>' if m.get("chapo") else ""}
    <p class="b3-mt"><time datetime="{m["date"]}">{quand}</time><span>{b["lecture"].format(n=a["minutes"])}</span></p>
    {couverture(a, "ba3-cv", True)}
  </div>
</header>
<div class="ba3-lec" aria-hidden="true"><i data-lecture></i></div>
<div class="wrap ba3-g">
<article class="ba3-corps">
{a["corps"]}
</article>
<aside class="ba3-toc">{sommaire}<a class="btn pri" href="{lien_action}">{html.escape(libelle_action)}</a></aside>
</div>
{bloc_lies}
<section class="b3-act" aria-labelledby="cta-t"><div class="wrap"><div><h2 id="cta-t">{html.escape(titre_cta)}</h2><p>{html.escape(texte_cta)}</p></div><div class="btns">{btns}</div></div></section>
</div>
"""


def corps_blog(lang: str) -> str:
    b = BLOG[lang]
    liste = publies(lang, AVEC_BROUILLONS)
    tete = (f'<section class="b3-h"><div class="b3-lueur" aria-hidden="true"></div><div class="wrap">'
            f'<span class="v3-k">{b["chapo_k"]}</span><h1>{b["h1_v3"]}</h1><p class="b3-lead">{b["lead"]}</p>')
    if not liste:
        return (f'<div class="b3">{tete}<p class="b3-vide">{b["vide"]} <a href="guides.html">{b["voir_guides"]}</a>.</p>'
                f'</div></section></div>\n')
    une = next((a for a in liste if a["meta"].get("une")), None)
    cats = [c for c in b["categories"] if any(a["meta"]["categorie"] == c for a in liste)]
    filtres = (f'<a href="#tous" id="tous" data-filtre="tous" aria-current=true>{b["tous"]}</a>'
               + "".join(f'<a href="#{c}" id="{c}" data-filtre="{c}">{html.escape(b["categories"][c])}</a>' for c in cats))
    n = len(liste)
    cartes = (carte_article(une, True) if une else "") + "".join(carte_article(a) for a in liste if a is not une)
    return (f'<div class="b3">{tete}'
            f'<div class="b3-barre"><nav class="flt b3-flt" aria-label="{b["filtrer"]}">{filtres}</nav>'
            f'<p class="flt-n b3-n" aria-live="polite" data-unite="{b["unite"]}">{n} {b["unite"]}{"s" if n > 1 else ""}</p></div>'
            f'</div></section>\n<section class="b3-corps"><div class="wrap"><div class="flt-g b3-g">{cartes}</div></div></section></div>\n')


def flux_rss(lang: str, cfg: dict) -> str:
    b, base = BLOG[lang], cfg["base_url"]
    def rfc822(iso: str) -> str:
        from email.utils import format_datetime
        from datetime import datetime, timezone
        return format_datetime(datetime.fromisoformat(iso).replace(hour=8, tzinfo=timezone.utc))
    items = "".join(
        f"<item><title>{html.escape(a['meta'].get('h1', a['meta']['title']))}</title><link>{base + a['chemin']}</link>"
        f"<guid isPermaLink=\"true\">{base + a['chemin']}</guid><pubDate>{rfc822(a['meta']['date'])}</pubDate>"
        f"<category>{html.escape(b['categories'][a['meta']['categorie']])}</category>"
        f"<description>{html.escape(a['meta']['description'])}</description></item>"
        for a in publies(lang)[:30])
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
            f"<title>ClutchX · {b['titre']}</title><link>{base + b['chemin']}</link>"
            f"<description>{html.escape(b['description'])}</description><language>{lang}</language>"
            f'<atom:link href="{base + b["chemin"]}rss.xml" rel="self" type="application/rss+xml"/>'
            f"{items}</channel></rss>\n")


# ── Construction ─────────────────────────────────────────────────────────────
def preparer(meta: dict, lang: str, plat: dict, etiquettes: dict) -> dict:
    meta = {k: remplacer(v, lang, RACINE, plat, etiquettes) if k in ("title", "description", "chapo") else v
            for k, v in meta.items()}
    for k in ("title", "description", "chapo"):
        if k in meta:
            meta[k] = html.unescape(meta[k])
    return meta


# Anciennes démos de static/ : plus aucune page n'y mène et elles décrivent une app qui n'existe plus. Les
# sources restent dans le dépôt privé (DemoWebTests lit donnees.json), rien ne part en ligne. À garder :
# essayer/page.css et essayer/visite/. Même liste dans publier.sh, pour le dépôt public.
HORS_LIGNE = ("demo-v2", "essayer/v2", "essayer/app.html", "essayer/demo.js", "essayer/demo.css",
              "essayer/donnees.json", "essayer/captures")


def ignorer_hors_ligne(dossier: str, noms: list) -> set:
    """Filtre de copytree sur le chemin depuis static/ (un simple nom comme « v2 » viserait d'autres dossiers)."""
    rel = Path(dossier).relative_to(ICI / "static")
    return {n for n in noms if (rel / n).as_posix() in HORS_LIGNE}


def construire() -> None:
    global VERSIONS, ARBRE, RACINE
    cfg = lire_config()
    VERSIONS = lire_versions()
    ARBRE = lire_arbre()
    RACINE = urlparse(cfg["base_url"]).path or "/"
    PLACES.clear(); ANCIENNES.clear(); FUSIONS.clear(); PAGES.clear(); ORDRE.clear(); ARTICLES.clear(); MARQUES.clear()
    verifier_lien_achat(cfg)
    verifier_production(cfg)
    etiquettes = cfg.get("_etiquettes", {})
    plat = aplatir(cfg)
    plat["vente_ouverte"] = vente_ouverte()
    base = cfg["base_url"]
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ICI / "static", DIST, ignore=ignorer_hors_ligne)
    if (ICI / "CNAME").exists():
        shutil.copy(ICI / "CNAME", DIST / "CNAME")
    (DIST / ".nojekyll").write_text("")
    if (ICI / "media").is_dir():   # vidéos du showroom (produites à part), logos et visuels de jeux (media/jeux)
        # Sans « visuels_officiels », les logos et visuels de jeux ne partent pas en ligne.
        # Les vidéos du showroom montrent l'app d'avant le pack Jeu (21/12/2026) : gardées dans le dépôt, plus mises
        # en ligne. Retirer « showroom-* » d'ici quand les nouvelles seront déposées dans media/.
        exclus = ["*.md", "showroom-*"] + ([] if cfg.get("visuels_officiels") else ["jeux"])
        shutil.copytree(ICI / "media", DIST / "media", dirs_exist_ok=True, ignore=shutil.ignore_patterns(*exclus))

    # 1. Places de toutes les pages (les liens d'une page peuvent viser n'importe quelle autre)
    sources = []
    for lang in ("fr", "en"):
        for rang, c in enumerate(ARBRE[lang].values()):
            ORDRE.setdefault(c, rang)
        for chemin_src in sorted((ICI / "src" / lang).glob("*.html")):
            meta, corps = lire_page(chemin_src)
            c = place(lang, chemin_src.name, meta)
            if c in PAGES:
                sys.exit(f"Deux pages à la même adresse /{c} : src/{lang}/{chemin_src.name}")
            PLACES[(lang, chemin_src.name)] = c
            ancienne = ("" if lang == "fr" else "en/") + chemin_src.name
            ANCIENNES[ancienne] = c
            if chemin_src.name == "index.html":
                ANCIENNES["" if lang == "fr" else "en/"] = c
            PAGES[c] = {"lang": lang, "h1": meta["title"], "description": meta["description"],
                        "noindex": bool(meta.get("noindex")), "alt": None}
            sources.append((lang, chemin_src, c))
        lire_articles(lang)
    for ancienne, vers in ARBRE.get("fusions", {}).items():
        if ancienne in ANCIENNES:
            sys.exit(f"Fusion de /{ancienne} : sa page source existe encore, retire-la")
        FUSIONS[ancienne] = vers
    for c, r in ARBRE.get("rubriques", {}).items():
        if c in PAGES:
            sys.exit(f"Rubrique /{c} : une page source occupe déjà cette adresse")
        PAGES[c] = {"lang": r["lang"], "h1": r["h1"], "description": r["description"],
                    "noindex": r.get("indexer") is False, "alt": r.get("alt")}
    for lang in ("fr", "en"):
        if publies(lang, True):
            b = BLOG[lang]
            PAGES[b["chemin"]] = {"lang": lang, "h1": b["h1"], "description": b["description"],
                                  "noindex": not publies(lang), "alt": None}
    for a in ARTICLES:
        PAGES[a["chemin"]] = {"lang": a["lang"], "h1": a["meta"].get("h1", a["meta"]["title"]),
                              "description": a["meta"]["description"], "noindex": a["brouillon"], "alt": None}

    def jumelle(lang: str, meta: dict):
        if meta.get("noalt"):
            return None
        autre = "en" if lang == "fr" else "fr"
        return PLACES.get((autre, meta.get("alt", "")))

    # Date : celle de la ligne « updated », tenue à la main quand le contenu change vraiment. Sans elle, pas de
    # lastmod : la date du jour annoncerait à chaque construction des pages modifiées qui ne le sont pas.
    sitemap = []   # (chemin, jumelle, date ou None)
    # 2. Pages sources
    for lang, chemin_src, c in sources:
        meta, corps = lire_page(chemin_src)
        corps = remplacer(corps, lang, RACINE, plat, etiquettes)
        if lang == "fr":
            corps = insecables(corps)
        meta = preparer(meta, lang, plat, etiquettes)
        meta["_alt"] = jumelle(lang, meta)
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", corps, re.S)
        PAGES[c]["h1"] = texte_brut(h1.group(1)) if h1 else meta["title"]
        PAGES[c]["description"] = meta["description"]
        sources_meta = meta
        sortie = DIST / (c if c.endswith(".html") else c + "index.html")
        if sortie.exists():   # copié de static/ (l'administration, la démo…) : une page ne le remplace jamais
            sys.exit(f"Adresse /{c} déjà prise par un fichier de static/ : src/{lang}/{chemin_src.name}")
        sortie.parent.mkdir(parents=True, exist_ok=True)
        sortie.write_text(page(lang, c, sources_meta, corps, cfg), encoding="utf-8")
        if not meta.get("noindex"):
            sitemap.append((c, meta["_alt"], meta.get("updated")))

    # 3. Articles du blog, liste et flux
    for a in ARTICLES:
        lang = a["lang"]
        meta = preparer(dict(a["meta"]), lang, plat, etiquettes)
        a["meta"] = meta
        meta.update({"schema": "blog", "crumb": "blog", "css": "pages-blog", "js": "pages-blog",
                     "published": meta["date"], "updated": meta.get("updated", meta["date"])})
        if a["brouillon"]:
            meta["noindex"] = "1"
        autre = "en" if lang == "fr" else "fr"
        meta["_alt"] = BLOG[autre]["chemin"] + meta["alt"] + "/" if meta.get("alt") and any(
            x["lang"] == autre and x["slug"] == meta["alt"] for x in ARTICLES) else None
        if meta.get("couverture"):
            meta["_image"] = base + meta["couverture"].lstrip("/")
        corps = remplacer(corps_article(a), lang, RACINE, plat, etiquettes)
        corps = insecables(corps) if lang == "fr" else corps
        sortie = DIST / a["chemin"] / "index.html"
        sortie.parent.mkdir(parents=True, exist_ok=True)
        sortie.write_text(page(lang, a["chemin"], meta, corps, cfg), encoding="utf-8")
        if not a["brouillon"]:
            sitemap.append((a["chemin"], meta["_alt"], meta["updated"]))
    for lang in ("fr", "en"):
        if not publies(lang, True):
            continue
        b = BLOG[lang]
        autre = "en" if lang == "fr" else "fr"
        rss = f'<link rel="alternate" type="application/rss+xml" title="{b["rss"]}" href="{RACINE}{b["chemin"]}rss.xml">\n'
        meta = {"title": b["titre"], "description": b["description"], "js": "guides", "css": "pages-blog",
                "_alt": BLOG[autre]["chemin"] if publies(autre, True) else None, "_head": rss if publies(lang) else ""}
        if not publies(lang):
            meta["noindex"] = "1"
        corps = corps_blog(lang)
        corps = insecables(corps) if lang == "fr" else corps
        (DIST / b["chemin"]).mkdir(parents=True, exist_ok=True)
        (DIST / b["chemin"] / "index.html").write_text(page(lang, b["chemin"], meta, corps, cfg), encoding="utf-8")
        if publies(lang):
            (DIST / b["chemin"] / "rss.xml").write_text(flux_rss(lang, cfg), encoding="utf-8")
            sitemap.append((b["chemin"], meta["_alt"], max(a["meta"].get("updated", a["meta"]["date"]) for a in publies(lang))))

    # 4. Pages-listes des rubriques
    for c, r in ARBRE.get("rubriques", {}).items():
        lang = r["lang"]
        meta = {"title": r["title"], "description": r["description"], "nav": r.get("nav", ""), "crumb": "1",
                "crumb_titre": ARBRE.get("libelles", {}).get(lang, {}).get(c, r["h1"]),
                "_alt": r.get("alt") if r.get("alt") in PAGES else None}
        if r.get("indexer") is False:   # page-liste qu'aucun lien du site n'atteint : hors plan du site
            meta["noindex"] = "1"
        corps = corps_rubrique(r, c)
        corps = insecables(corps) if lang == "fr" else corps
        (DIST / c).mkdir(parents=True, exist_ok=True)
        (DIST / c / "index.html").write_text(page(lang, c, meta, corps, cfg), encoding="utf-8")
        if not meta.get("noindex"):
            sitemap.append((c, meta["_alt"] if not PAGES.get(meta["_alt"] or "", {}).get("noindex") else None, None))

    # 5. Redirections depuis les anciennes adresses .html, puis depuis les pages fondues dans une autre
    for ancienne, c in ANCIENNES.items():
        if not ancienne.endswith(".html") or ancienne == c or ancienne in ("index.html", "en/index.html"):
            continue
        lang = "en" if ancienne.startswith("en/") else "fr"
        cible = DIST / ancienne
        if cible.exists():
            sys.exit(f"Redirection impossible, /{ancienne} existe déjà dans dist/")
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_text(redirection(lang, c, cfg), encoding="utf-8")
    for ancienne, vers in FUSIONS.items():
        c, _, ancre = vers.partition("#")
        if c not in PAGES:
            sys.exit(f"Fusion vers une page inconnue : /{ancienne} -> /{vers}")
        cible = DIST / ancienne / "index.html" if ancienne.endswith("/") else DIST / ancienne
        if cible.exists():
            sys.exit(f"Fusion impossible, /{ancienne} est encore servie par une page")
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_text(redirection("en" if ancienne.startswith("en/") else "fr", c, cfg, ancre), encoding="utf-8")

    # 6. Plan du site et robots.txt
    lignes = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for c, alt, maj in sorted(sitemap, key=lambda x: (x[0].startswith("en/"), x[0])):
        liens = ""
        if alt is not None:
            fr, en = (base + c, base + alt) if not c.startswith("en/") else (base + alt, base + c)
            liens = (f'<xhtml:link rel="alternate" hreflang="fr" href="{fr}"/>'
                     f'<xhtml:link rel="alternate" hreflang="en" href="{en}"/>')
        lignes.append(f"  <url><loc>{base + c}</loc>{f'<lastmod>{maj}</lastmod>' if maj else ''}{liens}</url>")
    lignes.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(lignes) + "\n", encoding="utf-8")
    if cfg.get("indexable", True):
        robots = f"User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: {base}sitemap.xml\n"   # /admin : espace privé du staff
    else:   # site en ligne mais pas encore référencé (paiement Polar en bac à sable)
        robots = "User-agent: *\nDisallow: /\n"
    (DIST / "robots.txt").write_text(robots, encoding="utf-8")
    etat = "indexable" if cfg.get("indexable", True) else "NON indexé (indexable = false)"
    nb_red = sum(1 for a, c in ANCIENNES.items() if a.endswith(".html") and a not in ("index.html", "en/index.html") and a != c)
    print(f"Site écrit dans {DIST} ({len(sitemap)} pages au plan du site, {nb_red} redirections, {etat}) pour {base}")


if __name__ == "__main__":
    construire()
