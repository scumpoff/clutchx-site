#!/usr/bin/env python3
"""Signale les pages du site à Bing, Yandex, Seznam… via IndexNow (sans compte).

La clé est le fichier static/<clé>.txt (32 caractères hexadécimaux), publié à la racine du site.
Appelé par publier.sh après chaque publication ; à la main : python3 outils/indexnow.py
Attend (jusqu'à 3 min) que la clé soit en ligne, puis envoie toutes les adresses du sitemap.
Ne fait rien si le site n'est pas indexable ou n'a pas de domaine perso (CNAME).
"""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent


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
    for _ in range(18):
        try:
            if urllib.request.urlopen(url_cle, timeout=10).read().decode().strip() == cle:
                break
        except Exception:
            pass
        time.sleep(10)
    else:
        print(f"IndexNow : la clé {url_cle} n'est pas encore en ligne, rien envoyé (relancer plus tard).")
        return 0
    sitemap = (ICI / "dist" / "sitemap.xml").read_text(encoding="utf-8")
    urls = re.findall(r"<loc>([^<]+)</loc>", sitemap)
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
