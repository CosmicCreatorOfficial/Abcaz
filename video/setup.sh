#!/usr/bin/env bash
# Installs the video tools in repos.txt, plus yt-dlp and Whisper. Safe to run again.
#   bash video/setup.sh            everything
#   bash video/setup.sh --no-media skip Ghost Editor's sound effects, music and emoji
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPOS="$HOME/.video-tools/repos"
SKILLS="$HOME/.claude/skills"
VENV="$HOME/.video-skill"      # Claude Shorts looks for this exact path
BIN="$HOME/.local/bin"
mkdir -p "$REPOS" "$SKILLS" "$BIN" "$HOME/.venvs"
export PATH="$BIN:$PATH"

say() { printf '\n== %s\n' "$1"; }
trim() { local s="$1"; s="${s#"${s%%[![:space:]]*}"}"; printf '%s' "${s%"${s##*[![:space:]]}"}"; }
link() { # link <target> <path>: never replaces a real folder
  if [ -e "$2" ] && [ ! -L "$2" ]; then echo "  kept $2 (already there, not a link)"
  else ln -sfn "$1" "$2"; fi
}
whole() { # whole <repo folder> <skill path>: the repo is the skill. Ghost Editor skips a check when its path is a link, so the real folder goes in the skills folder.
  if [ -L "$1" ]; then return 0; fi
  if [ -e "$2" ] && [ ! -L "$2" ]; then echo "  kept $2 (already there, not a link)"; return 0; fi
  rm -f "$2"; mv "$1" "$2"; ln -s "$2" "$1"
}

say "Checking basics"
missing=""
for c in git curl node npm ffmpeg ffprobe jq uv; do command -v "$c" >/dev/null || missing="$missing $c"; done
if [ -n "$missing" ]; then
  echo "Missing:$missing"
  echo "On a Mac: brew install git node ffmpeg jq uv"
  echo "On Ubuntu: sudo apt install git nodejs npm ffmpeg jq, then see https://docs.astral.sh/uv/"
  exit 1
fi

say "Downloading repos"
while IFS='|' read -r name repo sha only skills; do
  name="$(trim "$name")"; case "$name" in ''|\#*) continue;; esac
  repo="$(trim "$repo")"; sha="$(trim "$sha")"; only="$(trim "$only")"; skills="$(trim "$skills")"
  dir="$REPOS/$name"
  if [ "$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)" != "$sha" ]; then
    [ -d "$dir/.git" ] || git init -q "$dir"
    git -C "$dir" remote get-url origin >/dev/null 2>&1 || git -C "$dir" remote add origin "https://github.com/$repo"
    [ "$only" = "-" ] || git -C "$dir" sparse-checkout set "$only"
    GIT_LFS_SKIP_SMUDGE=1 git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$sha" </dev/null
    GIT_LFS_SKIP_SMUDGE=1 git -C "$dir" -c advice.detachedHead=false checkout -q "$sha" </dev/null
  fi
  case "$skills" in
    -) ;;
    .) whole "$dir" "$SKILLS/$name" ;;
    *) for s in "$dir/$skills"/*/; do s="${s%/}"; [ -f "$s/SKILL.md" ] && link "$s" "$SKILLS/$(basename "$s")"; done ;;
  esac
  echo "  ok $name"
done < "$HERE/repos.txt"

say "Python tools (yt-dlp, Whisper, face tracking)"
[ -x "$VENV/bin/python" ] || uv venv -q --seed --python 3.12 "$VENV"
if [ "$(uname -s)" = Linux ] && ! command -v nvidia-smi >/dev/null; then
  uv pip install -q --python "$VENV/bin/python" --index-url https://download.pytorch.org/whl/cpu torch torchvision
fi
uv pip install -q --python "$VENV/bin/python" -r "$HERE/requirements.txt"
link "$VENV" "$HOME/.venvs/media"   # Ghost Editor looks here
for t in yt-dlp whisper; do link "$VENV/bin/$t" "$BIN/$t"; done

say "Face models for Ghost Editor"
face() { # face <name> <sha256> <url>: Ghost Editor gets these from GitHub, which cloud sessions block; these are OpenCV's own copies
  local f="$SKILLS/ghost-editor/library/models/$1"
  if [ -s "$f" ]; then return 0; fi
  mkdir -p "$(dirname "$f")"
  curl -fsSL --retry 3 -o "$f.part" "$3" || true
  if "$VENV/bin/python" -c 'import hashlib,sys; sys.exit(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest() != sys.argv[2])' "$f.part" "$2" 2>/dev/null
  then mv "$f.part" "$f"; else rm -f "$f.part"; echo "  $1 did not download; run setup.sh again to retry"; fi
}
face face_detection_yunet_2023mar.onnx 8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4 https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx
face face_recognition_sface_2021dec.onnx 0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79 https://huggingface.co/opencv/face_recognition_sface/resolve/main/face_recognition_sface_2021dec.onnx

say "Voiceover (Kokoro, runs on this computer)"
TTS="$HOME/.venvs/tts"         # separate: it needs a newer numpy than the face tracker allows
[ -x "$TTS/bin/python" ] || uv venv -q --python 3.12 "$TTS"
uv pip install -q --python "$TTS/bin/python" kokoro-onnx soundfile

say "Caption renderer for Claude Shorts"
(cd "$REPOS/shorts/remotion" && npm ci --silent --no-audit --no-fund </dev/null)

if [ "${1:-}" != "--no-media" ]; then
  say "Free sound effects, music and emoji for Ghost Editor"
  restore() { "$VENV/bin/python" "$REPOS/ghost-editor/scripts/library_restore.py" --licensed-only "$1" </dev/null >"$HOME/.video-tools/media$1.log" 2>&1; }
  restore --music-only & m=$!
  restore --sfx-only & s=$!
  # Emoji are optional and need the GitHub API, which cloud sessions block. Skip them there instead of retrying for minutes.
  if curl -fsS -o /dev/null -m 10 https://api.github.com/repos/microsoft/fluentui-emoji-animated 2>/dev/null; then
    restore --emoji-only || echo "  some emoji did not download"
  else echo "  skipped animated emoji (GitHub API not reachable here); plain emoji are used instead"; fi
  wait $m || echo "  some music did not download; run setup.sh again to retry"
  wait $s || echo "  some sound effects did not download; run setup.sh again to retry"
fi

say "Done. Check it with: bash video/check.sh"
