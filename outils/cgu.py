#!/usr/bin/env python3
"""Recopie les CGU de l'app (src/Core/Services/I18n/TermsI18n.cs, clé Terms_Full) dans
src/fr/cgu.html et src/en/terms.html, pour que le site affiche exactement le même texte.

À lancer depuis le dossier site/ du dépôt clutchx, après toute modification des CGU :
    python3 outils/cgu.py                               lit la copie de ce dépôt (../src)
    python3 outils/cgu.py <chemin de TermsI18n.cs>      lit celle de l'app, si elle est sur une autre branche ;
                                                        code de sortie 1 si la copie de ce dépôt dit autre chose
"""
import html
import re
import sys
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
           "This is a translation of the terms you accept in the app, which are shown in French. The publisher’s identity is given in the "
           "<a href=\"legal-notice.html\">legal notice</a>. In case of discrepancy, the French version prevails.",
           "English translation of the December 2026 version."),
}

# Liens entre les quatre documents légaux, lien vers la page « Informations légales » et titre du sommaire
# (mise en page commune : assets/css/pages-legal.css, assets/js/pages-legal.js).
DOCS = {
    "Fr": ([("cgu.html", "CGU"), ("confidentialite.html", "Confidentialité"), ("mentions-legales.html", "Mentions légales"),
            ("remboursement.html", "Remboursement")], "Informations légales", "{{r}}legal/", "Documents légaux", "Sommaire"),
    "En": ([("terms.html", "Terms of Use"), ("privacy.html", "Privacy"), ("legal-notice.html", "Legal notice"),
            ("refund.html", "Refunds")], "Legal information", "{{r}}en/legal/", "Legal documents", "Contents"),
}


# Adresses citées dans le texte et page source correspondante : elles deviennent des liens, le texte affiché ne change pas.
LIENS = {
    "clutchx.fr/compte": "compte.html",
    "clutchx.fr/legal/remboursement": "remboursement.html",
    "clutchx.fr/legal/confidentialite": "confidentialite.html",
    "clutchx.fr/en/account": "account.html",
    "clutchx.fr/en/legal/refund": "refund.html",
    "clutchx.fr/en/legal/privacy": "privacy.html",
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


def lier(texte: str) -> str:
    """Rend cliquables l'adresse du support et les pages du site citées."""
    texte = re.sub(r"support@clutchx\.fr", r'<a href="mailto:\g<0>">\g<0></a>', texte)
    return re.sub(r"(?<![\w@./])clutchx\.fr/[a-z/-]*[a-z]",
                  lambda m: f'<a href="{LIENS[m.group(0)]}">{m.group(0)}</a>' if m.group(0) in LIENS else m.group(0), texte)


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
    return lier("\n".join(sortie))


def textes(fichier: Path) -> dict:
    """Le texte des CGU par langue, tel que l'app l'affiche."""
    src, sortie = fichier.read_text(encoding="utf-8"), {}
    for cle in PAGES:
        debut = src.index(f"Dictionary<string, string> {cle} = new()")
        sortie[cle] = extraire(src[debut:src.index("};", debut) + 2])
    return sortie


def main(source: Path = CS) -> int:
    lus = textes(source)
    for cle, (chemin, alt, h1, desc, intro, maj) in PAGES.items():
        texte = lus[cle]
        docs, k, hub, lib_docs, som = DOCS[cle]
        nav = "".join(f'<a href="{f}"' + (' aria-current="page"' if f == Path(chemin).name else "") + f'>{l}</a>'
                      for f, l in docs)
        corps = f"""<!--
title: {h1}
description: {desc}
alt: {alt}
css: pages-legal
js: pages-legal
-->
<!-- Fichier généré par outils/cgu.py à partir de src/Core/Services/I18n/TermsI18n.cs : ne pas modifier à la main. -->
<div class="lg3">
<section class="page-hero lg3-h">
  <div class="wrap">
    <p class="lg3-k"><a href="{hub}">{k}</a></p>
    <h1 class="page-h">{h1}</h1>
    <p class="lead">{intro}</p>
    <p class="updated">{maj}</p>
    <nav class="lg3-docs" aria-label="{lib_docs}">{nav}</nav>
  </div>
</section>
<section class="sec tight lg3-s">
  <div class="wrap lg3-g">
    <aside class="lg3-toc" data-lg-toc hidden><p>{som}</p><nav aria-label="{som}"></nav></aside>
    <div class="prose lg3-corps" data-lg-corps>
{en_html(texte)}
    </div>
  </div>
</section>
</div>
"""
        (SITE / "src" / chemin).write_text(corps, encoding="utf-8")
        print("Écrit :", chemin)
    if source != CS and textes(CS) != lus:
        print(f"ATTENTION : {CS} dit autre chose que {source}. Recopie-le aussi dans ce dépôt, sinon le prochain "
              "lancement sans chemin remettrait l'ancien texte sur le site.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(*map(Path, sys.argv[1:2])))
