# QC report: freezeline-launch-16x9.mp4

- width: 1920
- height: 1080
- fps: 60.0
- vcodec: h264
- pix_fmt: yuv420p
- color_transfer: None
- acodec: aac
- duration: 60.0
- size_mb: 30.3
- bitrate_mbps: 4.0
- integrated_lufs: -13.9
- true_peak_dbtp: -1.4
- frozen_stretches: [[3.87, 1.22], [10.53, 1.47], [19.03, 1.5], [32.33, 1.77]]
- longest_static_stretch_s: 45.35
- visual_changes_per_10s: 1.8
- loop_similarity: 0.938

## Issues
- [error] resolution 1920x1080, expected 1080x1920
- [error] black frames at 0.00s
- [warn] no motion for 1.22s from 3.87s: fine for a still card only if text animates
- [warn] no motion for 1.47s from 10.53s: fine for a still card only if text animates
- [warn] no motion for 1.5s from 19.03s: fine for a still card only if text animates
- [warn] no motion for 1.77s from 32.33s: fine for a still card only if text animates
- [warn] 45.4s with no strong visual change from 14.7s: add a punch-in, B-roll, text pop or angle change

Now look at qc_sheet.jpg and safe_zones.jpg before deciding.
