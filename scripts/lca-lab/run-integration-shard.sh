#!/usr/bin/env bash
set -euo pipefail

shard="${1:?Index de partition requis}"
count="${2:-8}"
[[ "$shard" =~ ^[1-9][0-9]*$ && "$count" =~ ^[1-9][0-9]*$ && "$shard" -le "$count" ]] || { echo 'Partition invalide' >&2; exit 64; }
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab=/srv/lca-codex-lab/workspace/lca-fullstack
env_file="$lab/.lab-config/integrations.env"
proof="$lab/.lab-proofs/integrations-shard${shard}"
[[ -f "$env_file" && -d "$lab/backend-node/node_modules" && -d "$lab/frontend" ]] || { echo 'Laboratoire ou configuration manquants' >&2; exit 70; }
mkdir -p "$proof"
set +e
bash "$script_dir/lab-docker.sh" run --rm --name "lca-lab-integration-shard${shard}" \
  --label lca.lab=qualification --network lca-lab-qualification-net \
  --mount "type=bind,src=$lab/backend-node,dst=/backend-node" \
  --mount "type=bind,src=$lab/frontend,dst=/frontend,readonly" \
  --mount "type=bind,src=$lab/docs,dst=/docs,readonly" \
  --mount "type=bind,src=$lab,dst=/lab" --workdir /backend-node \
  --env-file "$env_file" --env "QUALIFICATION_PROOF_ROOT=/lab/.lab-proofs/integrations-shard${shard}" \
  --env "QUALIFICATION_SHARD_COUNT=$count" --env "QUALIFICATION_SHARD_INDEX=$shard" \
  --memory=3g --cpus=2 lca-lab-node-test:22 sh scripts/qualification-conditional-integrations.sh \
  > "$proof/driver.log" 2>&1
code=$?
set -e
if [[ -f "$proof/journaux/integrations-sans-wss.log" ]]; then tail -n 12 "$proof/journaux/integrations-sans-wss.log"; else tail -n 12 "$proof/driver.log"; fi
exit "$code"
