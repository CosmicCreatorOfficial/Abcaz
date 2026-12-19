#!/usr/bin/env bash
# Master out/mix.wav to -14 LUFS integrated / -1 dBTP (two-pass loudnorm, linear)
# and mux it onto a silent render.
#   ./master.sh out/freezeline-launch-16x9-silent.mp4 out/freezeline-launch-16x9.mp4
set -euo pipefail
cd "$(dirname "$0")"
VIDEO=${1:-out/freezeline-launch-16x9-silent.mp4}
OUT=${2:-out/freezeline-launch-16x9.mp4}
MIX=out/mix.wav
[ -f "$MIX" ] || python3 mix.py "$MIX"

# 1) bring the mix up toward -14 LUFS with a soft brickwall at -1.5 dBFS so the
#    final loudnorm pass can stay linear (no pumping)
I0=$(ffmpeg -hide_banner -nostats -i "$MIX" -af ebur128 -f null - 2>&1 | grep -A3 "Integrated loudness" | grep " I:" | awk '{print $2}')
GAIN=$(python3 -c "print(round(-14.6 - ($I0), 2))")
ffmpeg -hide_banner -loglevel error -y -i "$MIX" -af "volume=${GAIN}dB,alimiter=limit=0.84:attack=4:release=90:level=disabled" -c:a pcm_s24le out/pre.wav
MIX=out/pre.wav
# 2) two-pass loudnorm, linear
M=$(ffmpeg -hide_banner -nostats -i "$MIX" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
get() { echo "$M" | python3 -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
LN="loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true"
ffmpeg -hide_banner -loglevel error -y -i "$MIX" -af "$LN,aresample=48000" -c:a pcm_s16le out/master.wav
ffmpeg -hide_banner -loglevel error -y -i "$VIDEO" -i out/master.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
echo "muxed $OUT"
ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary:" | grep -E "I:|LRA:|Peak:"
