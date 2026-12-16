#!/usr/bin/env python3
"""Recopie les CGU de l'app (src/Core/Services/I18n/TermsI18n.cs, clé Terms_Full) dans
src/fr/cgu.html et src/en/terms.html, pour que le site affiche exactement le même texte.

À lancer depuis le dossier site/ du dépôt clutchx, après toute modification des CGU :
    python3 outils/cgu.py
"""
import html
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
CS = SITE.parent / "src" / "Core" / "Services" / "I18n" / "TermsI18n.cs"
GARDER = {"BIOS", "UEFI", "PC", "CGU", "RGPD", "GDPR", "FPS", "&"}

PAGES = {
    "Fr": ("fr/cgu.html", "terms.html", "Conditions générales d’utilisation",
           "Conditions générales d’utilisation du logiciel ClutchX : licence liée à un PC, utilisation, risques, paiement, données.",
           "Ce texte est celui que vous acceptez dans l’app au premier lancement. "
           "L’identité de l’éditeur figure dans les <a href=\"mentions-legales.html\">mentions légales</a>.",
           "Texte identique à celui affiché dans l’app (version de décembre 2026)."),
    "En": ("en/terms.html", "cgu.html", "Terms of Use",
           "Terms of Use of the ClutchX software: license bound to one PC, use, risks, payment, data.",
           "This is the text you accept in the app on first launch. The publisher’s identity is given in the "
           "<a href=\"legal-notice.html\">legal notice</a>. In case of discrepancy, the French version prevails.",
           "Same text as shown in the app (December 2026 version)."),
}


def extraire(bloc: str) -> str:
    m = re.search(r'\["Terms_Full"\]\s*=\s*(.*?);\s*\n\s*\}', bloc, re.S) or re.search(r'\["Terms_Full"\]\s*=\s*(.*?),\s*\n\s*\}', bloc, re.S)
    morceaux = re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(1))
    texte = "".join(morceaux)
    return texte.encode("utf-8").decode("unicode_escape").encode("latin-1").decode("utf-8")


def titre(ligne: str) -> str:
    num, _, reste = ligne.partition(" ")
    mots = []
    for i, mot in enumerate(reste.split()):
        nu = mot.strip("/—-")
        if nu.upper() in GARDER or "/" in mot and all(p in GARDER for p in mot.split("/")):
            mots.append(mot)
        else:
            mots.append(mot.capitalize() if i == 0 else mot.lower())
    return num + " " + " ".join(mots)


def en_html(texte: str) -> str:
    sortie, liste = [], False
    for para in texte.split("\n\n"):
        lignes = para.split("\n")
        if re.match(r"^\d+\. ", lignes[0]):
            sortie.append(f"<h2>{html.escape(titre(lignes[0]))}</h2>")
            lignes = lignes[1:]
        puces = [l for l in lignes if l.startswith("• ")]
        if puces and len(puces) == len(lignes):
            sortie.append("<ul>" + "".join(f"<li>{html.escape(l[2:], quote=False)}</li>" for l in puces) + "</ul>")
        elif lignes:
            sortie.append("<p>" + "<br>".join(html.escape(l, quote=False) for l in lignes) + "</p>")
    return "\n".join(sortie)


def main() -> None:
    src = CS.read_text(encoding="utf-8")
    for cle, (chemin, alt, h1, desc, intro, maj) in PAGES.items():
        debut = src.index(f"Dictionary<string, string> {cle} = new()")
        fin = src.index("};", debut)
        texte = extraire(src[debut:fin + 2])
        corps = f"""<!--
title: {h1}
description: {desc}
alt: {alt}
-->
<!-- Fichier généré par outils/cgu.py à partir de src/Core/Services/I18n/TermsI18n.cs : ne pas modifier à la main. -->
<section class="page-hero">
  <div class="narrow">
    <h1 class="page-h">{h1}</h1>
    <p class="lead">{intro}</p>
    <p class="updated">{maj}</p>
  </div>
</section>
<section class="sec tight">
  <div class="narrow prose">
{en_html(texte)}
  </div>
</section>
"""
        (SITE / "src" / chemin).write_text(corps, encoding="utf-8")
        print("Écrit :", chemin)


if __name__ == "__main__":
    main()
