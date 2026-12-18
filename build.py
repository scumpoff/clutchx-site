#!/usr/bin/env python3
"""Générateur du site ClutchX (aucune dépendance, Python 3.9+).

    python3 build.py            -> écrit le site complet dans dist/

Sources :
  config.json      adresses, e-mail de contact, identité de l'éditeur (champs à remplir)
  src/fr/*.html    pages françaises (servies à la racine)
  src/en/*.html    pages anglaises (servies sous /en/)
  static/          fichiers copiés tels quels (CSS, JS, images, vidéos, favicon)
  CNAME            s'il existe (domaine perso), copié et utilisé pour les adresses absolues

Chaque page commence par un bloc de métadonnées :
  <!--
  title: Titre de l'onglet
  description: Description pour les moteurs de recherche
  nav: identifiant du lien de menu actif (features, pricing, faq, support, download)
  alt: nom du fichier de la même page dans l'autre langue
  -->
Dans le contenu, {{cle}} est remplacé par la valeur de config.json (ou par une marque
« À compléter » bien visible si la valeur est vide), {{r}} par le chemin vers la racine,
{{icon:nom}} par une icône, {{fr:fichier}} / {{en:fichier}} par le lien vers une page,
{{journal}} par la liste des versions et {{version_actuelle}} par le dernier numéro publié
(les deux lus dans versions.json, tenu par la publication : scripts/publication/canal_site.py).
"""
from __future__ import annotations

import html
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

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


# ── Pages : correspondance FR ↔ EN et menus ──────────────────────────────────
# Menu : (clé, fichier, libellé) pour un lien, (clé, libellé, [(clés actives, fichier, libellé), …]) pour un sous-menu.
# Un fichier qui commence par « fr: » vise la page française depuis les pages anglaises (guides pas encore traduits).
NAV = {
    "fr": [("app", "L’app", [("features", "fonctionnalites.html", "Fonctionnalités"), ("trust", "securite.html", "Sécurité et confiance"), ("changelog", "nouveautes.html", "Nouveautés")]),
           ("guides", "Guides", [("", "guides.html#problemes", "Problèmes"), ("", "guides.html#reglages", "Réglages"),
                                 ("", "glossaire.html", "Glossaire")]),
           ("pricing", "prix.html", "Prix"),
           ("help", "Aide", [("faq", "faq.html", "FAQ"), ("support", "support.html", "Support"),
                             ("repairkit", "kit-reparation.html", "Kit de réparation")])],
    "en": [("app", "The app", [("features", "features.html", "Features"), ("trust", "security.html", "Security and trust"), ("changelog", "changelog.html", "Changelog")]),
           ("guides", "Guides", [("", "guides.html#problems", "Problems"), ("", "guides.html#settings", "Settings"),
                                 ("", "fr:glossaire.html", "Glossary (French)")]),
           ("pricing", "pricing.html", "Pricing"),
           ("help", "Help", [("faq", "faq.html", "FAQ"), ("support", "support.html", "Support"),
                             ("repairkit", "repair-kit.html", "Repair kit")])],
}
COMPTE = {"fr": ("account", "compte.html", "Mon compte"), "en": ("account", "account.html", "My account")}

