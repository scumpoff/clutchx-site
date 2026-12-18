#!/bin/bash
# Publie le dossier site/ du dépôt clutchx sur le dépôt public scumpoff/clutchx-site.
# GitHub Actions y génère le site et le met en ligne sur GitHub Pages (1 à 2 minutes).
#   ./publier.sh "message du commit"
# Le dossier est recopié tel quel (rsync) : par sécurité, le script refuse de publier si site/
# contient des modifications non commitées ou des fichiers non suivis (git status). Publier depuis
# une copie propre de main. Variables :
#   PUBLIER_ESSAI=1  essai à blanc : montre ce qui changerait sur le dépôt public, n'envoie rien ;
#   PUBLIER_FORCE=1  publie quand même un dossier site/ modifié (à éviter ; utilisé par l'essai à
#                    blanc de la publication, où site/versions.json est modifié sans être commité).
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
DEPOT="https://github.com/scumpoff/clutchx-site.git"
# gh du Mac ; sous GitHub Actions, celui du serveur (jeton dans GH_TOKEN).
GH="${GH:-$HOME/.local/bin/gh}"
[[ -x "$GH" ]] || GH="$(command -v gh)"
MSG="${1:-Mise à jour du site}"

cd "$ICI"
# __pycache__ est de toute façon exclu de la recopie (rsync ci-dessous).
if ! ETAT="$(git status --porcelain --untracked-files=all -- . ':(exclude)*__pycache__/*' 2>&1)"; then
  echo "Refusé : impossible de lire l'état git de site/ ($ETAT)." >&2
  exit 2
fi
if [[ -n "$ETAT" && -z "${PUBLIER_FORCE:-}" ]]; then
  echo "Refusé : site/ contient des modifications non commitées ou des fichiers non suivis :" >&2
  echo "$ETAT" | head -n 20 >&2
  echo "Commite-les (ou annule-les), ou publie depuis une copie propre de main." >&2
  echo "Pour publier quand même ce dossier tel quel : PUBLIER_FORCE=1 ./site/publier.sh \"…\"" >&2
  exit 3
fi
python3 build.py
python3 outils/verifier.py
python3 outils/redirections.py

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git -c credential.helper= -c credential.helper="!$GH auth git-credential" clone -q "$DEPOT" "$TMP/depot"
rsync -a --delete \
  --exclude '.git/' --exclude 'dist/' --exclude '.DS_Store' --exclude '__pycache__/' \
  --exclude 'LISEZMOI.md' \
  "$ICI/" "$TMP/depot/"
cd "$TMP/depot"
git add -A
if git diff --cached --quiet; then
  echo "Rien à publier : le dépôt public est déjà à jour."
  exit 0
fi
if [[ -n "${PUBLIER_ESSAI:-}" ]]; then   # essai à blanc : montre ce qui changerait, n'envoie rien
  echo "Essai : $(git diff --cached --name-only | wc -l | tr -d ' ') fichier(s) changeraient sur le dépôt public :"
  git diff --cached --stat | tail -n 15
  exit 0
fi
git -c user.name="Elias" -c user.email="scumpoff@users.noreply.github.com" commit -q -m "$MSG"
git -c credential.helper= -c credential.helper="!$GH auth git-credential" push -q origin HEAD:main
echo "Publié. Suivi : https://github.com/scumpoff/clutchx-site/actions"
cd "$ICI"
python3 outils/indexnow.py || true
