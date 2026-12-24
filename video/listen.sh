#!/usr/bin/env bash
# Hears a raw recording one stretch of speech at a time, so false starts and repeated takes stay separate.
#   bash video/listen.sh <project folder> [language]     needs <project>/assets/talk.mp4 (Ghost Editor's prep.sh)
# Writes build/vad.json, build/islands.json, build/words.whisper.json and build/face.json, then prints every take.
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
S="$HOME/.claude/skills/ghost-editor/scripts"; P="$1"; L="${2:-en}"; mkdir -p "$P/build"
python3 "$S/face_track.py" "$P/assets/talk.mp4" --out "$P/build/face.json" >"$P/build/face.log" 2>&1 & f=$!
python3 "$S/vad_pauses.py" "$P/assets/talk.mp4" --onnx --out "$P/build/vad.json" >"$P/build/vad.log" 2>&1 || { cat "$P/build/vad.log"; exit 1; }
python3 "$S/islands_tx.py" "$P/assets/talk.mp4" --vad "$P/build/vad.json" --lang "$L" --out "$P/build/islands.json" >"$P/build/islands.log" 2>&1 || { tail -5 "$P/build/islands.log"; exit 1; }
wait $f || { echo "Face tracking failed:"; tail -5 "$P/build/face.log"; exit 1; }
python3 - "$P" "$L" <<'PY'
import json, sys
p, lang = sys.argv[1:]
isl = json.load(open(f"{p}/build/islands.json"))
seg = [{"id": i, "start": x["a"], "end": x["b"], "text": " " + x["text"],
        "words": [{"word": " " + w["w"], "start": w["a"], "end": w["b"], "probability": w["p"]} for w in x["words"]]}
       for i, x in enumerate(isl) if x["words"]]
json.dump({"text": "".join(s["text"] for s in seg), "segments": seg, "language": lang}, open(f"{p}/build/words.whisper.json", "w"), ensure_ascii=False)
for s in seg: print(f"{s['start']:7.2f} - {s['end']:7.2f} {s['text']}")
face = json.load(open(f"{p}/build/face.json"))
print(f"{len(seg)} stretches of speech, face data: {len(face.get('samples', face)) if isinstance(face, dict) else len(face)} samples")
PY
