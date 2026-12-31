#!/usr/bin/env bash
# bash study.sh original.mp4 outdir      everything needed to copy a video, in three small pictures and a few lines of text
set -euo pipefail
v=$1; o=$2; mkdir -p "$o"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v")
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -of csv=p=0 "$v" | sed "s/\$/, $d seconds/"
fps=$(awk -v d="$d" 'BEGIN{print 40/d}')
ffmpeg -v error -y -i "$v" -vf "fps=$fps,scale=320:-2,tile=8x5" -frames:v 1 "$o/overview.png" &
ffmpeg -v error -y -i "$v" -filter_complex "showwavespic=s=1200x120" -frames:v 1 "$o/sound.png" 2>/dev/null || true &
echo "Big changes at (seconds):"
ffmpeg -hide_banner -i "$v" -vf "select='gt(scene,0.12)',showinfo" -an -f null - 2>&1 | grep -o 'pts_time:[0-9.]*' | cut -d: -f2 | tr '\n' ' ' || true
echo; wait
echo "Look at $o/overview.png first: 40 moments, left to right, $(awk -v d="$d" 'BEGIN{printf "%.2f", d/40}') s apart."
echo "Full frame:       ffmpeg -ss TIME -i VIDEO -frames:v 1 frame.png"
echo "Fast action:      ffmpeg -ss TIME -t 2.4 -i VIDEO -vf fps=10,scale=320:-2,tile=8x3 -frames:v 1 action.png"
