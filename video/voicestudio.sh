#!/usr/bin/env bash
# VoiceStudio (https://github.com/debpalash/voicestudio): voice cloning on this computer, no account needed.
#   bash video/voicestudio.sh setup         install it plus two cloning engines (about 12 GB, 5 to 10 minutes)
#   bash video/voicestudio.sh start         start it; keep this running (it answers on this computer only)
#   bash video/voicestudio.sh cli <args>    its own commands, for example: cli voices list
# The two engines are listed as Apache-2.0. VoiceStudio's default model (OmniVoice) is non-commercial, so it is not used here.
# Never commit voice recordings or exported voices: this repo is public. Keep them in video/projects/, which git ignores.
set -euo pipefail
DIR="$HOME/.video-tools/voicestudio"; CLI="$HOME/.venvs/voicestudio-cli"; PIN=d1e6c8b264fbae6eaaebee5b95ed34f9247f4b23; URL=http://127.0.0.1:3900
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
vs() { "$CLI/bin/voicestudio" "$@"; }
up() { curl -sf -m 3 "$URL/health" >/dev/null; }
serve() { cd "$DIR"; export OMNIVOICE_MCP_OUTPUT_MODE=files OMNIVOICE_MCP_BASE_PATH="$HERE/projects"
  exec uv run --no-sync uvicorn main:app --app-dir backend --host 127.0.0.1 --port 3900; }
case "${1:-}" in
  setup)
    for c in git node bun uv ffmpeg curl; do command -v "$c" >/dev/null || { echo "Missing: $c"; exit 1; }; done
    if [ ! -d "$DIR/.git" ]; then
      git init -q "$DIR"; git -C "$DIR" remote add origin https://github.com/debpalash/voicestudio
    fi
    if [ "$(git -C "$DIR" rev-parse HEAD 2>/dev/null || true)" != "$PIN" ]; then
      GIT_LFS_SKIP_SMUDGE=1 git -C "$DIR" fetch -q --depth 1 origin "$PIN"
      GIT_LFS_SKIP_SMUDGE=1 git -C "$DIR" -c advice.detachedHead=false checkout -q "$PIN"
    fi
    (cd "$DIR" && bun run setup:api)
    [ -x "$CLI/bin/python" ] || uv venv -q --python 3.12 "$CLI"
    uv pip install -q --python "$CLI/bin/python" "$DIR/cli"
    mine=""
    if ! up; then ( serve ) >"$HOME/.video-tools/voicestudio.log" 2>&1 & mine=$!; trap 'kill $mine 2>/dev/null || true' EXIT
      for _ in $(seq 60); do up && break; sleep 2; done; fi
    up || { echo "VoiceStudio did not start. See ~/.video-tools/voicestudio.log"; exit 1; }
    for e in moss-tts-nano cosyvoice; do
      vs engines install --type tts "$e" >/dev/null || true
      for _ in $(seq 180); do
        s="$(curl -sf "$URL/engines/tts" | python3 -c "import json,sys; print(next(b['available'] for b in json.load(sys.stdin)['backends'] if b['id']=='$e'))")"
        [ "$s" = True ] && break; sleep 10
      done
      if [ "$s" = True ]; then echo "  ok $e"; else echo "  $e is not ready:"; vs engines progress --type tts "$e" | tail -5; exit 1; fi
    done
    echo "Done. Start it with: bash video/voicestudio.sh start" ;;
  start) if up; then echo "Already running at $URL"; else mkdir -p "$HERE/projects"; serve; fi ;;
  cli) shift; vs "$@" ;;
  *) sed -n '2,7p' "$0"; exit 2 ;;
esac
