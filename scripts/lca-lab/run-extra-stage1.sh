#!/usr/bin/env bash
set -euo pipefail
stage="${1:-extra-stage1}"
[[ "$stage" =~ ^extra-stage[1-9][0-9]*$ ]] || { echo "Nom de campagne invalide" >&2; exit 64; }
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab=/srv/lca-codex-lab/workspace/lca-fullstack
proof="$lab/.lab-proofs/$stage"
files="$lab/.lab-config/${stage}-files.txt"
env_file="$lab/.lab-config/${stage}.env"
[[ -f "$files" && -f "$env_file" ]] || { echo 'Configuration des tests supplémentaires absente' >&2; exit 70; }
mapfile -t tests < "$files"
for file in "${tests[@]}"; do [[ "$file" =~ ^test/[A-Za-z0-9._/-]+\.ts$ ]] || { echo "Chemin de test invalide : $file" >&2; exit 70; }; done
mkdir -p "$proof/runtime/ged" "$proof/runtime/uploads"
set +e
bash "$script_dir/lab-docker.sh" run --rm --name "lca-lab-$stage" --label lca.lab=qualification \
  --network lca-lab-qualification-net \
  --mount "type=bind,src=$lab/backend-node,dst=/backend-node" \
  --mount "type=bind,src=$lab/frontend,dst=/frontend,readonly" \
  --mount "type=bind,src=$lab/docs,dst=/docs,readonly" \
  --mount "type=bind,src=$lab,dst=/lab" --workdir /backend-node \
  --env-file "$env_file" \
  --env GED_STORAGE_DIR=/lab/.lab-proofs/$stage/runtime/ged \
  --env UPLOAD_DIR=/lab/.lab-proofs/$stage/runtime/uploads \
  --env DATABASE_ROOT=/backend-node/database \
  --memory=3g --cpus=2 lca-lab-node-test:22 \
  node --experimental-test-module-mocks --import tsx --test --test-concurrency=1 "${tests[@]}" \
  > "$proof/tests.log" 2>&1
code=$?
set -e
tail -n 15 "$proof/tests.log"
exit "$code"
