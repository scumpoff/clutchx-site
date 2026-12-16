#!/bin/bash
# Publie le dossier site/ du dépôt Mako sur le dépôt public scumpoff/unlag-site.
# GitHub Actions y génère le site et le met en ligne sur GitHub Pages (1 à 2 minutes).
#   ./publier.sh "message du commit"
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
DEPOT="https://github.com/scumpoff/unlag-site.git"
# gh du Mac ; sous GitHub Actions, celui du serveur (jeton dans GH_TOKEN).
GH="${GH:-$HOME/.local/bin/gh}"
[[ -x "$GH" ]] || GH="$(command -v gh)"
MSG="${1:-Mise à jour du site}"

cd "$ICI"
python3 build.py
python3 outils/verifier.py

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
echo "Publié. Suivi : https://github.com/scumpoff/unlag-site/actions"
cd "$ICI"
python3 outils/indexnow.py || true
