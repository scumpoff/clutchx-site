#!/usr/bin/env python3
"""Recopie la dernière version de ClutchX dans le site, au moment de sa mise en ligne.

    python3 outils/telechargement.py            (après build.py, dans le workflow pages.yml)

La publication range chaque version dans un stockage privé (config.json › stockage_versions, des
releases GitHub). Le site en sert la dernière publiée, sous dist/telechargement/ :

    ClutchX-Setup.msi            l'installeur signé (bouton de la page Télécharger)
    <version>/ClutchX-Setup.msi  le même fichier, à l'adresse désignée par le manifeste (cache sans risque)
    clutchx-version.json         le manifeste lu par les apps installées (AppConfig.DistBaseUrl)
    infos.json            version, date, taille et notes, pour la page Télécharger et le bot Discord
    ClutchX-Reparation.exe  le kit de réparation, s'il est dans la release (bouton de la page du kit)

Avant de servir quoi que ce soit, le manifeste est contrôlé : même version que la release, SHA-256
du MSI téléchargé, adresse officielle. En cas d'écart, le script échoue et le site n'est pas remis
en ligne (l'ancien reste servi) : jamais un manifeste qui désigne un autre fichier.

Jeton : GH_TOKEN (secret DIST_LECTURE du dépôt du site : contenu du stockage en lecture seule).
Sans jeton, ou sans aucune version publiée, le site part sans /telechargement/ et la page
Télécharger affiche « première version en préparation ».
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
MSI, MANIFESTE, INFOS = "ClutchX-Setup.msi", "clutchx-version.json", "infos.json"
# Seul stockage admis : config.json ne peut pas faire servir l'installeur d'un autre dépôt.
STOCKAGE = "scumpoff/clutchx-dist"
KIT = "ClutchX-Reparation.exe"   # kit de réparation, facultatif (lien repair_url de config.json)
# Adresses officielles du MSI acceptées par l'app (AppConfig.OfficialDownloadPrefixes).
PREFIXES_OFFICIELS = (
    "https://clutchx.fr/telechargement/",
    "https://www.clutchx.fr/telechargement/",
)


def sha256(chemin: Path) -> str:
    h = hashlib.sha256()
    with open(chemin, "rb") as f:
        for bloc in iter(lambda: f.read(1 << 20), b""):
            h.update(bloc)
    return h.hexdigest()


def controler(manifeste: dict, version: str, sha_msi: str, base_url: str) -> list:
    """Écarts entre le manifeste et le MSI réellement servi (liste vide : tout est conforme)."""
    erreurs = []
    if str(manifeste.get("version", "")).strip() != version:
        erreurs.append(f"version du manifeste {manifeste.get('version')!r} ≠ release {version}")
    if str(manifeste.get("sha256", "")).lower() != sha_msi.lower():
        erreurs.append("SHA-256 du manifeste différent de celui du MSI")
    # Le manifeste désigne le MSI de SA version : <site>/telechargement/<version>/ClutchX-Setup.msi.
    url = str(manifeste.get("url", ""))
    attendue = base_url.rstrip("/") + f"/telechargement/{version}/" + MSI
    if url != attendue and not any(url == p + f"{version}/" + MSI for p in PREFIXES_OFFICIELS):
        erreurs.append(f"adresse du MSI inattendue : {url!r} (attendue : {attendue})")
    if not isinstance(manifeste.get("mandatory"), bool):
        erreurs.append("champ mandatory absent")
    return erreurs


def infos(manifeste: dict, release: dict, taille: int, sha_msi: str) -> dict:
    return {
        "version": str(manifeste["version"]),
        "tag": str(release.get("tagName") or f"v{manifeste['version']}"),
        "publiee_le": str(release.get("publishedAt") or ""),
        "taille": taille,
        "sha256": sha_msi,
        "obligatoire": bool(manifeste.get("mandatory")),
        "notes": str(manifeste.get("notes") or ""),
        "notes_en": str(manifeste.get("notes_en") or ""),
    }


def gh(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["gh", *args], capture_output=True, text=True)


def main() -> int:
    cfg = json.loads((RACINE / "config.json").read_text(encoding="utf-8"))
    depot, base_url = cfg.get("stockage_versions", ""), cfg["base_url"]
    sortie = RACINE / "dist" / "telechargement"
    if sortie.exists():
        shutil.rmtree(sortie)
    if not depot:
        print("::notice::config.json sans stockage_versions : site sans /telechargement/")
        return 0
    if depot != STOCKAGE:
        print(f"::error::stockage_versions inattendu : {depot!r} (seul {STOCKAGE} est admis)")
        return 1
    if not os.environ.get("GH_TOKEN"):
        print("::warning::secret DIST_LECTURE absent : le site part sans installeur ni manifeste de mise à jour")
        return 0

    vue = gh("release", "view", "-R", depot, "--json", "tagName,publishedAt,isDraft,isPrerelease")
    if vue.returncode != 0:
        if "release not found" in (vue.stderr or "").lower():
            print(f"::notice::aucune version publiée dans {depot} : page Télécharger « en préparation »")
            return 0
        print(f"::error::stockage {depot} illisible : {(vue.stderr or vue.stdout).strip()[:300]}")
        return 1
    release = json.loads(vue.stdout)
    tag = release["tagName"]

    with tempfile.TemporaryDirectory() as tmp:
        dl = gh("release", "download", tag, "-R", depot, "-p", MSI, "-p", MANIFESTE, "-p", KIT, "-D", tmp, "--clobber")
        if dl.returncode != 0:
            print(f"::error::téléchargement de {tag} impossible : {(dl.stderr or dl.stdout).strip()[:300]}")
            return 1
        msi, man = Path(tmp) / MSI, Path(tmp) / MANIFESTE
        if not msi.exists() or not man.exists():
            print(f"::error::{tag} incomplète dans {depot} (il faut {MSI} et {MANIFESTE})")
            return 1
        manifeste = json.loads(man.read_text(encoding="utf-8-sig"))
        sha = sha256(msi)
        erreurs = controler(manifeste, tag.lstrip("vV"), sha, base_url)
        if erreurs:
            for e in erreurs:
                print(f"::error::{tag} : {e}")
            return 1
        (sortie / str(manifeste["version"])).mkdir(parents=True)
        shutil.copy2(msi, sortie / MSI)
        shutil.copy2(msi, sortie / str(manifeste["version"]) / MSI)
        shutil.copy2(man, sortie / MANIFESTE)
        kit = Path(tmp) / KIT
        if kit.exists():
            shutil.copy2(kit, sortie / KIT)
        else:
            print(f"::warning::{tag} sans {KIT} : le bouton du kit de réparation mènera à une page absente")
        (sortie / INFOS).write_text(json.dumps(infos(manifeste, release, msi.stat().st_size, sha),
                                               ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"telechargement/ : ClutchX {manifeste['version']} ({(sortie / MSI).stat().st_size / 1048576:.1f} Mo), "
          f"SHA-256 {sha[:12]}…, manifeste conforme")
    return 0


if __name__ == "__main__":
    sys.exit(main())
