#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab_root=/srv/lca-codex-lab/workspace/lca-fullstack
expected_uid=1001

test "$(id -u lca-codex-lab)" = "$expected_uid" || { echo 'Utilisateur du laboratoire inattendu' >&2; exit 70; }
test -d "$lab_root" || { echo 'Copie du projet absente' >&2; exit 70; }
bash "$script_dir/lab-docker.sh" info --format 'Démon={{.ID}} Stockage={{.DockerRootDir}} Sécurité={{json .SecurityOptions}}'
printf 'Espace utilisable : '
df -h --output=avail "$lab_root" | tail -n 1 | xargs
printf 'Images du laboratoire :\n'
bash "$script_dir/lab-docker.sh" images --format '  {{.Repository}}:{{.Tag}} {{.Size}}'
printf 'Conteneurs du laboratoire :\n'
bash "$script_dir/lab-docker.sh" ps -a --format '  {{.Names}} {{.Status}}'
