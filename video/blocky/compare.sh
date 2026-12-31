#!/usr/bin/env bash
# bash compare.sh original.mp4 copy.mp4 out      out.png (same moments, original on top) and out.mp4 (side by side), plus a likeness score
set -euo pipefail
a=$1; b=$2; o=$3; d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$b")
f="scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2,setsar=1"; fps=$(awk -v d="$d" 'BEGIN{print 12/d}')
ffmpeg -v error -y -i "$a" -i "$b" -filter_complex "[0:v]fps=$fps,$f[x];[1:v]fps=$fps,$f[y];[x][y]vstack,tile=4x3" -frames:v 1 "$o.png" &
ffmpeg -v error -y -i "$a" -i "$b" -filter_complex "[0:v]fps=30,$f[x];[1:v]fps=30,$f[y];[x][y]hstack=shortest=1,format=yuv420p" -map 1:a? -c:v libx264 -crf 20 -c:a copy -movflags +faststart "$o.mp4" &
ffmpeg -hide_banner -i "$a" -i "$b" -filter_complex "[0:v]fps=30,$f[x];[1:v]fps=30,$f[y];[x][y]ssim" -an -f null - 2>&1 | grep -o 'All:[0-9.]*' | sed 's/All:/Likeness (SSIM, 1 = identical): /' &
wait; echo "$o.png $o.mp4"
