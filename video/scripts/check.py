#!/usr/bin/env python3
"""Measures a script's pace and hooks. Usage: python3 video/scripts/check.py video/scripts/<slug>.md
It counts; it cannot tell you whether the script is funny."""
import pathlib, re, sys

OPEN, GROW, TURN, END = {2, 8, 9, 10, 15}, {4, 7, 11, 18, 19, 20}, {5, 12}, {2, 12, 14}
rows = []
for line in pathlib.Path(sys.argv[1]).read_text().splitlines():
    m = re.match(r"\|\s*([\d.]+)\s*[-–]\s*([\d.]+)\s*\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|", line)
    if m:
        said = re.sub(r"(^|\s)[A-Z][A-Z ]*:", " ", m[3])
        rows.append((float(m[1]), float(m[2]), len(re.findall(r"[\w’']+", said)), {int(h) for h in re.findall(r"H(\d+)", m[6])}))
if not rows:
    sys.exit("No shot rows found. Each needs: | 0.0-1.8 | voice | picture | sound | H2 |")
bad, total = [], rows[-1][1]
for a, b in zip(rows, rows[1:]):
    if abs(a[1] - b[0]) > .01:
        bad.append(f"{a[1]}: the next row starts at {b[0]}, so the times do not join up")
for s, e, n, h in rows:
    if e <= s: bad.append(f"{s}: ends before it starts")
    elif e - s > 3: bad.append(f"{s}: one shot for {e - s:.1f} s (3 at most)")
    elif n / (e - s) > 6: bad.append(f"{s}: {n} words in {e - s:.1f} s is too fast to say")
    if not n and e - s >= 1: bad.append(f"{s}: silent for {e - s:.1f} s (under 1)")
    for x in h:
        if not 1 <= x <= 20: bad.append(f"{s}: there is no H{x}")
words, used = sum(r[2] for r in rows), set().union(*(r[3] for r in rows))
wps, quiet = words / total, sum(1 for r in rows if not r[2])
if not 3.5 <= wps <= 4.8: bad.append(f"pace is {wps:.1f} words a second (aim for 3.5 to 4.8)")
if quiet > 2: bad.append(f"{quiet} silent shots (2 at most)")
if total / len(rows) > 2: bad.append(f"a new shot only every {total / len(rows):.1f} s (2 at most)")
marks = [0] + [s for s, _, _, h in rows if h] + [total]
for a, b in zip(marks, marks[1:]):
    if b - a > 8: bad.append(f"{a}-{b}: no hook for {b - a:.0f} s")
if not 5 <= len(used) <= 10: bad.append(f"{len(used)} different hooks (use 5 to 10)")
part = lambda lo, hi: set().union(*(h for s, _, _, h in rows if lo * total <= s <= hi * total), set())
for name, want, got in (("opener in the first 3 s", OPEN, part(0, 3 / total)), ("something that grows", GROW, used), ("turn near the middle", TURN, part(.35, .7)), ("surprise at the end", END, part(.8, 1))):
    if not want & got: bad.append(f"no {name}: use one of " + ", ".join(f"H{h}" for h in sorted(want)))
print(f"{total:.0f} s, {len(rows)} shots, {words} words, {wps:.1f} words a second, hooks: " + ", ".join(f"H{h}" for h in sorted(used)))
print("\n".join("FIX " + b for b in bad) or "OK")
sys.exit(bool(bad))
