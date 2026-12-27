#!/usr/bin/env python3
"""Contrôles statiques du site généré (dist/) : liens internes et ancres, images manquantes (src, srcset,
poster, image de partage, url() des feuilles de style), images sans texte alternatif, variables {{…}} oubliées, identifiants en double, titres et descriptions, liens qui
visent encore une ancienne adresse (page de redirection), adresses du plan du site, pages
orphelines (non atteintes depuis l'accueil) et guides absents du hub /guides/, anciennes démos qui
partiraient en ligne. Dès qu'une version est publiée, donc que la vente est ouverte : pages légales
encore « À compléter » et adresses du bac à sable Polar.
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

SITE = Path(__file__).resolve().parent.parent
DIST = SITE / "dist"
sys.path.insert(0, str(SITE))
import build  # noqa: E402


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.liens, self.ids, self.imgs_sans_alt, self.h1 = [], [], 0, 0
        self.partage = []   # images de partage : adresses absolues du site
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
        if tag in ("img", "source") and a.get("srcset"):
            self.liens += [c.split()[0] for c in a["srcset"].split(",") if c.strip()]
        if tag == "video" and a.get("poster"):
            self.liens.append(a["poster"])
        if tag == "meta" and (a.get("property") == "og:image" or a.get("name") == "twitter:image") and a.get("content"):
            self.partage.append(a["content"])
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


def vente_pas_prete(versions: list, cfg: dict, dist: Path) -> list:
    """Une version publiée (non retirée) ouvre la vente : le site ne doit alors pas partir avec une identité de
    vendeur incomplète ni un paiement d'essai. Sans version, rien à signaler : les champs vides sont attendus."""
    if not versions:
        return []
    erreurs = []
    vides = [k for k, v in cfg.get("editeur", {}).items() if not v]
    for dossier in ("legal", "en/legal"):
        for p in sorted((dist / dossier).rglob("*.html")):
            n = p.read_text(encoding="utf-8").count('class="todo"')
            if n:
                erreurs.append(f"{p.relative_to(dist)} : {n} champ(s) « À compléter » alors que la version {versions[0]['version']} "
                               f"ouvre la vente ; à remplir dans config.json › editeur : {', '.join(vides) or 'voir la page'}")
    for cle in ("purchase_url", "portal_url"):
        if "sandbox" in str(cfg.get(cle, "")):
            erreurs.append(f"config.json › {cle} : bac à sable Polar alors que la version {versions[0]['version']} ouvre la vente")
    return erreurs


def images_manquantes(pages: dict, cfg: dict, dist: Path) -> list:
    """Images de partage des pages et url() des feuilles de style dont le fichier n'est pas dans le site généré."""
    erreurs = []
    for p, pg in pages.items():
        for adresse in pg.partage:
            if not adresse.startswith(cfg["base_url"]) or not (dist / urlparse(adresse[len(cfg["base_url"]):]).path).is_file():
                erreurs.append(f"{p.relative_to(dist)} : image de partage absente {adresse}")
    for css in sorted(dist.rglob("*.css")):
        for lien in re.findall(r"""url\(\s*["']?([^"')]+)""", css.read_text(encoding="utf-8")):
            if lien.startswith(("data:", "#", "%23", "http:", "https:")):
                continue
            if "media/jeux/" in lien and not cfg.get("visuels_officiels"):
                continue   # visuels de jeux coupés dans config.json : la règle reste, le fichier n'est pas copié
            chemin = urlparse(lien).path
            cible = dist / chemin.lstrip("/") if chemin.startswith("/") else (css.parent / chemin).resolve()
            if not cible.is_file():
                erreurs.append(f"{css.relative_to(dist)} : image absente {lien}")
    return erreurs


def main() -> int:
    erreurs = vente_pas_prete(build.lire_versions(), build.lire_config(), DIST)
    erreurs += [f"{c} : ancienne démo dans le site généré (build.py › HORS_LIGNE)" for c in build.HORS_LIGNE if (DIST / c).exists()]
    redirections = set()
    pages = {p: Page() for p in DIST.rglob("*.html")}
    for p, pg in pages.items():
        texte = p.read_text(encoding="utf-8")
        pg.feed(texte)
        rel = p.relative_to(DIST)
        if rel.parts[:2] == ("essayer", "visite"):
            continue   # visite de l'app, chargée dans un cadre et non indexée : pas une page du site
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
            if "media/showroom-" in lien:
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
    erreurs += images_manquantes(pages, build.lire_config(), DIST)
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
    # Règle de sécurité (CSP) sur chaque page publiée, visite et redirections comprises : toutes partagent l'origine
    # de l'espace client et de l'admin. Aucune exception.
    for p in sorted(pages):
        if 'http-equiv="Content-Security-Policy"' not in p.read_text(encoding="utf-8"):
            erreurs.append(f"{p.relative_to(DIST)} : règle de sécurité (Content-Security-Policy) absente")
    # Pages orphelines : chaque page du plan du site doit être atteinte en suivant les liens depuis
    # l'accueil (FR ou EN) ; chaque guide (problème ou réglage) doit être lié directement depuis /guides/.
    def cible_de(p, lien):
        u = urlparse(lien)
        if u.scheme or u.netloc or lien.startswith(("mailto:", "#", "data:")):
            return None
        chemin = urlparse("https://x" + lien).path if lien.startswith("/") else None
        c = DIST / chemin.lstrip("/") if chemin is not None else (p.parent / u.path).resolve()
        if c.is_dir():
            c = c / "index.html"
        return c if c in pages else None
    atteintes, file = set(), [DIST / "index.html", DIST / "en" / "index.html"]
    while file:
        p = file.pop()
        if p in atteintes or p not in pages:
            continue
        atteintes.add(p)
        if p in redirections:
            continue
        file.extend(c for c in (cible_de(p, l) for l in pages[p].liens) if c and c not in atteintes)
    for loc in re.findall(r"<loc>([^<]+)</loc>", plan):
        chemin = urlparse(loc).path
        c = DIST / chemin.lstrip("/") / ("index.html" if chemin.endswith("/") else "")
        if c in pages and c not in atteintes:
            erreurs.append(f"page orpheline (aucun lien depuis l'accueil) : {loc}")
    hub = DIST / "guides" / "index.html"
    if hub in pages:
        lies = {cible_de(hub, l) for l in pages[hub].liens}
        for g in sorted((DIST / "guides").rglob("index.html")):
            if g != hub and g.parent != DIST / "guides" / "reglages" and g not in redirections and g not in lies:
                erreurs.append(f"{g.relative_to(DIST)} : guide absent du hub /guides/")
    for e in erreurs:
        print("ERREUR", e)
    print(f"{len(pages)} pages vérifiées, {len(erreurs)} problème(s).")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