PIED = {
    "fr": [("Produit", [("fonctionnalites.html", "Fonctionnalités"), ("securite.html", "Sécurité et confiance"),
                        ("comparatif.html", "Comparatif"), ("prix.html", "Prix"), ("telecharger.html", "Télécharger"),
                        ("essayer.html", "Essayer en ligne"), ("nouveautes.html", "Nouveautés"), ("methode.html", "Notre méthode")]),
           ("Par jeu", [("par-jeu.html", "Tous les jeux"), ("fps-valorant.html", "Valorant"), ("fps-cs2.html", "Counter-Strike 2"),
                        ("fps-fortnite.html", "Fortnite"), ("fps-warzone.html", "Warzone"), ("fps-lol.html", "League of Legends")]),
           ("Problèmes", [("guides.html", "Tous les guides"), ("optimiser-pc-gamer.html", "Optimiser son PC gamer"), ("augmenter-fps.html", "Augmenter ses FPS"),
                          ("fps-qui-chutent.html", "FPS qui chutent"), ("saccades-windows-11.html", "Jeu qui saccade"), ("ping-eleve.html", "Ping élevé"),
                          ("input-lag.html", "Input lag"), ("latence-dpc.html", "Latence DPC"), ("frametime-1-low.html", "Frametime et 1 % low"),
                          ("glossaire.html", "Glossaire")]),
           ("Réglages", [("reglage-isolation-noyau.html", "Isolation du noyau"), ("reglage-mode-jeu.html", "Mode jeu"),
                         ("reglage-planification-gpu.html", "Planification GPU"), ("reglage-hpet.html", "HPET"),
                         ("reglage-timer-resolution.html", "Timer resolution"), ("reglage-game-bar.html", "Game Bar et Game DVR"),
                         ("reglage-plan-alimentation.html", "Plan d’alimentation"), ("reglage-services-windows.html", "Services Windows"),
                         ("reglage-mode-msi.html", "Mode MSI"), ("reglage-xmp-expo.html", "XMP et EXPO")]),
           ("Aide", [("compte.html", "Mon compte"), ("faq.html", "FAQ"), ("support.html", "Support"), ("antivirus.html", "Guide antivirus"),
                     ("reparation.html", "Guide de réparation"), ("kit-reparation.html", "Kit de réparation")]),
           ("Légal", [("cgu.html", "CGU"), ("mentions-legales.html", "Mentions légales"), ("confidentialite.html", "Confidentialité"),
                      ("remboursement.html", "Remboursement et rétractation")])],
    "en": [("Product", [("features.html", "Features"), ("security.html", "Security and trust"),
                        ("comparison.html", "Comparison"), ("pricing.html", "Pricing"), ("download.html", "Download"),
                        ("try.html", "Try it online"), ("changelog.html", "Changelog")]),
           ("By game", [("by-game.html", "All games"), ("fps-valorant.html", "Valorant"), ("fps-cs2.html", "Counter-Strike 2"),
                        ("fps-fortnite.html", "Fortnite"), ("fps-warzone.html", "Warzone"), ("fps-lol.html", "League of Legends")]),
           ("Guides", [("guides.html", "All guides"), ("fr:glossaire.html", "Glossary (French)"), ("fr:methode.html", "Our method (French)")]),
           ("Help", [("account.html", "My account"), ("faq.html", "FAQ"), ("support.html", "Support"), ("antivirus.html", "Antivirus guide"),
                     ("repair.html", "Repair guide"), ("repair-kit.html", "Repair kit")]),
           ("Legal", [("terms.html", "Terms of Use"), ("legal-notice.html", "Legal notice"), ("privacy.html", "Privacy"),
                      ("refund.html", "Refunds and withdrawal")])],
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

# Rubriques des articles (meta « crumb: guides ») : fichier du sommaire et libellé
RUBRIQUES = {"guides": {"fr": ("guides.html", "Guides")},
             "jeux": {"fr": ("par-jeu.html", "Par jeu"), "en": ("by-game.html", "By game")}}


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
    "fr": 'Aucune version publiée pour l’instant. La première arrivera au lancement : rejoins le <a href="{d}" rel="noopener">Discord</a> pour être prévenu.',
    "en": 'No version published yet. The first one will arrive at launch: join the <a href="{d}" rel="noopener">Discord</a> to hear about it.',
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
    Sert à l'interrupteur « visuels_officiels » (logos et visuels de jeux, voir media/jeux/MARQUES.md)."""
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
    for cle in ("desinscription_api", "supabase_url"):
        u = urlparse(cfg.get(cle, ""))
        o = f"{u.scheme}://{u.netloc}"
        if u.scheme == "https" and u.netloc and o not in origines:
            origines.append(o)
    return "".join(" " + o for o in origines)


def script_page(meta: dict, r: str) -> str:
    """Script propre à une page (métadonnée « js: compte » → assets/js/compte.js), chargé en 'self'."""
    nom = meta.get("js", "")
    if not nom:
        return ""
    if not re.fullmatch(r"[a-z0-9-]+", nom) or not (ICI / "static" / "assets" / "js" / f"{nom}.js").exists():
        sys.exit(f"Script de page introuvable : {nom}")
    return f'<script src="{r}assets/js/{nom}.js" defer></script>\n'


def _page(lang: str, nom: str, meta: dict, corps: str, cfg: dict, r: str) -> str:
    t = TEXTES[lang]
    rub = RUBRIQUES.get(meta.get("crumb", ""), {}).get(lang)
    if rub:
        corps = (f'<nav class="crumbs wrap" aria-label="{t["crumbs"]}"><ol><li><a href="index.html">{t["home_short"]}</a></li>'
                 f'<li><a href="{rub[0]}">{rub[1]}</a></li><li aria-current="page">{html.escape(meta["title"])}</li></ol></nav>\n' + corps)
    ici = "" if r in ("", "../") else (r if lang == "fr" else r + "en/")
    autre = "en" if lang == "fr" else "fr"
    base = cfg["base_url"]
    url = base + ("" if lang == "fr" else "en/") + ("" if nom == "index.html" else nom)
    alt = meta.get("alt", nom)
    url_alt = base + ("" if autre == "fr" else "en/") + ("" if alt == "index.html" else alt)
    if meta.get("noalt"):
        alt = "index.html"
        url_alt = base + ("" if autre == "fr" else "en/")
    lien_alt = (r if autre == "fr" else r + "en/") + alt
    fr_url, en_url = (url, url_alt) if lang == "fr" else (url_alt, url)
    titre = meta["title"]
    titre_complet = titre if nom == "index.html" else f"{titre} · ClutchX"
    desc = meta["description"]
    actif = meta.get("nav", "")
    def lien(f: str) -> str:
        return (r + f[3:]) if f.startswith("fr:") else ici + f
    fleche = '<svg class="i dd-c" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
    elements = []
    for ent in NAV[lang]:
        if isinstance(ent[2], list):
            cle, lib, sous = ent
            actif_g = cle == actif or any(k and k == actif for k, _, _ in sous)
            items = "".join(
                f'<li><a href="{lien(f)}"{" aria-current=page" if k and k == actif else ""}'
                f'{" hreflang=fr" if f.startswith("fr:") else ""}>{l}</a></li>' for k, f, l in sous)
            elements.append(
                f'<li class="dd{" on" if actif_g else ""}"><button class="dd-b" type="button" aria-expanded="false" '
                f'aria-controls="dd-{cle}">{lib}{fleche}</button><ul class="dd-m" id="dd-{cle}">{items}</ul></li>')
        else:
            k, f, lib = ent
            elements.append(f'<li><a href="{lien(f)}"{" aria-current=page" if k == actif else ""}>{lib}</a></li>')
    k, f, lib = COMPTE[lang]
    elements.append(f'<li class="nav-compte"><a href="{ici}{f}"{" aria-current=page" if k == actif else ""}>{lib}</a></li>')
    nav = "".join(elements)
    pied = "".join(
        f'<div><h2>{tit}</h2><ul>' + "".join(
            f'<li><a href="{lien(f)}"{" hreflang=fr" if f.startswith("fr:") else ""}>{lib}</a></li>' for f, lib in liens) + "</ul></div>"
        for tit, liens in PIED[lang])
    ldjson = ""
    if meta.get("schema") == "app":
        donnees = {
            "@context": "https://schema.org", "@type": "SoftwareApplication", "name": "ClutchX",
            "operatingSystem": "Windows 10, Windows 11", "applicationCategory": "UtilitiesApplication",
            "url": url, "image": base + "assets/img/og-" + lang + ".jpg", "description": desc, "inLanguage": ["fr", "en"],
            "offers": {"@type": "Offer", "price": cfg["price_amount"], "priceCurrency": "EUR", "url": cfg["purchase_url"]},
        }
        if not vente_ouverte():
            donnees["offers"].pop("url")
        if VERSIONS:
            donnees["softwareVersion"] = VERSIONS[0]["version"]
        ldjson = '<script type="application/ld+json">' + json.dumps(donnees, ensure_ascii=False) + "</script>"
    if nom == "index.html" and r in ("", "../"):
        racine = base + ("" if lang == "fr" else "en/")
        site = {"@context": "https://schema.org", "@graph": [
            {"@type": "Organization", "@id": base + "#org", "name": "ClutchX", "url": base,
             "logo": base + "assets/img/logo-512.png", "sameAs": [cfg["discord_url"]]},
            {"@type": "WebSite", "@id": racine + "#site", "name": "ClutchX", "url": racine,
             "inLanguage": lang, "publisher": {"@id": base + "#org"}}]}
        ldjson += '<script type="application/ld+json">' + json.dumps(site, ensure_ascii=False) + "</script>"
    rub = RUBRIQUES.get(meta.get("crumb", ""), {}).get(lang)
    if rub:
        racine = base + ("" if lang == "fr" else "en/")
        fil = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": t["home_short"], "item": racine},
            {"@type": "ListItem", "position": 2, "name": rub[1], "item": racine + rub[0]},
            {"@type": "ListItem", "position": 3, "name": titre, "item": url}]}
        ldjson += '<script type="application/ld+json">' + json.dumps(fil, ensure_ascii=False) + "</script>"
    if meta.get("schema") == "article":
        art = {"@context": "https://schema.org", "@type": "Article", "headline": titre, "description": desc,
               "inLanguage": lang, "url": url, "mainEntityOfPage": url,
               "image": base + "assets/img/og-" + lang + ".jpg",
               "datePublished": meta.get("published", meta.get("updated", date.today().isoformat())),
               "dateModified": meta.get("updated", date.today().isoformat()),
               "author": {"@type": "Organization", "name": "ClutchX", "url": base},
               "publisher": {"@type": "Organization", "name": "ClutchX", "logo": {"@type": "ImageObject", "url": base + "assets/img/logo-512.png"}}}
        ldjson += '<script type="application/ld+json">' + json.dumps(art, ensure_ascii=False) + "</script>"
    if meta.get("schema") == "faq":
        # FAQPage tirée des <details> visibles de la page : question = <summary>, réponse = le reste, sans balises
        questions = []
        for q, rep in re.findall(r"<details[^>]*>\s*<summary>(.*?)</summary>(.*?)</details>", corps, re.S):
            texte = lambda x: html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", x))).strip()
            if texte(q) and texte(rep) and "{{" not in q + rep:
                questions.append({"@type": "Question", "name": texte(q),
                                  "acceptedAnswer": {"@type": "Answer", "text": texte(rep)}})
        if questions:
            faq = {"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": lang, "mainEntity": questions}
            ldjson += '<script type="application/ld+json">' + json.dumps(faq, ensure_ascii=False) + "</script>"
    verif = ""
    if cfg.get("google_site_verification"):
        verif += f'<meta name="google-site-verification" content="{html.escape(cfg["google_site_verification"], quote=True)}">\n'
    if cfg.get("bing_site_verification"):
        verif += f'<meta name="msvalidate.01" content="{html.escape(cfg["bing_site_verification"], quote=True)}">\n'
    noindex = '<meta name="robots" content="noindex">' if meta.get("noindex") or not cfg.get("indexable", True) else ""
    html_alt = "" if meta.get("noalt") else (
        f'<link rel="alternate" hreflang="fr" href="{fr_url}"><link rel="alternate" hreflang="en" href="{en_url}">'
        f'<link rel="alternate" hreflang="x-default" href="{fr_url}">')
    return f"""<!DOCTYPE html>
<html lang="{lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'{origine_api(cfg)}; base-uri 'self'; form-action 'none'; object-src 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{html.escape(titre_complet)}</title>
<meta name="description" content="{html.escape(desc, quote=True)}">
{noindex}{verif}<link rel="canonical" href="{url}">
{html_alt}
<meta property="og:type" content="website">
<meta property="og:site_name" content="ClutchX">
<meta property="og:title" content="{html.escape(titre_complet, quote=True)}">
<meta property="og:description" content="{html.escape(desc, quote=True)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{base}assets/img/og-{lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="{LOCALE[lang]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#050505">
<link rel="icon" href="{r}favicon.svg" type="image/svg+xml">
<link rel="icon" href="{r}assets/img/logo-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="{r}assets/img/logo-180.png">
<link rel="stylesheet" href="{r}assets/css/site.css">
<script src="{r}assets/js/site.js" defer></script>
{script_page(meta, r)}{ldjson}
</head>
<body>
<a class="skip" href="#contenu">{t["skip"]}</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="{ici}index.html" aria-label="{t['home']}"><span class="logotype">Clutch<img class="lx" src="{r}assets/img/logotype-x.svg" alt="X"></span></a>
    <button class="burger" type="button" aria-expanded="false" aria-controls="nav">{icone("menu")}<span>{t["menu"]}</span></button>
    <nav id="nav" class="nav" aria-label="{t['nav_label']}">
      <ul>{nav}</ul>
      <a class="lang" href="{lien_alt}" hreflang="{autre}" lang="{autre}" aria-label="{t['lang_label']}">{t["lang_code_other"]}</a>
      <a class="btn pri sm" href="{html.escape(cfg['purchase_url'], quote=True)}" rel="noopener">{t["buy"]} · {html.escape(cfg["price_" + lang])}</a>
    </nav>
  </div>
</header>
<main id="contenu" tabindex="-1">
{corps}
</main>
<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand"><a class="brand" href="{ici}index.html" aria-label="{t['home']}"><span class="logotype">Clutch<img class="lx" src="{r}assets/img/logotype-x.svg" alt="X"></span></a>
      <p>{t["foot_privacy"]}</p></div>
      {pied}
    </div>
    <p class="foot-note">{t["foot_note"]}</p>
    <p class="foot-note">© {date.today().year} ClutchX · <a href="{lien_alt}" hreflang="{autre}" lang="{autre}">{t["lang_other"]}</a></p>
  </div>
</footer>
</body>
</html>
"""


