#!/bin/bash
# Publie le dossier site/ du dépôt clutchx sur le dépôt public scumpoff/clutchx-site.
# GitHub Actions y génère le site et le met en ligne sur GitHub Pages (1 à 2 minutes).
#   ./publier.sh "message du commit"
# Le dossier est recopié tel quel (rsync) : par sécurité, le script refuse de publier si site/
# contient des modifications non commitées ou des fichiers non suivis (git status), des fichiers que
# git ignore (.env, certificat… : ils partiraient sur le dépôt public) ou s'il diffère de la branche
# main du dépôt clutchx sur GitHub (copie en retard, autre branche). Publier depuis une copie propre et
# à jour de main. Variables :
#   PUBLIER_ESSAI=1  essai à blanc : montre ce qui changerait sur le dépôt public, n'envoie rien ;
#   PUBLIER_FORCE=1  publie quand même un dossier site/ modifié ou différent de main (à éviter ; utilisé
#                    par l'essai à blanc de la publication, où site/versions.json est modifié sans être
#                    commité). Les fichiers ignorés par git et les secrets restent refusés.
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
# git status ne montre pas les fichiers ignorés, mais rsync les recopierait : refusés, même avec PUBLIER_FORCE.
IGNORES="$(git ls-files --others --ignored --exclude-standard -- . | grep -vE '^dist/|(^|/)__pycache__/|(^|/)\.DS_Store$' || true)"
if [[ -n "$IGNORES" ]]; then
  echo "Refusé : site/ contient des fichiers que git ignore et qui partiraient sur le dépôt public :" >&2
  echo "$IGNORES" | head -n 20 >&2
  echo "Sors-les de site/, puis relance." >&2
  exit 3
fi
# Copie en retard ou autre branche : elle remettrait un ancien site en ligne sans aucun conflit.
if [[ -z "${PUBLIER_FORCE:-}" && -z "${PUBLIER_ESSAI:-}" ]]; then
  if ! git -c credential.helper= -c credential.helper="!$GH auth git-credential" fetch -q origin main; then
    echo "Refusé : impossible de lire la branche main sur GitHub, donc de savoir si cette copie est à jour." >&2
    exit 4
  fi
  if ! git diff --quiet FETCH_HEAD -- .; then
    echo "Refusé : site/ diffère de la branche main sur GitHub ($(git diff --name-only FETCH_HEAD -- . | wc -l | tr -d ' ') fichier(s))." >&2
    echo "Cette copie est en retard, ou sur une autre branche : la publier remettrait un ancien site en ligne." >&2
    echo "Publie depuis une copie à jour de main (docs/PRET-A-DEPLOYER.md, section 5, étape 3)." >&2
    exit 4
  fi
fi
python3 build.py
python3 outils/verifier.py
python3 outils/redirections.py

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git -c credential.helper= -c credential.helper="!$GH auth git-credential" clone -q --depth 1 "$DEPOT" "$TMP/depot"
rsync -a --delete \
  --exclude '.git/' --exclude 'dist/' --exclude '.DS_Store' --exclude '__pycache__/' \
  --exclude 'LISEZMOI.md' \
  "$ICI/" "$TMP/depot/"
# Ce qui ne part pas en ligne (build.py) ne va pas non plus sur le dépôt public : anciennes démos (même liste que
# build.py › HORS_LIGNE) et vidéos d'une app qui n'existe plus. Effacés après la recopie : une exclusion de rsync
# protégerait de --delete les copies déjà publiées.
for ancien in demo-v2 essayer/v2 essayer/app.html essayer/demo.js essayer/demo.css essayer/donnees.json essayer/captures; do
  rm -rf "$TMP/depot/static/$ancien"
done
rm -f "$TMP"/depot/media/showroom-*
cd "$TMP/depot"
# Dernier garde-fou, sur ce qui va vraiment partir : aucun fichier de clé, aucun jeton (seuls les noms sont affichés).
SUSPECTS="$({ find . -path ./.git -prune -o -type f \( -name '.env*' -o -name '*.pfx' -o -name '*.p12' -o -name '*.pem' -o -name '*.key' -o -name '*.snk' \) -print
  grep -rIlE --exclude-dir=.git --exclude=publier.sh \
    -e 'sb_secret_|service_role|eyJhbGciOi|gh[pousr]_[A-Za-z0-9]{20}|github_pat_|re_[A-Za-z0-9]{6,}_[A-Za-z0-9]{10}' \
    -e 'polar_(oat|pat|whs)_|whsec_|api/webhooks/[0-9]+/|BEGIN [A-Z ]*PRIVATE KEY' . || true; } | sort -u)"
if [[ -n "$SUSPECTS" ]]; then
  echo "Refusé : ces fichiers ressemblent à un secret, le dépôt du site est public :" >&2
  echo "$SUSPECTS" | head -n 20 >&2
  exit 5
fi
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
