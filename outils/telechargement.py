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
    regles.json           les règles à distance signées, si le site en a (voir plus bas)

Règles à distance (coupure d'urgence d'un réglage chez tous les clients) : déposer le fichier signé par
scripts/regles/regles.sh dans site/regles.json et publier le site. Il part même sans version publiée ou sans
jeton. Mais si l'installeur échoue (jeton expiré, stockage illisible, manifeste en écart), rien n'est mis en
ligne, règles comprises, pour ne jamais retirer l'installeur du site : renouveler DIST_LECTURE ou corriger la
release d'après le message d'erreur, puis relancer la mise en ligne. Avant de le servir, sa signature est vérifiée avec
config.json › regles_cle_publique (la même clé que ReglesDistantes.ClePublique dans l'app) et son numéro doit
être au moins celui déjà en ligne, sinon les apps l'ignoreraient. En cas d'écart, le script échoue.

Avant de servir quoi que ce soit, le manifeste est contrôlé : même version que la release, SHA-256
du MSI téléchargé, adresse officielle, et SHA-256 du kit de réparation quand le manifeste le donne
(kit_sha256, absent des versions plus anciennes). En cas d'écart, le script échoue et le site n'est pas remis
en ligne (l'ancien reste servi) : jamais un manifeste qui désigne un autre fichier.

Jeton : GH_TOKEN (secret DIST_LECTURE du dépôt du site : contenu du stockage en lecture seule).
Tant qu'aucune version n'est publiée (versions.json), le site part sans /telechargement/ et la page
Télécharger affiche « première version en préparation ». Dès qu'une version est publiée et non retirée,
l'absence de jeton ou de release est une erreur : l'ancien site reste en ligne, avec son installeur.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
MSI, MANIFESTE, INFOS = "ClutchX-Setup.msi", "clutchx-version.json", "infos.json"
# Seul stockage admis : config.json ne peut pas faire servir l'installeur d'un autre dépôt.
STOCKAGE = "scumpoff/clutchx-dist"
REGLES = "regles.json"           # nom demandé par l'app (ReglesDistantes.Fichier)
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


def controler_kit(manifeste: dict, sha_kit: str | None) -> list:
    """Écarts entre le manifeste et le kit de réparation (sha_kit : None si le kit manque dans la release)."""
    attendu = str(manifeste.get("kit_sha256") or "").lower()
    if not attendu:
        return []   # version publiée avant ce contrôle : rien à comparer
    if sha_kit is None:
        return [f"{KIT} annoncé par le manifeste mais absent de la release"]
    return [] if sha_kit.lower() == attendu else [f"SHA-256 du manifeste différent de celui de {KIT}"]


def version_publiee() -> str:
    """Version publiée la plus récente du journal (versions.json), sans les versions retirées ; vide s'il n'y en a pas."""
    f = RACINE / "versions.json"
    versions = json.loads(f.read_text(encoding="utf-8")).get("versions", []) if f.exists() else []
    vues = [str(v["version"]) for v in versions if not v.get("retiree")]
    return max(vues, key=lambda v: tuple(int(x) for x in v.split(".")), default="")


def infos(manifeste: dict, release: dict, taille: int, sha_msi: str, kit: dict | None = None) -> dict:
    return {
        "version": str(manifeste["version"]),
        "tag": str(release.get("tagName") or f"v{manifeste['version']}"),
        "publiee_le": str(release.get("publishedAt") or ""),
        "taille": taille,
        "sha256": sha_msi,
        "obligatoire": bool(manifeste.get("mandatory")),
        "notes": str(manifeste.get("notes") or ""),
        "notes_en": str(manifeste.get("notes_en") or ""),
        **(kit or {}),   # kit_taille et kit_sha256, pour la page du kit de réparation
    }


def gh(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["gh", *args], capture_output=True, text=True)


def lire_regles(texte: str) -> dict:
    """Contenu lisible d'une liste signée {regles, signature}, ou ValueError."""
    try:
        contenu = json.loads(base64.b64decode(json.loads(texte)["regles"], validate=True))
        if contenu["pour"] != "clutchx-regles" or type(contenu["numero"]) is not int or contenu["numero"] < 1:
            raise ValueError("« pour » ou « numero » inattendu")
        return contenu
    except (KeyError, TypeError, ValueError) as e:
        raise ValueError(f"liste illisible : {e}") from e


def signature_valide(texte: str, cle: str) -> bool:
    """Même contrôle que l'app : ECDSA P-256 et SHA-256, clé publique SPKI en base64."""
    doc = json.loads(texte)
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        try:
            (d / "r").write_bytes(base64.b64decode(doc["regles"], validate=True))
            (d / "s").write_bytes(base64.b64decode(doc["signature"], validate=True))
        except (KeyError, TypeError, ValueError):
            return False
        (d / "cle.pem").write_text(f"-----BEGIN PUBLIC KEY-----\n{cle}\n-----END PUBLIC KEY-----\n", encoding="ascii")
        return subprocess.run(["openssl", "dgst", "-sha256", "-verify", str(d / "cle.pem"), "-signature", str(d / "s"), str(d / "r")],
                              capture_output=True).returncode == 0


def regles_en_ligne(base_url: str) -> str | None:
    """Liste servie en ce moment, None s'il n'y en a pas. OSError si le site ne répond pas."""
    try:
        with urllib.request.urlopen(base_url.rstrip("/") + "/telechargement/" + REGLES, timeout=20) as r:
            return r.read(64 * 1024).decode("utf-8")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def publier_regles(cfg: dict, sortie: Path) -> int:
    source = RACINE / REGLES
    if not source.exists():
        print("::notice::pas de regles.json : aucune règle à distance en ligne")
        return 0
    cle = str(cfg.get("regles_cle_publique") or "")
    if not cle:
        print("::error::regles.json présent mais config.json sans regles_cle_publique : signature invérifiable")
        return 1
    texte = source.read_text(encoding="utf-8")
    try:
        numero = lire_regles(texte)["numero"]
    except ValueError as e:
        print(f"::error::regles.json : {e}")
        return 1
    if not signature_valide(texte, cle):
        print("::error::regles.json : signature refusée (mauvaise clé, ou liste changée après la signature)")
        return 1
    try:
        servie = regles_en_ligne(cfg["base_url"])
        if servie is not None:
            avant = lire_regles(servie)["numero"]
            if numero < avant or (numero == avant and json.loads(servie)["regles"] != json.loads(texte)["regles"]):
                print(f"::error::regles.json : numéro {numero}, déjà {avant} en ligne ; les apps ignoreraient cette liste, monte le numéro")
                return 1
    except (OSError, ValueError) as e:   # site injoignable : une coupure urgente part quand même
        print(f"::warning::regles.json en ligne non comparé : {str(e)[:200]}")
    sortie.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, sortie / REGLES)
    print(f"telechargement/{REGLES} : liste n° {numero}, signature conforme")
    return 0


def main() -> int:
    cfg = json.loads((RACINE / "config.json").read_text(encoding="utf-8"))
    sortie = RACINE / "dist" / "telechargement"
    if sortie.exists():
        shutil.rmtree(sortie)
    return installeur(cfg, sortie) or publier_regles(cfg, sortie)


def installeur(cfg: dict, sortie: Path) -> int:
    depot, base_url = cfg.get("stockage_versions", ""), cfg["base_url"]
    # Une version est publiée : le site ne doit pas partir sans elle (acheteurs sans installeur, apps sans mise à jour).
    publiee = version_publiee()
    if not depot and publiee:
        print(f"::error::config.json sans stockage_versions alors que la version {publiee} est publiée : site non remis en ligne")
        return 1
    if not depot:
        print("::notice::config.json sans stockage_versions : site sans /telechargement/")
        return 0
    if depot != STOCKAGE:
        print(f"::error::stockage_versions inattendu : {depot!r} (seul {STOCKAGE} est admis)")
        return 1
    if not os.environ.get("GH_TOKEN") and publiee:
        print(f"::error::secret DIST_LECTURE absent alors que la version {publiee} est publiée : site non remis en ligne")
        return 1
    if not os.environ.get("GH_TOKEN"):
        print("::warning::secret DIST_LECTURE absent : le site part sans installeur ni manifeste de mise à jour")
        return 0

    vue = gh("release", "view", "-R", depot, "--json", "tagName,publishedAt,isDraft,isPrerelease")
    if vue.returncode != 0:
        if "release not found" in (vue.stderr or "").lower() and publiee:
            print(f"::error::aucune version dans {depot} alors que la version {publiee} est publiée : site non remis en ligne")
            return 1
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
        kit = Path(tmp) / KIT
        sha_kit = sha256(kit) if kit.exists() else None
        erreurs = controler(manifeste, tag.lstrip("vV"), sha, base_url) + controler_kit(manifeste, sha_kit)
        if erreurs:
            for e in erreurs:
                print(f"::error::{tag} : {e}")
            return 1
        (sortie / str(manifeste["version"])).mkdir(parents=True)
        shutil.copy2(msi, sortie / MSI)
        shutil.copy2(msi, sortie / str(manifeste["version"]) / MSI)
        shutil.copy2(man, sortie / MANIFESTE)
        infos_kit = None
        if sha_kit:
            shutil.copy2(kit, sortie / KIT)
            infos_kit = {"kit_taille": kit.stat().st_size, "kit_sha256": sha_kit}
        else:
            print(f"::warning::{tag} sans {KIT} : le bouton du kit de réparation mènera à une page absente")
        (sortie / INFOS).write_text(json.dumps(infos(manifeste, release, msi.stat().st_size, sha, infos_kit),
                                               ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"telechargement/ : ClutchX {manifeste['version']} ({(sortie / MSI).stat().st_size / 1048576:.1f} Mo), "
          f"SHA-256 {sha[:12]}…, manifeste conforme")
    return 0


if __name__ == "__main__":
    sys.exit(main())
