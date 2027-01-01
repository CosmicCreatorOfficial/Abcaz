# How the scan measures, and how far to trust it

## Method
1. The on-device face mesh gives 478 points with depth. `geometry.js` fits them to a reference head, turns the head to face
   front in 3D and sets the cheekbone width to 1.
2. Camera distance is estimated from face width and iris size (assumed focal length: 0.75 of the long side of the frame).
   Selfie stretch is then mostly removed. Real lenses differ, so the face is also measured as if the lens were 25% shorter
   and 33% longer, and a shape that flips between them cannot be high confidence.
   Photos that record their lens are treated the same way. Others cannot be: the scan asks whether it was a selfie
   (corrected from 45 cm) or not. Unanswered, it assumes 60 cm, adds a `perspective` issue and stays at low confidence.
3. The mesh's top point is not the hairline: on 622 clean faces the real hairline sits 0.21 cheekbone widths above it.
   `hairline.js` reads it from hair segmentation across nine columns of the forehead. A fringe, hat, bald or receding head
   falls back to an estimate from brow, mesh top and chin (90 percent of errors within about 0.07), marked `estimated`.
   Patchy readings above the line (cloth, thin crowns) lower its confidence, so the person is asked to check it.
4. A camera scan combines 40 gated frames (median, then a trimmed mean). Turned frames add chin position and a small
   say on the jaw angle.
5. `classify.js`: length, forehead, jaw width, jaw angle and chin width, seven prototypes, five weights. Linear scores, so a longer
   face can never become more round (tested).

Landmarks: cheekbones 234/454, jaw corner 172/397, forehead 54/284, chin sides 176/400, chin 152. Checked by eye on 48
overlays. Typical values here: length 1.40, forehead 0.86, jaw 0.79, jaw angle 134 degrees. These are
mesh measures, narrower in range than tape measurements quoted in style guides.

## Agreement with human labels
710 labelled portraits (five classes), split 408 to tune and 302 held out. Near-identical faces were kept on one side.
Label-free averages (the reference head, the hairline estimate) used all the images; prototypes and weights used the tuning half only.

| Held out, 302 | Now | Before the fairness fix | By chance |
|---|---|---|---|
| Top 1, all seven shapes allowed | 52% | 52% | 20% |
| Top 2, all seven shapes allowed | 74% | 74% | 40% |
| Top 1, only the five labelled shapes | 55% | 54% | 20% |

Tuning half: 53% and 76% (54% and 77% before). By stated confidence on the held-out half: high 74% top 1 and 91% top 2
(82 faces), medium 54% and 77% (102), low 34% and 59% (118).

| Label \ result | oval | round | square | oblong | heart | diamond | triangle |
|---|---|---|---|---|---|---|---|
| oval | 28 | 6 | 1 | 12 | 19 | 2 | 1 |
| round | 11 | 26 | 8 | 1 | 7 | 4 | 0 |
| square | 12 | 10 | 48 | 1 | 1 | 2 | 1 |
| oblong | 4 | 0 | 4 | 33 | 2 | 1 | 3 |
| heart | 19 | 4 | 2 | 4 | 21 | 2 | 2 |

The labels are one unknown person's opinion. Of 31 groups of faces whose key points agree within 0.8 percent, 12 carry
different labels, so no honest geometric method gets near 100%. An eight-input regression without the prototype
structure reached 59% in cross-validation against 57% for the first version of this one, so the limit is the labels and the mesh, not the formula.

A greyscale 190 by 250 version of the same collection scored 32% top 1 and 54% top 2 (328 faces). Its images look squeezed to one
size, which destroys face length. Do not feed the scanner pictures with altered proportions.

## Skin tone
Attack testing found `heart` given far more often to dark-skinned faces. Share of faces read as heart:

| Set | Before | Now |
|---|---|---|
| Synthetic women, lighter tones (185) | 4% | 5% |
| Synthetic women, darkest tones (120) | 31% | 17% |
| Synthetic men, lighter / darkest (192 / 137) | 0% / 4% | 0% / 0% |
| FairFace women, Black / others (22 / 210) | 27% / 12% | 18% / 12% |
| FairFace men, Black / others (28 / 184) | 21% / 7% | 0% / 7% |

Cause: not the hairline and not darkness. Darkening the same faces to 30% or 15% moved the jaw angle by less than 0.2
degrees. In both sets and both sexes the darker group had a longer and broader chin (0.5 to 1 standard deviation), which
raises the jaw angle, and the heart prototype used that angle without asking for a narrow chin. Now heart and diamond need
a narrow chin, and a heart with a fuller chin than average is never high confidence. Skin tone is not an input. A gap remains
for women, partly from a wider forehead reading. The labelled faces we tuned on are mostly light-skinned, and the FairFace
groups are small.

