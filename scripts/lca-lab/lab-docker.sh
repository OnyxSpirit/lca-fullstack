#!/usr/bin/env bash
set -euo pipefail

# Every Docker operation in this laboratory must pass this guard.
socket=/run/user/1001/docker.sock
expected_id=53cd447e-a901-4cd9-9172-be957e10831e
expected_root=/srv/lca-codex-lab/.local/share/docker

fail() { printf 'Laboratoire Docker refusé : %s\n' "$1" >&2; exit 70; }
[[ -S "$socket" ]] || fail 'socket Rootless absent'
[[ "$(readlink -f "$socket")" == "$socket" ]] || fail 'socket redirigé'
[[ "$(stat -c %u "$socket")" == 1001 ]] || fail 'propriétaire du socket inattendu'

docker_cmd=(env -u DOCKER_CONTEXT docker --host "unix://$socket")
id="$("${docker_cmd[@]}" info --format '{{.ID}}')" || fail 'démon inaccessible'
root="$("${docker_cmd[@]}" info --format '{{.DockerRootDir}}')" || fail 'stockage inaccessible'
security="$("${docker_cmd[@]}" info --format '{{json .SecurityOptions}}')" || fail 'mode de sécurité inaccessible'
[[ "$id" == "$expected_id" ]] || fail 'identité du démon inattendue'
[[ "$root" == "$expected_root" ]] || fail 'répertoire de stockage inattendu'
[[ "$security" == *'"name=rootless"'* ]] || fail 'démon non Rootless'

exec "${docker_cmd[@]}" "$@"
