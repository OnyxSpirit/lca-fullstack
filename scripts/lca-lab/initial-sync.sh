#!/usr/bin/env bash
set -euo pipefail

source_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
target_root=/srv/lca-codex-lab/workspace/lca-fullstack
staging_root="${target_root}.initializing"

[[ -d /srv/lca-codex-lab/workspace ]] || { echo 'Répertoire du laboratoire absent' >&2; exit 70; }
[[ ! -e "$target_root" ]] || { echo 'Copie du laboratoire déjà présente ; synchronisation initiale refusée' >&2; exit 70; }
mkdir -p "$staging_root"

rsync -a --no-owner --no-group --no-links \
  --exclude='.git/' --exclude='.agents/' --exclude='.aws/' --exclude='.codex/' \
  --exclude='node_modules/' --exclude='dist/' --exclude='.env' --exclude='.env.*' \
  --exclude='*.pem' --exclude='*.key' --exclude='*.p12' --exclude='*.pfx' \
  --exclude='*.crt' --exclude='*.sql.gz' --exclude='*.dump' \
  --exclude='profil-chromium-*/' --exclude='uploads/' --exclude='tmp/' \
  "$source_root/AGENTS.md" "$source_root/README.md" "$source_root/DEPLOYMENT.md" \
  "$source_root/.node-version" "$source_root/.nvmrc" \
  "$source_root"/docker-compose*.yml \
  "$source_root/backend-node" "$source_root/frontend" "$source_root/deploy" "$source_root/docs" "$source_root/scripts" \
  "$staging_root/"

setfacl -R -m u:lca-codex-lab:rwx "$staging_root"
find "$staging_root" -type d -exec setfacl -m d:u:lca-codex-lab:rwx {} +
mv "$staging_root" "$target_root"
printf 'Copie initiale créée : %s\n' "$target_root"
