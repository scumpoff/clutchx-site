#!/usr/bin/env python3
"""Vérifie que chaque ancienne adresse .html du site redirige vers sa nouvelle adresse (site généré, dist/).

Pour chaque page source (src/fr/*.html, src/en/*.html) déplacée par arbre.json, la page servie à
l'ancienne adresse doit : exister, être marquée noindex, avoir pour canonical la nouvelle adresse
absolue, charger assets/js/redirection.js AVANT le meta refresh (pour garder #ancre et ?paramètres),
avoir un meta refresh vers la nouvelle adresse, et la nouvelle adresse doit être une vraie page.
Contrôle aussi les adresses citées ailleurs (e-mails du serveur, app, bot Discord), avec ou sans .html.

Usage (depuis site/) :
  python3 build.py && python3 outils/redirections.py
  python3 outils/redirections.py --en-ligne https://clutchx.fr/sitemap.xml
      ajoute toutes les adresses du plan du site actuellement en ligne : chacune doit encore répondre.
Code de sortie 1 s'il reste un problème.
"""
from __future__ import annotations

import re
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

SITE = Path(__file__).resolve().parent.parent
DIST = SITE / "dist"
sys.path.insert(0, str(SITE))
import build  # noqa: E402

# Adresses citées hors du site (e-mails déjà envoyés, anciennes versions de l'app, bot, documents) :
# elles doivent toujours aboutir. GitHub Pages sert « /x » avec le fichier « x.html ».
CITEES = ["telecharger.html", "telecharger", "support.html", "en/support.html", "aide/support/", "en/help/support/", "aide/faq/", "en/help/faq/", "compte.html", "compte",
          "en/account.html", "desinscription.html", "en/unsubscribe.html", "nouveautes.html", "en/changelog.html",
          "en/download.html", "antivirus.html", "antivirus", "en/antivirus.html", "kit-reparation", "prix.html",
          "cgu.html", "confidentialite.html", "mentions-legales.html", "remboursement.html",
          # Adresses d'aujourd'hui : l'app (AppConfig.cs), les e-mails et les fonctions du serveur, le bot Discord.
          "compte/", "en/account/", "obtenir/telecharger/", "en/get/download/", "aide/kit-reparation/", "en/help/repair-kit/",
          "obtenir/", "en/get/", "aide/", "en/help/", "legal/confidentialite/", "en/legal/privacy/", "legal/remboursement/", "en/legal/refund/",
          "logiciel/nouveautes/", "desinscription/", "liste-attente/confirmer/", "en/waitlist/confirm/", "admin/"]


def servie(chemin: str) -> Path | None:
    """Fichier que GitHub Pages servirait pour ce chemin (sans la barre de tête)."""
    c = chemin.lstrip("/")
    for f in ([DIST / c / "index.html"] if c.endswith("/") or c == "" else
              [DIST / c, DIST / (c + ".html"), DIST / c / "index.html"]):
        if f.is_file():
            return f
    return None


def main() -> int:
    if not DIST.is_dir():
        print("dist/ absent : lance d'abord python3 build.py")
        return 1
    cfg = build.lire_config()
    base = cfg["base_url"]
    racine = urlparse(base).path or "/"
    build.ARBRE = build.lire_arbre()
    attendues = {}
    for lang in ("fr", "en"):
        for src in sorted((SITE / "src" / lang).glob("*.html")):
            meta, _ = build.lire_page(src)
            nouveau = build.place(lang, src.name, meta)
            ancien = ("" if lang == "fr" else "en/") + src.name
            if ancien not in ("index.html", "en/index.html", "404.html") and ancien != nouveau:
                attendues[ancien] = nouveau

    erreurs = []
    for ancien, nouveau in attendues.items():
        f = DIST / ancien
        if not f.is_file():
            erreurs.append(f"/{ancien} : aucune page de redirection")
            continue
        t = f.read_text(encoding="utf-8")
        vers = racine + nouveau
        if f'data-redirection="{vers}"' not in t:
            erreurs.append(f"/{ancien} : data-redirection ne vise pas {vers}")
        if '<meta name="robots" content="noindex">' not in t:
            erreurs.append(f"/{ancien} : noindex absent")
        if f'<link rel="canonical" href="{base + nouveau}">' not in t:
            erreurs.append(f"/{ancien} : canonical différent de {base + nouveau}")
        js, refresh = t.find("assets/js/redirection.js"), t.find(f'<meta http-equiv="refresh" content="0; url={vers}">')
        if refresh < 0:
            erreurs.append(f"/{ancien} : meta refresh absent ou vers une autre adresse")
        elif js < 0 or js > refresh:
            erreurs.append(f"/{ancien} : redirection.js absent ou chargé après le meta refresh (ancre perdue)")
        cible = servie(vers[len(racine):] if vers.startswith(racine) else vers)
        if not cible or "data-redirection=" in cible.read_text(encoding="utf-8")[:300]:
            erreurs.append(f"/{ancien} : la nouvelle adresse {vers} n'est pas une vraie page")
    # Pages retirées et fondues dans une autre (arbre.json « fusions ») : l'ancienne adresse renvoie à la section.
    fusions = build.lire_arbre().get("fusions", {})
    for ancien, vers_complet in fusions.items():
        c, _, ancre = vers_complet.partition("#")
        f = servie(ancien)
        t = f.read_text(encoding="utf-8") if f else ""
        if f'data-redirection="{racine + c}"' not in t:
            erreurs.append(f"/{ancien} (fondue) : pas de redirection vers {racine + c}")
            continue
        if ancre and f'data-ancre="{ancre}"' not in t:
            erreurs.append(f"/{ancien} (fondue) : ancre #{ancre} absente")
        cible = servie(c)
        if not cible or f'id="{ancre}"' not in cible.read_text(encoding="utf-8"):
            erreurs.append(f"/{ancien} (fondue) : /{c} n'a pas de section #{ancre}")
    if not (DIST / "assets" / "js" / "redirection.js").is_file():
        erreurs.append("assets/js/redirection.js absent")

    for c in CITEES:
        if not servie(c):
            erreurs.append(f"/{c} (adresse citée hors du site) : rien n'est servi")

    if "--en-ligne" in sys.argv:
        url = sys.argv[sys.argv.index("--en-ligne") + 1]
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "verif-redirections"}), timeout=20) as r:
            plan = r.read().decode("utf-8")
        enligne = re.findall(r"<loc>([^<]+)</loc>", plan)
        for loc in enligne:
            chemin = urlparse(loc).path
            chemin = chemin[len(racine):] if chemin.startswith(racine) else chemin.lstrip("/")
            if not servie(chemin):
                erreurs.append(f"{loc} (plan du site en ligne) : plus rien n'est servi à cette adresse")
        print(f"{len(enligne)} adresses du plan du site en ligne contrôlées.")

    for e in erreurs:
        print("ERREUR", e)
    print(f"{len(attendues)} anciennes adresses, {len(fusions)} pages fondues et {len(CITEES)} adresses citées vérifiées, {len(erreurs)} problème(s).")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