## Distance
36 portraits re-projected to a closer camera and scanned again, against the original portrait:

| Photo without a recorded lens | Length error | Read as oblong (11 truly are) | High confidence and contradicting the original |
|---|---|---|---|
| 45 cm, before (no correction) | +9% | 31 | 14 of 25 |
| 45 cm, answered "selfie" | +1% | 12 | 0 of 7 |
| 60 cm, answered "selfie" | -1% | 8 | 0 of 4 |
| 45 cm, not answered | +4% | 21 | none, always low |
| 45 cm, wrongly answered "someone else" | +9% | 27 | 10 of 23 |
| Portrait, wrongly answered "selfie" | -6% | 1 | 1 of 8 |

So the answer matters. Iris size could hint at the distance, but it varies between people and groups about as much as the effect
itself, so it is not used to second-guess the answer. Camera scans with the lens wrong by 25 to 33%: 0 of 57 high-confidence results contradicted
the original.

## Repeatability
36 faces, each altered and scanned again. Difference from the original, median / 90th percentile:

| Change | Length | Forehead | Jaw | Same shape |
|---|---|---|---|---|
| Half size | 0.4 / 0.8% | 0.3 / 1.1% | 0.1 / 0.4% | 36 of 36 |
| Rotated 10 degrees | 0.5 / 1.8% | 0.4 / 1.4% | 0.3 / 1.1% | 32 |
| JPEG quality 30 | 0.4 / 0.9% | 0.4 / 1.4% | 0.4 / 0.7% | 32 |
| Brightness 60% | 0.5 / 1.1% | 0.4 / 1.1% | 0.3 / 0.7% | 34 |
| Brightness 30% | 0.6 / 1.4% | 0.5 / 1.5% | 0.5 / 1.3% | 32 |
| Brightness 140% | 0.4 / 1.2% | 0.4 / 1.4% | 0.3 / 1.0% | 33 |
| Mirrored | 0.7 / 2.2% | 1.0 / 2.7% | 0.5 / 1.3% | 30 |
| Heavy blur (flagged or gated) | 2.0 / 4.2% | 1.2 / 2.8% | 1.2 / 2.3% | 20 |

Of 26 first scans with medium or high confidence, 22 to 26 kept their shape in every row except heavy blur (18). The
other flips are faces between two shapes, which the scan reports as low confidence.

Two camera scans of the same synthetic video agree within 0.8%. Camera against the source photo (5 faces): length within 4%,
forehead 3%, jaw 3%, same top shape on all 5.

A laughing mouth drops the jaw. Of 90 synthetic people photographed laughing, 0 now get a high-confidence answer.
An open mouth limits confidence and says so.

Turns and distance (36 portraits re-projected in 3D and scanned again): a 15 degree nod changes length by about 1%.
These use the mesh's own
depth, so they show consistency rather than truth. On real photos, length changes by 0.1% per 10 degrees of turn.

## Known limits
- No one was measured with callipers. These are agreement and repeatability figures, not true error.
- The labelled sets show women only, mostly press photos, and the same people recur, possibly on both sides of the split. On 165 public-domain official portraits
  (106 men, 59 women) results spread over all the common shapes, but there are no labels to score.
- No labelled diamond or triangle faces exist, so those two follow the textbook definition. Diamond is rarely given, because
  the mesh is conservative about forehead width (long hair hides the temples, so it cannot be read from the hair).
- Diamond and triangle never reach high confidence.
- Oval is the middle of the range and the softest call; it never reaches high confidence.
- Beards are not detected. The mesh follows the beard, so the person has to say so; the jaw then counts for a third.
- Real focal lengths vary, so distance can be 25 to 33% off. Not tested on real phone selfies.
- A cap, kippah, hijab or headscarf can be read as hair. On synthetic faces 62 of 70 got a "detected" line, now 21 with
  normal confidence (95% of bare heads keep it). Turbans always fall back to the estimate. Check the line.
- Turns were tested on synthetic video only. Chin position is relative to the average of the same mesh.

## Sources and licences
Images were used for geometry only, never to identify anyone, and none are in this repository. Only the averages and
coefficients above were kept.
- `codernotme/face_shape` (tagged MIT) and `bkprocovid19/face_shape` (no licence; `nfzmhn/face_shape` is the same file).
  Both look like copies of one older public collection of celebrity press photos. The uploader is unlikely to hold
  rights to the photos, so treat the tag as unreliable and do not redistribute the images.
- `Matchewmau/faceshape7` was empty.
- Used only to look for weaknesses: FairFace and `willalexm/synthetic-identity-faces`, both marked CC BY 4.0.
- Official portraits: `unitedstates/images`, public domain.
