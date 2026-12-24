# Run `source video/env.sh` before using the video tools, so they find each other.
export PATH="$HOME/.local/bin:$PATH"
export MEDIA_PY="$HOME/.video-skill/bin/python"        # Ghost Editor: face tracking, images
export WHISPER="$HOME/.local/bin/whisper"              # Ghost Editor: transcription
export HYPERFRAMES_PYTHON="$HOME/.venvs/tts/bin/python" # HyperFrames: voiceover
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
hf() { node "$HOME/.claude/skills/hyperframes/scripts/plugin-cli.mjs" "$@"; }
