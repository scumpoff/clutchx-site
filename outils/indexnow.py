#!/usr/bin/env python3
"""Signale les pages du site à Bing, Yandex, Seznam… via IndexNow (sans compte).

La clé est le fichier static/<clé>.txt (32 caractères hexadécimaux), publié à la racine du site.
Appelé par publier.sh après chaque publication ; à la main : python3 outils/indexnow.py
Compare le plan du site généré à celui qui est encore en ligne : seules les adresses nouvelles, ou dont
la date (ligne « updated: » de la page) a changé, sont signalées. Attend d'abord (jusqu'à 5 min) que le
nouveau plan soit en ligne, sinon les moteurs reliraient les anciennes pages.
    python3 outils/indexnow.py --tout    signale tout le plan du site, sans comparer
Ne fait rien si le site n'est pas indexable ou n'a pas de domaine perso (CNAME).
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent


def entrees(plan: str) -> dict:
    """{adresse: date de modification, vide si la page n'en a pas} d'un plan du site."""
    return dict(re.findall(r"<loc>([^<]+)</loc>\s*(?:<lastmod>([^<]*)</lastmod>)?", plan))


def a_signaler(nouveau: dict, en_ligne: dict) -> list:
    """Adresses nouvelles, ou dont la date a changé."""
    return [u for u, d in nouveau.items() if en_ligne.get(u) != d]


def lire(url: str) -> str:
    # ?t= : le plan reste jusqu'à 10 minutes en cache.
    with urllib.request.urlopen(f"{url}?t={int(time.time())}", timeout=10) as r:
        return r.read().decode("utf-8")


def plan_en_ligne(url: str) -> dict | None:
    """Plan du site en ligne ; vide s'il n'existe pas encore, None s'il est illisible."""
    try:
        return entrees(lire(url))
    except urllib.error.HTTPError as e:
        return {} if e.code == 404 else None
    except Exception:  # noqa: BLE001
        return None


def main() -> int:
    cfg = json.loads((ICI / "config.json").read_text(encoding="utf-8"))
    if not cfg.get("indexable", True) or not (ICI / "CNAME").exists():
        print("IndexNow : site non indexable ou sans domaine perso, rien envoyé.")
        return 0
    hote = (ICI / "CNAME").read_text().strip()
    cles = [p for p in (ICI / "static").glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", p.stem)]
    if not cles:
        print("IndexNow : pas de fichier clé dans static/, rien envoyé.")
        return 0
    cle = cles[0].stem
    url_cle = f"https://{hote}/{cle}.txt"
    nouveau = entrees((ICI / "dist" / "sitemap.xml").read_text(encoding="utf-8"))
    url_plan = f"https://{hote}/sitemap.xml"
    if "--tout" in sys.argv[1:]:
        urls = list(nouveau)
    else:
        ancien = plan_en_ligne(url_plan)   # juste après l'envoi, c'est encore celui d'avant
        if ancien is None:
            print("IndexNow : plan du site en ligne illisible, rien envoyé (relancer plus tard avec --tout).")
            return 0
        urls = a_signaler(nouveau, ancien)
        if not urls:
            print("IndexNow : aucune page nouvelle ni nouvelle date, rien à signaler.")
            return 0
    for _ in range(30):
        try:
            if plan_en_ligne(url_plan) == nouveau and lire(url_cle).strip() == cle:
                break
        except Exception:  # noqa: BLE001
            pass
        time.sleep(10)
    else:
        print("IndexNow : le nouveau plan du site n'est pas encore en ligne, rien envoyé (relancer plus tard avec --tout).")
        return 0
    corps = json.dumps({"host": hote, "key": cle, "keyLocation": url_cle, "urlList": urls}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=corps, method="POST",
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        r = urllib.request.urlopen(req, timeout=20)
        print(f"IndexNow : {len(urls)} adresses signalées (réponse {r.status}).")
    except urllib.error.HTTPError as e:
        print(f"IndexNow : refus {e.code} {e.read()[:200]!r}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
