#!/usr/bin/env python3
"""Contrôles statiques du site généré (dist/) : liens internes et ancres, images sans texte
alternatif, variables {{…}} oubliées, identifiants en double, titres et descriptions, liens qui
visent encore une ancienne adresse (page de redirection), adresses du plan du site.
Les pages de redirection (<html data-redirection>) ne sont contrôlées que sur leur cible ;
outils/redirections.py les vérifie une par une.

Usage (depuis site/) : python3 build.py && python3 outils/verifier.py
Code de sortie 1 s'il reste un problème.
"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

DIST = Path(__file__).resolve().parent.parent / "dist"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.liens, self.ids, self.imgs_sans_alt, self.h1 = [], [], 0, 0
        self.title = self.desc = None
        self._t = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag in ("a", "link") and a.get("href"):
            self.liens.append(a["href"])
        if tag in ("img", "script", "source", "video") and a.get("src"):
            self.liens.append(a["src"])
        if tag == "img" and "alt" not in a:
            self.imgs_sans_alt += 1
        if tag == "h1":
            self.h1 += 1
        if tag == "title":
            self._t = True
        if tag == "meta" and a.get("name") == "description":
            self.desc = a.get("content")

    def handle_data(self, data):
        if self._t:
            self.title = data
            self._t = False


def main() -> int:
    erreurs = []
    redirections = set()
    pages = {p: Page() for p in DIST.rglob("*.html")}
    for p, pg in pages.items():
        texte = p.read_text(encoding="utf-8")
        pg.feed(texte)
        rel = p.relative_to(DIST)
        if rel.parts[0] == "demo-v2":
            continue   # écrans de la démo de l'accueil, chargés dans un cadre et non indexés : pas des pages du site
        if "data-redirection=" in texte[:300]:
            redirections.add(p)
            continue
        if "{{" in texte:
            erreurs.append(f"{rel} : variable non remplacée")
        if pg.imgs_sans_alt:
            erreurs.append(f"{rel} : {pg.imgs_sans_alt} image(s) sans alt")
        if pg.h1 != 1:
            erreurs.append(f"{rel} : {pg.h1} titre(s) h1")
        if not pg.title or not pg.desc:
            erreurs.append(f"{rel} : titre ou description manquant")
        doublons = {i for i in pg.ids if pg.ids.count(i) > 1}
        if doublons:
            erreurs.append(f"{rel} : id en double {sorted(doublons)}")
    for p, pg in pages.items():
        rel = p.relative_to(DIST)
        for lien in pg.liens:
            u = urlparse(lien)
            if u.scheme in ("http", "https", "mailto") or lien.startswith("data:"):
                continue
            if lien.startswith("/"):
                # sur github.io les chemins absolus commencent par /clutchx-site/ ; avec un domaine perso (CNAME), à la racine
                chemin = urlparse("https://x" + lien).path
                if not (DIST / "CNAME").exists():
                    chemin = "/" + (chemin.split("/", 2)[2] if chemin.count("/") >= 2 else "")
                cible = DIST / chemin.lstrip("/")
            else:
                cible = (p.parent / u.path).resolve() if u.path else p
            if cible.is_dir():
                cible = cible / "index.html"
            if "media/" in lien:
                continue   # vidéos du showroom : facultatives, chargées seulement si présentes
            if "telechargement/" in lien:
                continue   # installeur et manifeste : recopiés du stockage privé à la mise en ligne (pages.yml)
            if not cible.exists():
                erreurs.append(f"{rel} : lien cassé {lien}")
                continue
            if cible in redirections and p not in redirections:
                erreurs.append(f"{rel} : lien vers une ancienne adresse {lien}")
            if u.fragment and cible.suffix == ".html":
                ids = pages[cible].ids if cible in pages else []
                if u.fragment not in ids:
                    erreurs.append(f"{rel} : ancre absente {lien}")
    for p in (DIST / "en").rglob("*.html"):
        if p in redirections:
            continue
        corps = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", p.read_text(encoding="utf-8"), flags=re.S)
        corps = re.sub(r'<[^>]+lang="fr"[^>]*>.*?</[a-z]+>', "", corps, flags=re.S)
        corps = re.sub(r"<[^>]+>", " ", corps)
        mots = re.findall(r"\b\w*[àâéèêîôûç]\w*\b", corps)
        if p.parent.name != "terms" and mots:
            erreurs.append(f"{p.relative_to(DIST)} : mots français ? {sorted(set(mots))[:8]}")
    plan = (DIST / "sitemap.xml").read_text(encoding="utf-8")
    base = re.search(r"<loc>(https?://[^/]+/[^<]*?)</loc>", plan)
    for loc in re.findall(r"<loc>([^<]+)</loc>", plan):
        chemin = urlparse(loc).path
        if not (DIST / "CNAME").exists():
            chemin = "/" + (chemin.split("/", 2)[2] if chemin.count("/") >= 2 else "")
        cible = DIST / chemin.lstrip("/")
        if cible.is_dir() or chemin.endswith("/"):
            cible = cible / "index.html"
        if not cible.exists() or cible in redirections:
            erreurs.append(f"sitemap.xml : adresse absente ou redirigée {loc}")
        elif 'name="robots" content="noindex"' in cible.read_text(encoding="utf-8"):
            erreurs.append(f"sitemap.xml : page noindex au plan du site {loc}")
    for e in erreurs:
        print("ERREUR", e)
    print(f"{len(pages)} pages vérifiées, {len(erreurs)} problème(s).")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