def page(lang: str, nom: str, meta: dict, corps: str, cfg: dict, r: str) -> str:
    texte = _page(lang, nom, meta, corps, cfg, r)
    return texte if vente_ouverte() else fermer_achats(texte, cfg, lang)


def construire() -> None:
    global VERSIONS
    cfg = lire_config()
    VERSIONS = lire_versions()
    verifier_lien_achat(cfg)
    verifier_production(cfg)
    etiquettes = cfg.get("_etiquettes", {})
    plat = aplatir(cfg)
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ICI / "static", DIST)
    if (ICI / "CNAME").exists():
        shutil.copy(ICI / "CNAME", DIST / "CNAME")
    (DIST / ".nojekyll").write_text("")
    if (ICI / "media").is_dir():   # vidéos du showroom (produites à part), logos et visuels de jeux (media/jeux)
        # Sans « visuels_officiels », les logos et visuels de jeux ne partent pas en ligne.
        exclus = ["*.md"] + ([] if cfg.get("visuels_officiels") else ["jeux"])
        shutil.copytree(ICI / "media", DIST / "media", dirs_exist_ok=True, ignore=shutil.ignore_patterns(*exclus))

    sitemap = []
    for lang in ("fr", "en"):
        for chemin in sorted((ICI / "src" / lang).glob("*.html")):
            meta, corps = lire_page(chemin)
            r = "" if lang == "fr" else "../"
            if chemin.name == "404.html":   # servie à n'importe quelle profondeur : chemins absolus
                r = urlparse(cfg["base_url"]).path
            corps = remplacer(corps, lang, r, plat, etiquettes)
            if lang == "fr":
                corps = insecables(corps)
            meta = {k: remplacer(v, lang, r, plat, etiquettes) if k in ("title", "description") else v
                    for k, v in meta.items()}
            meta["title"] = html.unescape(meta["title"])
            meta["description"] = html.unescape(meta["description"])
            sortie = DIST / ("" if lang == "fr" else "en") / chemin.name
            sortie.parent.mkdir(parents=True, exist_ok=True)
            sortie.write_text(page(lang, chemin.name, meta, corps, cfg, r), encoding="utf-8")
            if not meta.get("noindex"):
                sitemap.append((lang, chemin.name, None if meta.get("noalt") else meta.get("alt", chemin.name),
                                meta.get("updated", date.today().isoformat())))

    base = cfg["base_url"]
    def u(lang: str, nom: str) -> str:
        return base + ("" if lang == "fr" else "en/") + ("" if nom == "index.html" else nom)
    lignes = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for lang, nom, alt, maj in sitemap:
        liens = ""
        if alt:
            fr, en = (u("fr", nom), u("en", alt)) if lang == "fr" else (u("fr", alt), u("en", nom))
            liens = (f'<xhtml:link rel="alternate" hreflang="fr" href="{fr}"/>'
                     f'<xhtml:link rel="alternate" hreflang="en" href="{en}"/>')
        lignes.append(f"  <url><loc>{u(lang, nom)}</loc><lastmod>{maj}</lastmod>{liens}</url>")
    lignes.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(lignes) + "\n", encoding="utf-8")
    if cfg.get("indexable", True):
        robots = f"User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: {base}sitemap.xml\n"   # /admin : espace privé du staff
    else:   # site en ligne mais pas encore référencé (paiement Polar en bac à sable)
        robots = "User-agent: *\nDisallow: /\n"
    (DIST / "robots.txt").write_text(robots, encoding="utf-8")
    etat = "indexable" if cfg.get("indexable", True) else "NON indexé (indexable = false)"
    print(f"Site écrit dans {DIST} ({len(sitemap)} pages, {etat}) pour {base}")


if __name__ == "__main__":
    construire()
