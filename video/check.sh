#!/usr/bin/env bash
# Shows which video tools are ready. Exits non-zero if something required is missing.
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
R="$HOME/.video-tools/repos"; S="$HOME/.claude/skills"; PY="$HOME/.video-skill/bin/python"; bad=0
t() { local n="$1"; shift; if "$@" >/dev/null 2>&1; then echo "  ok    $n"; else echo "  MISS  $n"; bad=1; fi; }
t "1  Ghost Editor"      test -f "$S/ghost-editor/SKILL.md"
t "2  FFmpeg Skill"      python3 "$S/ffmpeg-skill/scripts/probe.py" --help
t "3  Claude Shorts"     test -d "$S/shorts/remotion/node_modules/remotion"
t "4  MotionClone (files only: needs Windows + a ChatGPT account)" test -f "$R/motionclone/README.md"
t "5  Motion Skills"     test -f "$S/explainer-video/SKILL.md"
t "6  yt-dlp"            "$HOME/.local/bin/yt-dlp" --version
t "7  Whisper"           "$PY" -c "import whisper, faster_whisper"
t "8  Three.js Skills"   test -f "$S/threejs-fundamentals/SKILL.md"
t "9  HyperFrames"       test -f "$S/hyperframes/SKILL.md"
t "10 Awesome list"      test -f "$R/awesome-list/data/skills.json"
t "10 Motion graphics (the repo shown on screen for #10)" test -f "$S/motion-broll/SKILL.md"
t "   Video editor"      test -d "$H/editor/node_modules/remotion"
t "   Word timing"       "$H/editor/bin/whisper.cpp/build/bin/whisper-cli" --help
t "   Speech model"      test -s "$H/editor/bin/whisper.cpp/models/ggml-base.en.bin"
t "   Face tracking"     "$PY" -c "import cv2, mediapipe; mediapipe.solutions.face_detection"
t "   Voiceover"         "$HOME/.venvs/tts/bin/python" -c "import kokoro_onnx, soundfile"
t "   ffmpeg"            ffmpeg -version
if [ -n "${GEMINI_API_KEY:-}" ] || grep -qs '^GEMINI_API_KEY=' "$S/ghost-editor/.env"; then echo "  ok    Gemini key"
else echo "  opt   No Gemini key: Ghost Editor skips its B-roll check (free key: https://aistudio.google.com/apikey)"; fi
[ $bad = 0 ] && echo "All set." || echo "Run: bash video/setup.sh"
exit $bad
