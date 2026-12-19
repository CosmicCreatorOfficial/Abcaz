# QC report: freezeline-launch-9x16.mp4

- width: 1080
- height: 1920
- fps: 30.0
- vcodec: h264
- pix_fmt: yuv420p
- color_transfer: None
- acodec: aac
- duration: 60.0
- size_mb: 25.2
- bitrate_mbps: 3.4
- integrated_lufs: -13.9
- true_peak_dbtp: -1.4
- frozen_stretches: [[3.63, 1.7], [9.77, 2.23], [19.0, 1.33], [32.1, 1.7], [48.53, 1.23], [57.0, 2.33]]
- longest_static_stretch_s: 45.07
- visual_changes_per_10s: 2.3
- loop_similarity: 0.947

## Issues
- [warn] no motion for 1.7s from 3.63s: fine for a still card only if text animates
- [warn] no motion for 2.23s from 9.77s: fine for a still card only if text animates
- [warn] no motion for 1.33s from 19.0s: fine for a still card only if text animates
- [warn] no motion for 1.7s from 32.1s: fine for a still card only if text animates
- [warn] no motion for 1.23s from 48.53s: fine for a still card only if text animates
- [warn] no motion for 2.33s from 57.0s: fine for a still card only if text animates
- [warn] 45.1s with no strong visual change from 14.9s: add a punch-in, B-roll, text pop or angle change

Now look at qc_sheet.jpg and safe_zones.jpg before deciding.
