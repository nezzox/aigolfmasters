#!/usr/bin/env bash
# Private browser and test-room servers. Neither binds to the LAN.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
node_bin="${AGM_NODE_BIN:-node}"
preview_port="${AGM_PREVIEW_PORT:-8849}"
mp_port="${AGM_MP_PORT:-8850}"
AGM_HOST=127.0.0.1 AGM_PORT="$mp_port" AGM_ALLOWED_ORIGINS="http://127.0.0.1:$preview_port" "$node_bin" server/index.mjs &
api=$!
python3 -m http.server "$preview_port" --bind 127.0.0.1 &
web=$!
trap 'kill "$api" "$web" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
echo "AI Golf Masters Preview: http://127.0.0.1:$preview_port/?mpPort=$mp_port"
wait -n "$api" "$web"
