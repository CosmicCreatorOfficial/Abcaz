# Reading a face and a head

Contents: 1 In the chair · 2 Measuring by hand · 3 Mirror method for a client at home · 4 Turning hand measurements into a shape · 5 Reading photos · 6 Reading a Cutline scan · 7 The head under the hair

## 1. In the chair

The reading starts before the client sits down. Watch them walk in: how they wear the hair today, which side they push it to, whether they touch it. A hand that keeps flattening the crown is telling you about a cowlick.

Then, in this order:

1. **Dry, unstyled, standing.** Look from two metres, front and both sides. You want the whole silhouette, and up close you only see details. Notice posture, neck length, shoulders. Hair is worn on a whole person.
2. **Ask, and keep your hands still.** "What do you like about it now? What drives you mad? What is the worst haircut you ever had?" The third one is the most useful question in the trade.
3. **Hands on, dry.** Feel the skull with flat fingers from the nape up: the bump at the back (occipital bone), flat spots, dents, scars. Find the ridge at the side where the head starts to curve in toward the top (parietal ridge).
4. **Push the hair back off the face.** Read the hairline, the temples and the outline. Look at it with the face relaxed and the mouth closed, because a smile widens the cheeks and jaw.
5. **Wet it.** Comb everything straight back, then shake it or push it forward gently. Watch where it splits. That is the natural part, and the crown swirl shows itself now.
6. **Side view.** Chin, nose, forehead and the back of the head. Most guides stop at the front, and most bad haircuts are bad from the side.

Say what you see in neutral words as you go. Silence during a close look makes people think you have found something wrong.

## 2. Measuring by hand

Four measures decide the shape. Hair pinned back, head level, eyes forward.

| Measure | From | To |
|---|---|---|
| Length | middle of the hairline | lowest point of the chin |
| Forehead | temple to temple, at the widest point, about halfway between brows and hairline | |
| Cheekbones | widest point, just below the outer corners of the eyes | |
| Jaw | corner to corner, where the jaw turns below the ears | |

Measure straight across with callipers, or hold a comb level in front of the face and mark the two edges with your thumbs. A soft tape wrapped round the face follows the curve and reads too wide, which turns half the world into a round shape. Measure twice; if the two readings differ by more than half a centimetre, take a third.

**Where the hairline has moved**, take length from where it is now, because that is what people see, and note where it used to be. Raise the brows: the line where forehead skin stops wrinkling is close to the original hairline. If the length has changed a lot, treat this as a hairline plan first and a shape plan second.

**With a beard**, feel for the jaw corner through it. If you cannot see or feel it, the jaw width is a guess, and say so.

Then read the quality of the line: trace the jaw from the ear to the chin with a finger. A finger that stops at a corner means angular. One that keeps sliding means soft. This separates round from square more reliably than any width.

## 3. Mirror method for a client at home

Two minutes, no tools: tie or hold hair back, stand square to the mirror at arm's length, close one eye, and trace the outline of the face on the glass with a dry-erase marker or a bar of soap. Keep the head still. Step back and measure the drawing: length, widest point, temples, jaw. Only ratios count, so the smaller size in the mirror does not matter.

## 4. Turning hand measurements into a shape

This section is for callipers, a comb or the mirror drawing. **Never put Cutline scan numbers through it.** A scan reads a different scale: its jaw and forehead points lie further in than your thumbs do, and its numbers vary much less from person to person. See section 6.

Work in cheekbone widths, so cheekbones are always 1. Divide the rest by it.

- **Length under about 1.25**: short outline. Soft jaw line: round. Clear corner and a wide jaw: square.
- **Length about 1.3 to 1.5**: the middle. Widths decide: gentle taper, oval. Forehead leads and the chin is slim, heart. Cheekbones clearly lead and both ends are narrow, diamond. Jaw as wide as the cheekbones or wider with narrow temples, triangle. Corners and straight sides, square.
- **Length over about 1.5**: oblong, unless one width stands out strongly, in which case name both.

Averages reported for adult faces put the cheekbone width at roughly 70 to 75 percent of the face height, so about 1.35 to 1.4 is ordinary, and a great many people are "oval or near it". The borders above are working conventions. Nobody's face changes category at 1.50, so near a border give both names.

**Thirds** add the detail: hairline to brow, brow to base of nose, base of nose to chin. A tall top third is an argument for a fringe. A tall bottom third is an argument for a moustache or for width low down, and against a long beard. Uneven thirds are normal.

## 5. Reading photos

Before you read anything, check the picture:

- **Distance.** An arm's length selfie enlarges the nose and makes the sides of the face fall away, so the face looks longer and narrower than it is. Best is a photo from 2 metres or more, zoomed in, lens at eye height.
- **Tilt and turn.** Chin down widens the forehead, chin up widens the jaw. If you can see much more of one ear than the other, the head is turned.
- **Expression.** Smiling widens and shortens.
- **Hair over the temples, a fringe, a hat, a beard.** Anything hidden is an estimate.
- **Light from one side** invents or hides a jaw line.

