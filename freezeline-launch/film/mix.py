#!/usr/bin/env python3
"""Sound mix for the FreezeLine launch film (60.0 s, 48 kHz stereo).

Two layers, after huashu-design's audio-design-rules.md:
  * music bed: assets/audio/bgm-tech.mp3 from 18.0 s, so the track's drop
    (track 32.0 s) lands on film 14.0 s, the "Introducing" cut; 120 BPM, so bar
    lines fall on even film seconds. Low-passed so the SFX sit above it.
  * SFX: one cue per decisive visual beat, peak-normalised per cue,
    UI sounds high-passed at 800 Hz, impacts left full range.
Plus a synthesized wind bed under Act I (0-14 s).

Writes out/mix.wav (pre-master). Mastering to -14 LUFS / -1 dBTP is done by
ffmpeg loudnorm (two-pass) in master.sh.

  python3 mix.py [out.wav]
"""
import subprocess
import sys

import numpy as np
from scipy import signal

SR = 48000
DUR = 60.0
N = int(SR * DUR)
A = 'assets/audio/'


def load(f, ss=0.0, t=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(ss)] + (['-t', str(t)] if t else []) + \
          ['-i', A + f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def db(x):
    return 10 ** (np.asarray(x) / 20)


def filt(x, kind, f, order=2):
    sos = signal.butter(order, f / (SR / 2), btype=kind, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def bez(p1x, p1y, p2x, p2y):
    """Same cubic-bezier easing as the film's JS, for cue times."""
    def x_of(s): return 3 * (1 - s) ** 2 * s * p1x + 3 * (1 - s) * s * s * p2x + s ** 3
    def y_of(s): return 3 * (1 - s) ** 2 * s * p1y + 3 * (1 - s) * s * s * p2y + s ** 3

    def f(k):
        lo, hi = 0.0, 1.0
        for _ in range(40):
            m = (lo + hi) / 2
            if x_of(m) < k: lo = m
            else: hi = m
        return y_of((lo + hi) / 2)
    return f


def inv(fn, y):
    lo, hi = 0.0, 1.0
    for _ in range(40):
        m = (lo + hi) / 2
        if fn(m) < y: lo = m
        else: hi = m
    return (lo + hi) / 2


out = np.zeros((N, 2))
ts = np.arange(N) / SR

# ---------- music bed ----------
mus = load('bgm-tech.mp3', 18.0, DUR)[:N]
mus = np.pad(mus, ((0, N - len(mus)), (0, 0)))
mus = filt(mus, 'low', 4500)
mus *= db(-10) / np.max(np.abs(mus))          # bed peaks at -10 dBFS before automation
auto = [(0, 0), (8.8, 0), (9.05, -7), (11.8, -7), (12.3, 0),   # duck under the 1,300+ stat
        (45.6, 0), (46.2, -5), (49.6, -5), (50.0, 0), (60, 0)]  # breathe on the honest beat
g = db(np.interp(ts, [p[0] for p in auto], [p[1] for p in auto]))
g *= np.clip(ts / 1.5, 0, 1)                   # fade in 0-1.5 s
g *= np.clip((60.0 - ts) / 2.6, 0, 1)          # fade out 57.4-60 s
out += mus * g[:, None]

# ---------- wind bed (Act I) ----------
rng = np.random.default_rng(23)
spec = np.fft.rfft(rng.standard_normal((N, 2)), axis=0)
fr = np.fft.rfftfreq(N, 1 / SR)
spec *= (1 / np.sqrt(np.maximum(fr, 20)))[:, None]          # pink
wind = np.fft.irfft(spec, n=N, axis=0)
wind = filt(filt(wind, 'high', 140), 'low', 1300, order=4)
gust = 0.62 + 0.25 * np.sin(2 * np.pi * 0.13 * ts + 0.4) + 0.13 * np.sin(2 * np.pi * 0.37 * ts + 1.1)
wind *= gust[:, None]
wind *= db(-35) / np.sqrt(np.mean(wind[: int(14 * SR)] ** 2))
we = np.clip(ts / 1.2, 0, 1) * np.clip((14.3 - ts) / 1.6, 0, 1) * db(np.interp(ts, [0, 7.4, 8.4, 9.0, 12], [0, 0, 3, 0, -2]))
out += wind * we[:, None]

# ---------- SFX cues ----------
SCRUB = bez(.45, 0, .55, 1)
hour_ticks = [24.6 + 4.6 * inv(SCRUB, (i - 6.5) / 5) for i in range(7, 12)]

F = 1 / 60  # one frame at 60 fps
CUES = [  # (time s, file, peak dBFS, high-pass Hz or None, trim s or None)
    (1.0, 'ui_focus.mp3', -16, 800, None),                  # temperature card lands
    (5.5, 'progress_loading-tick.mp3', -18, 800, None),     # 4 AM -> 7 AM
    (6.5, 'progress_loading-tick.mp3', -18, 800, None),     # 7 AM -> 8 AM
    (7.5, 'progress_loading-tick.mp3', -17, 800, None),     # 8 AM -> 9 AM
    (9.0 + 2 * F, 'impact_drop-thud.mp3', -6, None, None),  # 1,300+
    (12.0 - 2 * F, 'transition_whoosh-fast.mp3', -12, 200, None),  # giant type
    (12.4, 'reels_riser_long.wav', -9, None, None),         # rises into the drop
    (14.0, 'impact_logo-reveal.mp3', -5, None, None),       # Introducing (music drop)
    (16.0, 'impact_brand-stamp.mp3', -10, None, None),       # FreezeLine wordmark
    (18.15, 'container_modal-open.mp3', -14, 800, None),    # Check a drive card
    (19.0, 'keyboard_type-fast.mp3', -16, 800, 1.05),       # typing "UB North"
    (21.0, 'ui_click.mp3', -9, 800, None),                  # Check for ice
    (21.9 - 2 * F, 'transition_whoosh.mp3', -13, 200, None),  # map plate in
] + [(t, 'ui_hover-subtle.mp3', -16, 800, None) for t in hour_ticks] + [  # hour scrubber
    (30.3, 'transition_slide-in.mp3', -13, 200, None),      # verdict panel
    (32.0, 'feedback_success-chime.mp3', -9, 800, None),    # Best time to leave: by 7 AM
    (34.0, 'feedback_notification-pop.mp3', -15, 800, None),
    (34.5, 'feedback_notification-pop.mp3', -15, 800, None),
    (35.0, 'feedback_notification-pop.mp3', -14, 800, None),
    (36.0 - 2 * F, 'transition_whoosh.mp3', -13, 200, None),  # phone
    (38.5, 'container_card-flip.mp3', -15, 800, None),      # next story chapter
    (41.25, 'ui_toggle-on.mp3', -13, 800, None),            # Drivers -> Plow crews
    (42.0, 'container_card-snap.mp3', -12, 800, None),      # treatment card
    (46.0, 'transition_dissolve.mp3', -15, 200, None),      # No account.
    (50.0 - 2 * F, 'transition_whoosh.mp3', -13, 200, None),  # floor plate
    (52.0 + 2 * F, 'reels_hit.wav', -5, None, None),        # See it coming.
    (55.0, 'impact_logo-reveal-v2.mp3', -6, None, None),    # end card
]

for t, f, peak, hp, trim in CUES:
    x = load(f)
    if trim:
        n = int(trim * SR)
        x = x[:n].copy()
        x[-int(.08 * SR):] *= np.linspace(1, 0, int(.08 * SR))[:, None]
    if hp:
        x = filt(x, 'high', hp)
    x *= db(peak) / (np.max(np.abs(x)) or 1)
    i = int(round(t * SR))
    j = min(N, i + len(x))
    out[i:j] += x[: j - i]

peak = np.max(np.abs(out))
print(f'pre-master peak {20 * np.log10(peak):.1f} dBFS, {len(CUES)} cues, hour ticks at',
      ', '.join(f'{t:.2f}' for t in hour_ticks))
if peak > db(-1):
    out *= db(-1) / peak
path = sys.argv[1] if len(sys.argv) > 1 else 'out/mix.wav'
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
import wave
with wave.open(path, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', path)