Two or three photos are far better than one. Ask for front, side and back of the head if the client can manage it. Say which ones you used. If a photo is poor, give a cautious read, call the confidence low, and offer cuts that suit both likely shapes. Describe only what matters to the haircut, and never say who the person is or what group you think they belong to.

## 6. Reading a Cutline scan

`node scripts/styles.mjs --scan file.json` prints the essentials. The fields, and how a barber uses them:

- `measures`: widths and `faceLength` in cheekbone widths. `jawAngleDeg`: smaller is squarer. `jawCurve`: 0 angular, 1 fully round. `thirds`: upper, middle, lower, adding up to 1.
- `chinProjection`: only from a side turn. About -1 set back, 0 neutral, 1 strong, and `null` if no turn was captured. Use it for beard length at the chin. Say "a bit of length at the chin evens the profile" and nothing stronger.
- `asymmetry`: everybody has some. Use it privately to choose the side of a part or a sweep, and never report it as a fault.
- `spread`: how much the numbers moved between frames. Large spread for `jawWidth` means distrust the jaw. It is `null` for a single photo, which means unknown and not zero.
- `hairline.source`: `detected`, `adjusted` (the person placed it, so trust it) or `estimated` (a guess, so the length and the top third are guesses too).
- `quality.score` and `issues`: pose, light, blur, expression, distance, beard, hairline. Repeat any issue that touches your advice.
- `classification`: `primary`, `secondary`, `scores`, `confidence`, `reasons`.

**Scan numbers are their own scale.** Read them only as "more or less than typical for this scanner". Typical values are roughly length 1.40, forehead 0.86, jaw 0.79 and jaw angle 134 degrees, and the whole population sits close around those. So a scanned round face may read near 1.32, and a jaw of 0.83 is already a wide one, although by hand both numbers would mean something else. Exact values can shift when the scanner is tuned; `cutline/js/scan/ACCURACY.md` and `NORMS` in `cutline/js/scan/classify.js` are the current truth.

The shape itself comes from `classification.scores`, never from your own cut-offs on `measures`. Use the measures to explain and to fine-tune. On the labelled portraits it was tested on, the top shape matched one person's label about half the time and the top two about three quarters, so treat any label as a good opinion, and lean on the top two.

How to act on the classification:
- **High confidence**: one shape, speak plainly.
- **Medium, or a `secondary`**: blend. Prefer cuts with a fit of 1 or better on both.
- **Low**: say it is a best guess. Lead with hair and lifestyle, choose cuts that are safe on the top two or three shapes, and suggest one better scan (face a window, hair off the forehead, neutral mouth, phone at eye height).

If the client's own eyes or your hands disagree with the label, say so, look at the second shape, and pick cuts that suit both. The scan knows nothing about hair: texture, density, cowlicks, growth, scalp. Ask about those. A scan also cannot see the back of the head.

## 7. The head under the hair

Face shape gets the magazine articles. These decide whether the cut works.

- **Flat back of the head** (flat occipital area). Common, and more visible with short hair. Leave 1 to 2 cm of extra length over the flat part and taper tight underneath it, so the hair builds the curve. A high, tight fade there shows a wall. A low taper hides it.
- **Strong bump at the back.** Keep the fade below it or carry it smoothly over, and never stop a line on top of it. Cut slightly closer on the bump, since hair there stands off and looks darker.
- **Parietal ridge.** The corner of the head. Clippers over the ridge open up the top and leave a strip. Hair just under it that is left too long makes a shelf. Nearly every "my head looks square" or "like a mushroom" complaint lives here.
- **Crown.** One swirl or two, clockwise or the other way. Cut with the swirl, leave it longer (2 cm or more) or take it properly short. Halfway, 8 to 15 mm, is where it stands up like grass.
- **Front cowlick.** Use it for lift and let it set the direction of a quiff or sweep. It will split a straight fringe. A heavier, longer fringe or a textured one copes.
- **Nape growth.** Hair growing up or sideways at the nape will not lie flat in a tight taper. Leave it 1 to 2 cm or take it very close. Choose tapered over blocked: a square line grows out as a ledge in a week and shortens the neck.
- **Ears.** If they stand out and the client minds, leave 1.5 to 2 cm around them or cover the top. Skin above the ear shows more of it. If they do not mind, do not mention it.
- **Neck.** Long and slim: some length at the nape or a soft taper. Short or broad: clean, tapered nape, no squared line, no bob that sits on the collar.
- **Glasses.** Arms push hair out at the temple, and a full fringe plus thick frames crowds the brow. Try the cut with the glasses on, and keep bulk out of the spot where the arm sits.
- **Profile.** A strong nose or chin is easily balanced by some hair moving back or up at the front. A flat slick top makes profile features the whole story. Mention the cut, not the nose.
- **Head size.** Small head with big hair, or a tall person with a tight little cut: step back and judge the whole figure.
