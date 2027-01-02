// Draws the plants and the garden as static SVG strings.
//
// Everything is drawn in "plant units": the foot of a plant is 0,0, up is negative and a full-grown
// plant is at most FULL units tall and 2 * HALF wide. Light always comes from the upper left.
// The drawings use no ids at all, so any number of them can share a page.

// `color` is each plant's accent: at least 3:1 on the page's cream, and all six easy to tell apart.
export const PLANTS = {
  sunflower: { name: 'Sunflower', color: '#bd7d00' },
  tomato: { name: 'Tomato', color: '#d93f2a' },
  cherry: { name: 'Cherry tree', color: '#d6588a' },
  lavender: { name: 'Lavender', color: '#7a5cc4' },
  cactus: { name: 'Cactus', color: '#1c8a72' },
  oak: { name: 'Oak', color: '#6e4a2c' }
}

export const SOIL = 0.86

const FULL = 200
const HALF = 76

const clampCount = count => {
  const n = Math.floor(Number(count))
  return n > 0 ? Math.min(365, n) : 0
}

export const growth = count => Math.sqrt(clampCount(count) / 365)

export const stage = count => {
  const c = clampCount(count)
  return c < 1 ? 'Seed' : c < 7 ? 'Sprout' : c < 21 ? 'Seedling' : c < 60 ? 'Young plant'
    : c < 120 ? 'In bud' : c < 300 ? 'In bloom' : 'Full grown'
}

export const spot = (i, n) => {
  const many = Math.max(1, Math.floor(Number(n)) || 1)
  return (Math.max(0, Math.min(many - 1, Math.floor(Number(i)) || 0)) + 0.5) / many
}

// ---------------------------------------------------------------- numbers, colors and pens

const { PI, sin, cos, min, max, abs, hypot, atan2 } = Math
const clamp = (v, a = 0, b = 1) => min(b, max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const ease = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const f = n => String(Math.round(n * 10) / 10 || 0).replace(/^(-?)0\./, '$1.')
const rad = deg => deg * PI / 180

const random = seed => {
  let a = seed >>> 0
  return () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
const hash = text => {
  let h = 2166136261
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619)
  return h >>> 0
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lerp(v, y[i], t))) }

// Rewrites path data with relative coordinates, which takes about a third less room. It counts in
// tenths of a unit, so rounding never adds up.
const tight = d => {
  const parts = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)/gi)
  let x = 0, y = 0, sx = 0, sy = 0, last = '', out = ''
  const put = (cmd, nums) => {
    out += cmd === last || (cmd === 'l' && last === 'm') ? '' : cmd
    if (out[out.length - 1] !== cmd) out += nums[0] < 0 ? '' : ' '
    nums.forEach((n, i) => { const t = f(n / 10); out += i && t[0] !== '-' ? ' ' + t : t })
    last = cmd
  }
  for (let i = 0, cmd = ''; i < parts.length;) {
    if (/[a-z]/i.test(parts[i])) cmd = parts[i++]
    const low = cmd.toLowerCase(), size = { m: 2, l: 2, h: 1, v: 1, q: 4, c: 6, a: 7, z: 0 }[low], rel = cmd === low
    if (low === 'z') { out += 'z'; last = 'z'; x = sx; y = sy; continue }
    const n = parts.slice(i, i += size).map(v => Math.round(v * 10))
    const ox = rel ? 0 : x, oy = rel ? 0 : y
    if (low === 'h') { n[0] -= ox; x += n[0] } else if (low === 'v') { n[0] -= oy; y += n[0] } else {
      for (let k = low === 'a' ? 5 : 0; k < size; k += 2) { n[k] -= ox; n[k + 1] -= oy }
      x += n[size - 2]; y += n[size - 1]
    }
    if (low === 'm') { sx = x; sy = y; last = '' }
    put(low, n)
    if (low === 'm') cmd = rel ? 'l' : 'L'
  }
  return out
}

// A pen turns shapes into SVG. `tint` recolors everything for the hour of the day.
const makePen = (tint = c => c) => {
  const seen = new Map()
  const ink = c => { if (!seen.has(c)) seen.set(c, tint(c)); return seen.get(c) }
  return {
    ink,
    fill: (d, c, o) => d ? `<path d="${tight(d)}" fill="${ink(c)}"${o ? ` opacity="${o}"` : ''}/>` : '',
    line: (d, c, w, o) => d ? `<path d="${tight(d)}" fill="none" stroke="${ink(c)}" stroke-width="${f(w)}"${o ? ` opacity="${o}"` : ''}/>` : '',
    oval: (x, y, rx, ry, c) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${ink(c)}"/>`
  }
}

// ---------------------------------------------------------------- shapes, as path data

// A smooth curve through points.
const through = (pts, loop) => {
  const n = pts.length
  const at = i => loop ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]
  let d = ''
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`
  }
  return d
}
const open = pts => `M${f(pts[0][0])} ${f(pts[0][1])}${through(pts)}`
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0Z`

// Points moved sideways from a line of points: a tapering limb, or a strip of shade along one.
const offset = (pts, by) => pts.map((p, i) => {
  const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)]
  const l = hypot(b[0] - a[0], b[1] - a[1]) || 1
  const w = by(i / (pts.length - 1))
  return [p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w]
})
const limb = (pts, left, right) => {
  const a = offset(pts, t => -left(t)), b = offset(pts, right).reverse()
  return `M${f(a[0][0])} ${f(a[0][1])}${through(a)}L${f(b[0][0])} ${f(b[0][1])}${through(b)}Z`
}
const bezier = (p0, p1, p2, n = 5) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1), u = 1 - t
  return [0, 1].map(k => u * u * p0[k] + 2 * u * t * p1[k] + t * t * p2[k])
})

// A frame places leaf shapes: local x runs along the leaf, local y across it.
const frame = (x, y, angle) => {
  const c = cos(rad(angle)), s = sin(rad(angle))
  return (u, v) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`
}
// Which side of a leaf at this angle catches the light: -1 or 1.
const litSide = angle => -0.5 * sin(rad(angle)) + 0.85 * cos(rad(angle)) > 0 ? -1 : 1

// A leaf: the whole shape, and its lit half. `heart` widens the base, `bend` bows the midrib.
const leaf = (x, y, len, angle, wide, { bend = 0, heart = 0 } = {}) => {
  const p = frame(x, y, angle)
  const b = -bend * len, near = len * (0.2 - heart * 0.28), far = len * (0.7 - heart * 0.12)
  const s = litSide(angle)
  const out = `C${p(near, b * 0.7 + s * wide * (1 + heart * 0.35))} ${p(far, b + s * wide * (0.95 - heart * 0.2))} ${p(len, 0)}`
  const rib = `C${p(len * 0.7, b)} ${p(len * 0.3, b)} ${p(0, 0)}`
  const back = `C${p(far, b - s * wide * (0.95 - heart * 0.2))} ${p(near, b * 0.7 - s * wide * (1 + heart * 0.35))} ${p(0, 0)}`
  return { all: `M${p(0, 0)}${out}${back}Z`, lit: `M${p(0, 0)}${out}${rib}Z` }
}

// The same in fewer strokes, for small leaves that come in numbers.
const sliver = (x, y, len, angle, wide) => {
  const p = frame(x, y, angle), s = litSide(angle), out = `M${p(0, 0)}Q${p(len * 0.42, s * wide * 1.6)} ${p(len, 0)}`
  return { all: `${out}Q${p(len * 0.42, -s * wide * 1.6)} ${p(0, 0)}Z`, lit: `${out}Z` }
}

// A lobed oak leaf: narrow places along its edge, with a round lobe between each two.
const NARROW = [[0.06, 0.03], [0.3, 0.09], [0.55, 0.12], [0.8, 0.09], [1, 0]], LOBE = [0.22, 0.35, 0.34, 0.2]
const oakLeaf = (x, y, len, angle, bend = 0) => {
  const p = frame(x, y, angle), s = litSide(angle)
  const q = (u, v) => p(u * len, (v - bend * sin(u * PI)) * len)
  const way = side => LOBE.map((v, i) => `C${q(NARROW[i][0] + 0.03, side * v)} ${q(NARROW[i + 1][0] + 0.03, side * v)} ${q(NARROW[i + 1][0], side * NARROW[i + 1][1])}`).join('')
  const backWay = side => LOBE.map((v, i) => `C${q(NARROW[i + 1][0] + 0.03, side * v)} ${q(NARROW[i][0] + 0.03, side * v)} ${q(NARROW[i][0], side * NARROW[i][1])}`).reverse().join('')
  return {
    all: `M${p(0, 0)}L${q(0.06, s * 0.03)}${way(s)}${backWay(-s)}Z`,
    lit: `M${p(0, 0)}L${q(0.06, s * 0.03)}${way(s)}Q${p(len * 0.5, -1.6 * bend * len)} ${p(0, 0)}Z`
  }
}

// A leafy mass with a scalloped edge.
const puff = (x, y, rx, ry, bumps, rnd) => {
  const turn = rnd() * 6
  const pts = Array.from({ length: bumps }, (_, i) => {
    const a = turn + (i + (rnd() - 0.5) * 0.4) / bumps * 2 * PI, k = 0.94 + rnd() * 0.1
    return [x + cos(a) * rx * k, y + sin(a) * ry * k]
  })
  return `M${f(pts[0][0])} ${f(pts[0][1])}` + pts.map((a, i) => {
    const b = pts[(i + 1) % bumps], r = max(1, Math.round(hypot(b[0] - a[0], b[1] - a[1]) * 0.6))
    return `A${f(r)} ${f(r)} 0 0 1 ${f(b[0])} ${f(b[1])}`
  }).join('') + 'Z'
}

// A small five-petaled flower, as five dots to be drawn with a round pen as wide as `r`.
const blossom = (x, y, r, turn = 0) => {
  let d = ''
  for (let i = 0; i < 5; i++) { const a = turn + i * 2 * PI / 5; d += `M${f(x + cos(a) * r * 0.55)} ${f(y + sin(a) * r * 0.55)}h0` }
  return d
}

// ---------------------------------------------------------------- growing

// How tall a plant stands: `low` at the first action, `high` after a year.
const rise = (g, low, high, bow = 0.8) => low + (high - low) * clamp((g - 0.052) / 0.948) ** bow

const GREEN = { dark: '#2b6b47', mid: '#3c8a50', lit: '#6fb257' }

// Two seed leaves, the first thing to show above ground.
const seedLeaves = (pen, x, y, len, wide, lift, c = GREEN) => {
  const a = leaf(x, y, len, -180 + lift, wide, { bend: -0.12 }), b = leaf(x, y, len * 0.94, -lift + 4, wide, { bend: 0.12 })
  return pen.fill(a.all + b.all, c.mid) + pen.fill(a.lit + b.lit, c.lit)
}

const sunflower = (pen, c, g, rnd) => {
  const S = rise(g, 20, 148)
  const thick = lerp(1.5, 4, ease(g, 0.05, 0.9))
  const bow = -9 * (S / 150) ** 1.5
  const at = y => [bow * sin(y / S * PI * 0.95) + (1 - cos(y / S * PI)) * 1.5, -y]
  const stem = Array.from({ length: 6 }, (_, i) => at(S * i / 5))
  let back = '', front = ''

  // Leaves come one after another as the stem passes their place, so the lowest are the largest.
  const draw = (y, side, reach) => {
    if (S <= y) return
    const big = ease((S - y) / 62, -0.12, 1)
    const len = reach * lerp(0.28, 1, big), up = lerp(66, 14, big) + (rnd() - 0.5) * 9
    const [x, py] = at(y), angle = side < 0 ? -180 + up : -up
    const stalk = len * 0.3, a = rad(angle)
    const tx = x + cos(a) * stalk, ty = py + sin(a) * stalk * 1.1
    const shape = leaf(tx, ty, len * 0.86, side < 0 ? angle - 20 * big : angle + 20 * big, len * 0.3, { heart: 0.6, bend: side * 0.13 })
    const out = pen.line(`M${f(x)} ${f(py)}Q${f(x + cos(a) * stalk * 0.4)} ${f(py + sin(a) * stalk)} ${f(tx)} ${f(ty)}`, GREEN.mid, thick * 0.62)
      + pen.fill(shape.all, GREEN.mid) + pen.fill(shape.lit, GREEN.lit)
    if (y % 2) back += out; else front += out
  }
  if (c > 2 && g < 0.34) back += seedLeaves(pen, ...at(min(S * 0.5, 13)), 11, 4.2, 20)
  for (const p of [[16, -1, 40], [25, 1, 46], [39, -1, 52], [53, 1, 53], [68, -1, 49], [82, 1, 43], [95, -1, 35], [107, 1, 27], [118, -1, 19]]) draw(...p)

  const [hx, hy] = stem[5]
  let top = ''
  if (c < 3) {
    top = seedLeaves(pen, hx, hy, 15, 5.6, 26)
    // On the first day the seed's shell is still stuck to one leaf.
    if (c === 1) top += pen.fill(leaf(hx + 7, hy - 6, 11, -28, 4).all, '#4a3f3a') + pen.line(`M${f(hx + 9.5)} ${f(hy - 7.4)}l5.5 -3`, '#e9dfc9', 0.9)
  } else if (g < 0.36) {
    // The growing tip: a tuft of young leaves.
    const t = lerp(10, 15, ease(g, 0.08, 0.3))
    for (const [ang, k] of [[-142, 1], [-36, 1], [-108, 0.95], [-68, 0.85]]) {
      const l = leaf(hx, hy + 1, t * k, ang, t * 0.24 * k)
      top += pen.fill(l.all, GREEN.mid) + pen.fill(l.lit, '#86c465')
    }
  } else {
    const R = lerp(8.5, 24, ease(g, 0.38, 1)), flare = ease(g, 0.47, 0.68)
    // Two smaller flowers branch off in the second half of the year.
    for (const [y, side, when, size] of [[96, 1, 0.68, 9.5], [80, -1, 0.79, 8]]) {
      const k = ease(g, when, 1)
      if (!k) continue
      const [x, py] = at(y), ex = x + side * lerp(10, 47, k), ey = py - lerp(8, 20, k)
      back += pen.line(`M${f(x)} ${f(py)}Q${f(x + side * 20 * k)} ${f(py - 3)} ${f(ex)} ${f(ey)}`, GREEN.mid, 2.6)
        + sunHead(pen, ex, ey, lerp(4, size, k), ease(k, 0.25, 0.7), side * 0.2, rnd)
    }
    top = sunHead(pen, hx, hy - 3 * flare - (flare < 0.28 ? 0 : R * 0.95 * (1 - flare) ** 1.5), R, flare, -0.12, rnd)
  }
  const wide = t => thick * lerp(1, 0.72, t)
  return back + pen.fill(limb(stem, wide, wide), GREEN.mid) + pen.fill(limb(stem, t => -wide(t) * 0.25, wide), GREEN.dark) + front + top
}

const sunHead = (pen, x, y, R, flare, tilt, rnd) => {
  const petals = (n, len, wide, turn, tones) => {
    const d = ['', '']
    for (let i = 0; i < n; i++) {
      const a = turn + (i + (rnd() - 0.5) * 0.3) / n * 2 * PI, l = len * (0.92 + rnd() * 0.16), tip = a + (rnd() - 0.5) * 0.12
      const pt = (ang, r) => `${f(x + cos(ang) * r)} ${f(y + sin(ang) * r * 0.97)}`
      d[cos(a - rad(35)) > 0.35 ? 1 : 0] += `M${pt(a - wide, R * 0.8)}Q${pt(a - wide * 1.15, R + (l - R) * 0.62)} ${pt(tip, l)}Q${pt(a + wide * 1.15, R + (l - R) * 0.62)} ${pt(a + wide, R * 0.8)}Z`
    }
    return pen.fill(d[0], tones[0]) + pen.fill(d[1], tones[1])
  }
  if (flare < 0.28) {
    // Still shut, seen from the side: green scales folded around the yellow.
    const scale = (ang, l, w, c) => { const s = leaf(x, y + R * 0.35, R * l, ang + tilt * 40, R * w, {}); return pen.fill(s.all, c[0]) + pen.fill(s.lit, c[1]) }
    const gold = ['#f2b322', '#fbcb3c'], k = flare / 0.28
    return scale(-90 - 30 * k, lerp(1.75, 2.3, k), 0.4, gold) + scale(-90 + 30 * k, lerp(1.75, 2.3, k), 0.4, gold) + scale(-90, lerp(1.95, 2.45, k), 0.45, gold)
      + pen.fill(disc(x, y - R * 0.2, R * 0.8), GREEN.mid)
      + [[-160 - 12 * k, 1.5], [-20 + 12 * k, 1.5], [-126 - 12 * k, 1.75], [-54 + 12 * k, 1.75], [-90, 1.55]].map(([a, l]) => scale(a, l, 0.42, [GREEN.dark, GREEN.lit])).join('')
  }
  let out = petals(11, R * 1.35, 0.3, tilt, [GREEN.mid, GREEN.dark])
  {
    const l = R * lerp(1.45, 1.86, flare)
    out += petals(17, l, 0.2, tilt + 0.18, ['#e39a1c', '#cf8016']) + petals(17, l * 0.95, 0.185, tilt, ['#fbcb3c', '#f2b322'])
  }
  out += pen.fill(disc(x, y, R * 0.94), '#7a4522') + pen.fill(disc(x - R * 0.06, y - R * 0.07, R * 0.77), '#5a3018')
  let seeds = ''
  const n = Math.round(R * 2.6)
  for (let i = 1; i <= n; i++) {
    const a = i * 2.39996, r = R * 0.84 * Math.sqrt(i / n)
    seeds += `M${f(x + cos(a) * r)} ${f(y + sin(a) * r)}h0`
  }
  return out + pen.line(seeds, '#c77f35', max(1, R * 0.085)) + pen.fill(disc(x - R * 0.05, y - R * 0.05, R * 0.24), '#8f9a3c')
}

const TOMATO = { dark: '#2c6a41', mid: '#3f8c4b', lit: '#74b054' }

// A tomato leaf: pairs of leaflets along a stalk.
const feather = (x, y, len, angle, pairs, bend) => {
  const a = rad(angle)
  const p = t => { const u = t * len, w = -bend * len * sin(t * PI * 0.8); return [x + u * cos(a) - w * sin(a), y + u * sin(a) + w * cos(a)] }
  const pts = [0, 0.33, 0.66, 1].map(p)
  let all = '', lit = ''
  const add = (t, ang, l) => { const one = sliver(...p(t), l, ang, l * 0.33); all += one.all; lit += one.lit }
  for (let i = 0; i < pairs; i++) {
    const t = lerp(0.3, 0.8, pairs > 1 ? i / (pairs - 1) : 0.6), l = len * lerp(0.42, 0.3, t)
    add(t, angle - 62 + i * 8, l); add(t, angle + 62 - i * 8, l)
  }
  add(0.95, atan2(pts[3][1] - pts[2][1], pts[3][0] - pts[2][0]) * 180 / PI, len * 0.42)
  return { stalk: open(pts), all, lit }
}

const tomatoFruit = (pen, x, y, r, ripe) => {
  const [base, shade, shine] = ripe < 0.4 ? ['#a9c95c', '#7fa84a', '#dbe99c'] : ripe < 0.75 ? ['#f0953a', '#d4702c', '#ffc77e'] : ['#e2452f', '#b9302a', '#ff8a6b']
  let star = ''
  for (let i = 0; i < 5; i++) { const a = rad(-90 + (i - 2) * 48); star += `M${f(x)} ${f(y - r * 0.86)}l${f(cos(a) * r * 0.62)} ${f(-sin(a) * r * 0.34 - r * 0.12)}` }
  return pen.oval(x, y, r * 1.06, r, shade) + pen.oval(x - r * 0.13, y - r * 0.1, r * 0.9, r * 0.86, base)
    + pen.oval(x - r * 0.42, y - r * 0.4, r * 0.24, r * 0.17, shine) + pen.line(star, TOMATO.dark, r * 0.2)
}

const tomato = (pen, c, g, rnd) => {
  const S = rise(g, 18, 158)
  const thick = lerp(1.3, 3, ease(g, 0.05, 0.8))
  const at = y => [sin(y / 24) * 3.4 * min(1, S / 80), -y]
  const stem = Array.from({ length: 8 }, (_, i) => at(S * i / 7))
  let back = '', front = '', fruit = ''

  const stake = ease(c, 11, 15) * max(lerp(72, 92, ease(c, 14, 48)), S + 14)
  if (stake) back += pen.fill(`M4 2L3 ${f(-stake)}Q5.6 ${f(-stake - 4)} 8 ${f(-stake)}L9 2Z`, '#b98a58') + pen.fill(`M7 2L6.2 ${f(-stake - 1)}L8 ${f(-stake)}L9 2Z`, '#8f6540')

  if (c > 2 && g < 0.3) back += seedLeaves(pen, 0, -11, 12, 2.6, 16, TOMATO)
  if (c > 2) for (let i = 0; i < 12; i++) {
    const y = 15 + i * 11.5, side = i % 2 ? 1 : -1, behind = i % 3 === 2
    if (S <= y + 1) break
    const big = ease((S - y) / 58, -0.15, 1), reach = (i < 2 || i > 8 ? 40 : 47) * lerp(0.26, 1, big)
    const up = lerp(58, 12, big) + (rnd() - 0.5) * 16 + (i > 7 ? 14 : 0)
    const l = feather(...at(y), reach, side < 0 ? -180 + up : -up, big > 0.55 ? 3 : 2, side * 0.16)
    const out = pen.line(l.stalk, TOMATO.mid, max(1, thick * 0.55)) + pen.fill(l.all, behind ? TOMATO.dark : TOMATO.mid) + pen.fill(l.lit, behind ? TOMATO.mid : TOMATO.lit)
    if (behind) back += out; else front += out
  }

  // Trusses: yellow stars first, then fruit that ripens from the bottom up.
  for (const [y, side, when] of [[46, 1, 0.37], [60, -1, 0.42], [76, 1, 0.47], [91, -1, 0.53], [106, 1, 0.6], [121, -1, 0.68], [135, 1, 0.77]]) {
    if (g < when || y > S - 8) continue
    const age = (g - when) / 0.32
    const [x, py] = at(y), r = lerp(3, y > 110 ? 7.5 : 9.6, ease(age, 0.25, 1))
    fruit += pen.line(`M${f(x)} ${f(py)}Q${f(x + side * 13)} ${f(py - 5)} ${f(x + side * 27)} ${f(py + 8)}M${f(x + side * 13)} ${f(py)}V${f(py + 17)}`, TOMATO.mid, 1.5)
    for (const [i, [dx, dy]] of [[15, 9], [27, 15], [13, 25]].slice(0, y > 120 ? 2 : 3).entries()) {
      const fx = x + side * dx, fy = py + dy, own = age - i * 0.14
      if (own < 0.3) {
        const k = 4 * ease(own, -0.25, 0.1)
        if (k > 0.6) fruit += pen.line(blossom(fx, fy - 2, k + 1, i), '#f8cf3c', k + 1) + pen.fill(disc(fx, fy - 2, k * 0.34), '#dc8f1d')
      } else fruit += tomatoFruit(pen, fx, fy, r * (1 - i * 0.07), own - 0.25)
    }
  }

  const [hx, hy] = stem[7]
  let tip = ''
  if (c < 3) tip = seedLeaves(pen, hx, hy, 15, 3.4, 24, TOMATO)
  else for (const [ang, k] of [[-140, 1], [-38, 1], [-95, 1.1]]) {
    const l = leaf(hx, hy + 1, lerp(8, 13, ease(g, 0.08, 0.4)) * k, ang, 3.2)
    tip += pen.fill(l.all, TOMATO.mid) + pen.fill(l.lit, TOMATO.lit)
  }
  const ties = stake ? [0.3, 0.62].map(t => at(stake * t)).filter(([, y]) => -y < S - 6).map(([x, y]) => `M${f(x - 2)} ${f(y)}L8 ${f(y - 2)}`).join('') : ''
  return back + pen.line(open(stem), TOMATO.mid, thick * 1.7) + pen.line(ties, '#e9d9b5', 1.6) + front + tip + fruit
}

// Both trees share a way of growing: a whip with leaves, then branches, then a crown made of
// leafy masses that fill in one by one. Places are parts of the tree's height.
const tree = (pen, g, rnd, { S, trunk, limbs, crown, bark, thick: w, tones }) => {
  const pt = ([x, y]) => [x * S, -y * S]
  const trunkPts = trunk.map(pt), twigs = []
  let wood = '', shade = ''
  limbs.forEach(([from, via, to, fat], i) => {
    const t = ease(g, 0.17 + i * 0.022, 0.34 + i * 0.03)
    if (t < 0.02) return
    const a = pt(from), b = pt(via), e = pt(to)
    const pts = bezier(a, [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], [lerp(a[0], e[0], t), lerp(a[1], e[1], t)], 4)
    const thin = u => w * fat * lerp(1, 0.25, u)
    wood += limb(pts, thin, thin)
    shade += limb(pts, u => -thin(u) * 0.25, thin)
    twigs.push([pts[3], i, t])
  })
  const lead = lerp(1.05, 0.2, ease(g, 0.2, 0.55)), high = trunkPts[trunkPts.length - 1]
  const leader = [high, [high[0] + 0.01 * S, lerp(high[1], -S, 0.5)], [high[0] * 0.4, lerp(high[1], -S, lerp(0.97, 0.78, ease(g, 0.34, 0.5)))]]
  const flare = u => w * (lerp(1, 0.62, u) + 0.75 * max(0, 1 - u * 5) ** 2)
  const body = pen.fill(limb(leader, u => w * lerp(0.6, lead * 0.3, u), u => w * lerp(0.6, lead * 0.3, u)), bark.mid) + pen.fill(wood, bark.mid) + pen.fill(shade, bark.dark)
    + pen.fill(limb(trunkPts, flare, flare), bark.mid) + pen.fill(limb(trunkPts, u => -flare(u) * 0.3, flare), bark.dark)
    + (w > 3 ? pen.fill(limb(trunkPts, u => flare(u) * 0.86, u => -flare(u) * 0.55), bark.lit) : '')
  // The crown, in layers that each cover the whole tree, so that it reads as one mass.
  // The top ones start near the tip and settle as the rest fills in below them.
  const puffs = crown.map(([x, y, r, when], i) => {
    const t = ease(g, when, when + 0.2), up = y < 0.8 ? 0 : 0.11 * (1 - ease(g, 0.36, 0.6))
    return { x: x * S, y: -(y + up) * S, r: r * S * lerp(0.35, 1, t), t, i, light: clamp(0.52 - x * 1.1 + (y - 0.68) * 2.1) }
  }).filter(p => p.t > 0.01)
  const layer = (dx, dy, size, which, tone) => {
    const d = {}
    for (const p of puffs) {
      const col = tones(p)[tone], r = p.r * size(p.light)
      if (r > 2) d[col] = (d[col] || '') + puff(p.x + dx * p.r, p.y + dy * p.r, r, r * 0.9, clamp(Math.round(r * which), 6, 12), rnd)
    }
    return Object.entries(d).map(([c, v]) => pen.fill(v, c)).join('')
  }
  return {
    body, puffs, twigs,
    crownBack: layer(0.08, 0.14, () => 1, 0.44, 'dark'),
    crownFront: layer(-0.05, -0.07, l => lerp(0.72, 0.94, l), 0.44, 'mid') + layer(-0.16, -0.2, l => l < 0.2 ? 0 : lerp(0.3, 0.82, l), 0.46, 'lit') + layer(-0.3, -0.36, l => l < 0.55 ? 0 : lerp(0.1, 0.5, l), 0.6, 'top')
  }
}

const cherry = (pen, c, g, rnd) => {
  const S = rise(g, 19, 186)
  const bark = { dark: '#5b3236', mid: '#7d4a48', lit: '#a5706a' }
  const green = { dark: '#3b7d4f', mid: '#5b9f56', lit: '#86bd63', top: '#a8d37c' }, pink = { dark: '#d06d8d', mid: '#e98fa8', lit: '#f6b4c4', top: '#fdd5dd' }
  const turned = i => g > 0.535 + (i * 7 % 11) * 0.02
  const t = tree(pen, g, rnd, {
    S, bark, thick: lerp(1.1, 8.2, ease(g, 0, 1) * 0.55 + g * 0.45),
    trunk: [[0, 0], [0.012, 0.12], [-0.006, 0.24], [0.004, 0.36], [0.015, max(0.52, 1 - ease(g, 0.17, 0.42) * 0.48)]],
    limbs: [
      [[0, 0.27], [-0.13, 0.4], [-0.27, 0.56], 0.6], [[0, 0.33], [0.14, 0.44], [0.27, 0.6], 0.58],
      [[0, 0.4], [-0.07, 0.6], [-0.1, 0.84], 0.5], [[0, 0.45], [0.06, 0.62], [0.13, 0.82], 0.46],
      [[-0.15, 0.43], [-0.27, 0.47], [-0.34, 0.5], 0.3], [[0.17, 0.48], [0.27, 0.49], [0.33, 0.52], 0.3]
    ],
    crown: [
      [-0.29, 0.6, 0.105, 0.34], [0.28, 0.63, 0.105, 0.36], [-0.09, 0.84, 0.12, 0.27], [0.12, 0.82, 0.115, 0.3], [0.01, 0.67, 0.13, 0.32],
      [-0.2, 0.74, 0.115, 0.42], [0.22, 0.74, 0.11, 0.45], [-0.32, 0.51, 0.075, 0.54], [0.325, 0.53, 0.07, 0.58], [0.02, 0.9, 0.095, 0.62], [-0.14, 0.6, 0.09, 0.5]
    ],
    tones: p => turned(p.i) ? pink : green
  })
  // Leaves on the whip and twigs while it is young.
  let leaves = ''
  const put = (x, y, len, ang, w = 0.27) => { const l = leaf(x, y, len, ang, len * w, { bend: 0.05 }); leaves += pen.fill(l.all, green.mid) + pen.fill(l.lit, green.lit) }
  if (c < 3) { put(0, -S, 12, -156, 0.42); put(0, -S, 12, -22, 0.42) }
  else if (g < 0.5) {
    const size = lerp(10, 15, ease(g, 0.05, 0.25)) * (1 - 0.35 * ease(g, 0.3, 0.46)), tip = 1 - ease(g, 0.3, 0.42)
    for (let i = 0; i < 9; i++) {
      const y = 9 + i * 7.6
      if (y > S - 4) break
      if (y < S * 0.45 * ease(g, 0.2, 0.34)) continue
      const big = ease((S - y) / 24, -0.2, 1), up = lerp(70, 24, big)
      put(0, -y, size * lerp(0.5, 1, big), i % 2 ? -up : -180 + up)
    }
    for (const [[x, y], i, k] of t.twigs) for (const a of [-150, -30, -92]) put(x, y, size * 0.95 * k, a + (i * 29 % 30) - 15)
    for (const a of [-142, -38, -90]) put(0, -S + 2, size * 0.8 * tip, a)
  }

  // Buds, open flowers and, at the end, fruit.
  let buds = '', flowers = '', hearts = '', fruit = '', stalks = ''
  for (const p of t.puffs) {
    for (let i = 0; i < Math.round(p.r / 5.5); i++) {
      const a = rnd() * 2 * PI, d = Math.sqrt(rnd()) * p.r * 0.92, x = p.x + cos(a) * d, y = p.y + sin(a) * d * 0.9, turn = rnd() * 6
      if (turned(p.i)) { flowers += blossom(x, y, 3.3, turn); hearts += `M${f(x)} ${f(y)}h0` }
      else if (g > 0.4) buds += `M${f(x)} ${f(y)}h0`
    }
    if (g > 0.8 && p.i * 5 % 3) {
      const k = ease(g, 0.8, 0.96), x = p.x + p.r * 0.25, y = p.y + p.r * 0.62
      stalks += `M${f(x)} ${f(y)}q-4 5 -4 ${f(9 * k)}M${f(x)} ${f(y)}q4 4 5 ${f(11 * k)}`
      for (const [dx, dy] of [[-4, 9 * k + 2], [5, 11 * k + 2]]) fruit += pen.fill(disc(x + dx, y + dy, 3.7 * k), '#c3273c') + pen.fill(disc(x + dx - 1.2, y + dy - 1.2, k), '#f58f93')
    }
  }
  let fallen = ''
  if (g > 0.57) for (let i = 0; i < 16 * ease(g, 0.5, 0.9); i++) fallen += `M${f((i * 0.618 % 1 - 0.5) * 62)} ${f(3.5 + i * 5 % 4 - abs((i * 0.618 % 1) - 0.5) * 2)}h.5`
  const marks = g > 0.3 ? [0.1, 0.17, 0.25].map((y, i) => `M${f(-S * 0.014 * (1 + g) + i)} ${f(-y * S)}h${f(S * 0.018)}`).join('') : ''
  return t.crownBack + t.body + pen.line(marks, bark.lit, 1) + leaves + t.crownFront
    + pen.line(buds, '#ee8fa8', 3.4) + pen.line(flowers, '#fff0f2', 3.4) + pen.line(hearts, '#e0708d', 1.6) + pen.line(stalks, '#6b8f4a', 1) + fruit + pen.line(fallen, '#f6b4c4', 2)
}

const acorn = (pen, x, y, r, angle, green = 0) => {
  const p = frame(x, y, angle)
  return pen.fill(`M${p(0, -r * 0.8)}C${p(r * 1.3, -r)} ${p(r * 1.9, -r * 0.4)} ${p(r * 2.3, 0)}C${p(r * 1.9, r * 0.4)} ${p(r * 1.3, r)} ${p(0, r * 0.8)}Z`, mix('#d1953f', '#bccf62', green))
    + pen.fill(`M${p(r * 0.2, -r * 0.1)}C${p(r * 1.1, 0)} ${p(r * 1.7, 0)} ${p(r * 2.3, 0)}C${p(r * 1.9, -r * 0.4)} ${p(r * 1.3, -r)} ${p(0, -r * 0.8)}Z`, mix('#a86d2c', '#8fac48', green))
    + pen.fill(`M${p(r * 0.35, -r)}Q${p(r * 0.5, 0)} ${p(r * 0.35, r)}C${p(-r * 0.5, r * 1.1)} ${p(-r * 0.7, r * 0.3)} ${p(-r * 0.7, 0)}C${p(-r * 0.7, -r * 0.3)} ${p(-r * 0.5, -r * 1.1)} ${p(r * 0.35, -r)}Z`, '#7a5636')
    + pen.line(`M${p(-r * 0.7, 0)}L${p(-r * 1.2, 0)}`, '#7a5636', r * 0.3)
}

const oak = (pen, c, g, rnd) => {
  const S = rise(g, 19, 184)
  const bark = { dark: '#54402f', mid: '#76593d', lit: '#a07f58' }
  const leafy = { dark: '#23573f', mid: '#397a48', lit: '#5c9549', top: '#83b455' }
  const t = tree(pen, g, rnd, {
    S, bark, thick: lerp(1.2, 13, ease(g, 0.05, 1.1) * 0.5 + g * g * 0.5),
    trunk: [[0, 0], [-0.008, 0.12], [0.006, 0.24], [0, 0.36], [0, max(0.56, 1 - ease(g, 0.17, 0.42) * 0.44)]],
    limbs: [
      [[0, 0.26], [-0.16, 0.34], [-0.26, 0.46], 0.5], [[0, 0.29], [0.17, 0.36], [0.27, 0.48], 0.5],
      [[0, 0.36], [-0.09, 0.5], [-0.14, 0.72], 0.46], [[0, 0.38], [0.09, 0.52], [0.15, 0.74], 0.44]
    ],
    crown: [
      [0, 0.8, 0.17, 0.26], [-0.17, 0.68, 0.16, 0.31], [0.18, 0.69, 0.155, 0.33], [-0.27, 0.53, 0.125, 0.4], [0.275, 0.54, 0.12, 0.43],
      [0, 0.6, 0.17, 0.36], [-0.1, 0.84, 0.13, 0.5], [0.12, 0.85, 0.12, 0.56], [-0.13, 0.5, 0.11, 0.54], [0.14, 0.5, 0.11, 0.6]
    ],
    tones: () => leafy
  })
  let leaves = ''
  const put = (x, y, len, ang) => { const l = oakLeaf(x, y, len, ang, 0.06); leaves += pen.fill(l.all, '#3a8149') + pen.fill(l.lit, '#7fb653') }
  const size = lerp(15, 24, ease(g, 0.04, 0.2)) * (1 - 0.5 * ease(g, 0.22, 0.46))
  if (g < 0.5) {
    if (c > 2) for (let i = 0; i < 8; i++) {
      const y = 14 + i * 8.5
      if (y > S - 5) break
      if (y < S * 0.42 * ease(g, 0.2, 0.34)) continue
      const big = ease((S - y) / 26, -0.1, 1), up = lerp(62, 18, big)
      put(0, -y, size * lerp(0.5, 1, big), i % 2 ? -up : -180 + up)
    }
    for (const [[x, y], i, k] of t.twigs) for (const a of [-155, -25, -90]) put(x, y, size * 0.85 * k, a + (i * 37 % 30) - 15)
    for (const a of c < 3 ? [-148, -32] : [-145, -35, -90]) put(0, -S + 2, size * (c < 3 ? 0.9 : 0.8) * (1 - ease(g, 0.3, 0.46)), a)
  }
  // A few whole leaves stand out on the crown; then come acorns, green at first.
  let marks = '', litMarks = '', nuts = ''
  for (const p of t.puffs) {
    for (let i = 0; i < Math.round(p.r / 13); i++) {
      const a = rnd() * 2 * PI, d = p.r * (0.3 + rnd() * 0.5)
      const l = oakLeaf(p.x + cos(a) * d, p.y + sin(a) * d * 0.9, 9, rnd() * 360)
      if (sin(a) + cos(a) < 0) litMarks += l.all; else marks += l.all
    }
    const x = p.x + p.r * (p.i % 2 ? -0.35 : 0.3), y = p.y + p.r * (0.2 + rnd() * 0.45)
    if (g > 0.4 && p.i % 4 !== 3) nuts += acorn(pen, x, y + 2, lerp(2.4, 5, ease(g, 0.4, 0.95)), 92, 1 - ease(g, 0.5, 0.72))
  }
  // The acorn it came from stays at the foot for the first weeks.
  return (c < 21 ? acorn(pen, 15, -4, 4.6, 18) : '') + t.crownBack + t.body + leaves + t.crownFront
    + pen.fill(marks, '#2c6a43') + pen.fill(litMarks, '#8dbb5c') + nuts
}

const lavender = (pen, c, g, rnd) => {
  const leafy = { dark: '#4b7460', mid: '#6f9a7c', lit: '#9dbf98' }
  const S = rise(g, 15, 132)
  // Leafy sprigs make up the bush: one at first, then more and more around it.
  const sprigs = Math.round(lerp(1, 17, ease(g, 0.08, 0.72)))
  const bush = ['', '', ''].map(() => ({ stem: '', dim: '', lit: '' }))
  for (let i = 0; i < sprigs; i++) {
    const a = i ? ((i * 0.618034 + 0.5) % 1) * 2 - 1 : 0.04, own = i ? ease(g, 0.06 + i * 0.03, 0.3 + i * 0.03) : 1
    const len = S * lerp(0.95, 0.44, ease(g, 0.05, 0.6)) * (1 - abs(a) * 0.22) * lerp(0.3, 1, own) * (i % 3 === 2 ? 0.72 : 1)
    const lean = rad(a * lerp(40, 66, ease(g, 0.1, 0.6))), ux = sin(lean), uy = -cos(lean), x0 = a * 9 * ease(g, 0.1, 0.6)
    const b = bush[i % 3], pairs = max(2, Math.round(len / 6.5))
    b.stem += `M${f(x0)} 1L${f(x0 + ux * len * 0.9)} ${f(uy * len * 0.9)}`
    for (let j = 0; j < pairs; j++) {
      const t = lerp(0.24, 0.92, j / (pairs - 1)), l = lerp(11.5, 6, t) * lerp(0.75, 1, own), x = x0 + ux * len * t, y = uy * len * t
      const go = k => `M${f(x)} ${f(y)}l${f((ux * 0.8 + uy * k) * l)} ${f((uy * 0.8 - ux * k) * l)}`
      b.lit += go(0.48); b.dim += go(-0.48)
    }
  }
  const bushOut = (b, x, y) => pen.line(b.stem, x, 1.5) + pen.line(b.dim, x, 2.1) + pen.line(b.lit, y, 2.1)
  // Flower stalks rise through them, more each week.
  const stalks = g < 0.17 ? 0 : Math.round(lerp(1, 28, ease(g, 0.16, 1) * 0.5 + clamp((g - 0.16) / 0.84) * 0.5))
  const bloom = ease(g, 0.38, 0.62)
  const flowers = { dark: mix('#8a9a80', '#6a4bad', bloom), mid: mix('#9aab8d', '#8c6cd0', bloom), lit: mix('#b4c2a0', '#b79bea', bloom) }
  const groups = [[], [], []]
  for (let i = 0; i < stalks; i++) {
    // The golden ratio spreads the stalks evenly, however many there are.
    const a = ((i * 0.618034 + 0.46) % 1) * 2 - 1
    const born = 0.14 + i / 28 * 0.75, own = ease(g, born, born + 0.3)
    const wobble = sin(i * 12.9) * 0.5
    const len = S * lerp(0.45, 1, own) * (1 - a * a * 0.2) * (0.93 + wobble * 0.14) * (i % 3 === 2 ? 0.8 : 1)
    const lean = rad(a * lerp(18, 38, ease(g, 0.2, 0.8)) + wobble * 3)
    const foot = [a * 9 * ease(g, 0.2, 0.8), 0], tip = [foot[0] + sin(lean) * len, -cos(lean) * len]
    const pts = bezier(foot, [foot[0] + sin(lean * 0.45) * len * 0.55, -len * 0.55], tip, 5)
    groups[i % 3].push({ pts, tip, own })
  }
  const drawn = groups.map((list, depth) => {
    let stem = '', dark = '', mid = '', lit = ''
    for (const { pts, tip, own } of list) {
      stem += open(pts)
      const dir = atan2(pts[4][1] - pts[3][1], pts[4][0] - pts[3][0]), ux = cos(dir), uy = sin(dir)
      const long = lerp(6, 34, own * ease(g, 0.16, 0.6)), rows = max(2, Math.round(long / 5))
      mid += `M${f(tip[0] - ux * long)} ${f(tip[1] - uy * long)}L${f(tip[0] + ux * 3)} ${f(tip[1] + uy * 3)}`
      for (let r = 0; r < rows; r++) {
        // One whorl sits apart at the bottom of each spike, as on real lavender.
        const t = r / (rows - 1), back = long * (1 - t) + (r === 0 && rows > 4 ? 4 : 0)
        const at = `M${f(tip[0] - ux * back)} ${f(tip[1] - uy * back)}l`, w = lerp(3.3, 1, t ** 1.6) * lerp(0.55, 1, bloom) * 1.1
        dark += `${at}${f(ux * 2.2 - uy * w)} ${f(uy * 2.2 + ux * w)}`
        lit += `${at}${f(ux * 2.2 + uy * w)} ${f(uy * 2.2 - ux * w)}`
      }
    }
    const w = lerp(2.3, 4.2, bloom)
    return pen.line(stem, depth ? leafy.mid : leafy.dark, 1.4)
      + pen.line(dark, depth ? flowers.dark : mix(flowers.dark, '#3d3a78', 0.25), w) + pen.line(mid, depth ? flowers.mid : flowers.dark, w) + pen.line(lit, [flowers.mid, mix(flowers.mid, flowers.lit, 0.55), flowers.lit][depth], w * 0.9)
  })
  return drawn[0] + bushOut(bush[1], leafy.dark, leafy.mid) + drawn[1] + bushOut(bush[0], leafy.dark, leafy.lit) + drawn[2] + bushOut(bush[2], leafy.mid, leafy.lit)
}

const CACTUS = { dark: '#2f7059', rib: '#357b5e', mid: '#44906a', lit: '#7db97f', spine: '#f4ecd0' }

// A thick rounded column along a line of points, with ribs, shade and spines.
const column = (pen, pts, w, spines) => {
  const rib = k => open(offset(pts, () => k * w))
  let marks = ''
  for (const [k, shift] of [[-0.42, 0], [0.02, 0.5], [0.44, 0]]) {
    const line = offset(pts, () => k * w)
    let gone = shift * spines
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], l = hypot(b[0] - a[0], b[1] - a[1])
      for (; gone < l; gone += spines) {
        const t = gone / l, s = w * 0.1
        marks += `M${f(lerp(a[0], b[0], t) - s)} ${f(lerp(a[1], b[1], t) - s)}l${f(s)} ${f(s * 1.3)}l${f(s)} ${f(-s * 1.3)}`
      }
      gone -= l
    }
  }
  return pen.line(open(pts), CACTUS.dark, w * 2) + pen.line(rib(-0.17), CACTUS.mid, w * 1.66) + pen.line(rib(-0.62), CACTUS.lit, w * 0.3)
    + pen.line(rib(-0.2) + rib(0.24) + rib(0.64), CACTUS.rib, max(0.8, w * 0.07)) + pen.line(marks, CACTUS.spine, max(0.7, w * 0.055))
}

const cactusFlower = (pen, x, y, r, angle, k) => {
  if (k <= 0) return ''
  const p = frame(x, y, angle)
  const spread = 62 * ease(k, 0.35, 1), long = r * lerp(0.7, 1.25, k)
  const petal = (a, l, w) => leaf(x, y, l, angle + a, w).all
  if (k < 0.45) return pen.fill(petal(0, long * 1.1, r * 0.5), '#c9436f') + pen.fill(petal(-14, long * 0.9, r * 0.26), '#f07f9f')
  return pen.fill([-1, 1, -0.5, 0.5, 0].map(a => petal(a * spread, long, r * 0.34)).join(''), '#d84c79')
    + pen.fill([-0.78, 0.78, -0.26, 0.26].map(a => petal(a * spread, long * 0.9, r * 0.3)).join(''), '#f688a8')
    + pen.line(`M${p(r * 0.2, 0)}L${p(r * 0.62, -r * 0.18)}M${p(r * 0.2, 0)}L${p(r * 0.68, 0)}M${p(r * 0.2, 0)}L${p(r * 0.62, r * 0.18)}`, '#ffe08a', r * 0.14)
}

const cactus = (pen, c, g) => {
  const S = rise(g, 17, 172, 1), w = lerp(8.5, 20, ease(g, 0.04, 0.62) * 0.7 + g * 0.3)
  // An arm: out from the trunk, round a corner and up, as far as it has grown.
  const arm = (y, side, out, up, t) => {
    const r = 15, a = out - r, quarter = r * PI / 2, run = (a + quarter + up) * t
    return Array.from({ length: 10 }, (_, i) => {
      const d = run * i / 9
      if (d < a) return [side * d, -y]
      if (d < a + quarter) { const q = (d - a) / r; return [side * (a + sin(q) * r), -y - (1 - cos(q)) * r] }
      return [side * out, -y - r - (d - a - quarter)]
    })
  }
  let out = ''
  const tips = []
  for (const [y, side, far, up, from, to, size] of [[62, -1, 46, 42, 0.33, 0.9, 0.62], [84, 1, 46, 40, 0.43, 0.98, 0.58]]) {
    const t = ease(g, from, to)
    if (t <= 0 || S < y + w) continue
    const pts = arm(y, side, far, up, lerp(0.34, 1, t)), aw = w * size * lerp(0.75, 1, t)
    out += column(pen, pts, aw, aw * 1.05)
    tips.push([pts[9][0], pts[9][1] - aw, aw])
  }
  // Small ones sprout at its foot.
  const pup = (x, r, t) => t > 0.2 ? column(pen, [[x, -r * t * 0.6], [x, -r * t * 0.9], [x, -r * t * 1.3]], r * t, r * t * 0.9) : ''
  out += pup(w * 1.25, 8.5, ease(g, 0.15, 0.36)) + pup(-w * 1.3, 6.5, ease(g, 0.24, 0.46))
  out += column(pen, Array.from({ length: 4 }, (_, i) => [0, lerp(3 - w, min(2.5 - w, w - S), i / 3)]), w, max(5, w * 0.78))
  let flowers = ''
  const bud = ease(g, 0.37, 0.72)
  for (const [i, [dx, dy, a]] of [[0, 0, 0], [-0.52, 0.16, -28], [0.52, 0.18, 30], [-0.85, 0.5, -58], [0.86, 0.52, 60]].entries()) {
    flowers += cactusFlower(pen, dx * w, -S + dy * w + 1, 9.5, -90 + a, clamp(bud * 1.5 - i * 0.12 - (i > 2 ? 0.25 : 0)))
  }
  for (const [x, y, aw] of tips) for (const [dx, dy, a, late] of [[0, 0, 0, 0], [-0.6, 0.25, -36, 0.1], [0.6, 0.25, 36, 0.18]]) {
    flowers += cactusFlower(pen, x + dx * aw, y + dy * aw + 1, 8, -90 + a, clamp(ease(g, 0.62 + late, 0.95) * 1.2))
  }
  // A new cactus is a little ball with a woolly top.
  if (g < 0.38) flowers += pen.line(`M-3.4 ${f(-S + 1)}l-1.6 -2.6M-1.2 ${f(-S + 0.4)}l-.5 -3.4M1.2 ${f(-S + 0.4)}l.5 -3.4M3.4 ${f(-S + 1)}l1.6 -2.6`, '#c08a5a', 1.1)
  return out + flowers
}

// Small guests arrive once a plant is full grown.
const bird = (pen, x, y, back, breast) => `<g transform="translate(${x} ${y}) scale(1.35)">` + pen.fill('M-12 1L-5 -5C-4 -12 5 -13 6 -8L9.5 -7L6 -5.5C6 0 0 2 -5 0Z', back)
  + pen.fill('M6 -6.5C6 0 1 1.5 -2 .2C2 -1 1 -6 6 -6.5Z', breast) + pen.line('M3 -8.5h0', '#2b2a33', 1.6) + pen.line('M-1 1v2.5M2 1v2.5', '#8a5a35', 0.9) + '</g>'
const butterfly = (pen, x, y, color, edge) => pen.fill(`M${x} ${y}C${x - 3} ${y - 10} ${x - 12} ${y - 8} ${x - 8} ${y - 1}C${x - 11} ${y + 5} ${x - 3} ${y + 7} ${x} ${y}Z`, edge)
  + pen.fill(`M${x} ${y}C${x + 5} ${y - 10} ${x + 13} ${y - 6} ${x + 8} ${y}C${x + 9} ${y + 6} ${x + 2} ${y + 6} ${x} ${y}Z`, color) + pen.line(`M${x - 0.5} ${y - 3}L${x + 0.5} ${y + 4}`, '#3b3340', 1.5)
const bee = (pen, x, y) => pen.fill(`M${x} ${y - 2}C${x - 4} ${y - 10} ${x + 3} ${y - 10} ${x + 1} ${y - 2}C${x + 5} ${y - 9} ${x + 9} ${y - 5} ${x + 2} ${y - 1}Z`, '#e3f0f3')
  + pen.line(`M${x - 2.5} ${y}h5`, '#f2b322', 5) + pen.line(`M${x - 1} ${y - 2}v4M${x + 2} ${y - 2}v4`, '#4a3526', 1.3)
const GUESTS = {
  sunflower: pen => bee(pen, 46, -178) + bee(pen, -42, -142),
  tomato: pen => butterfly(pen, -38, -142, '#fdf6e6', '#e8dcc0'),
  cherry: pen => bird(pen, 43, -87, '#3f7fa8', '#f4b983'),
  lavender: pen => butterfly(pen, 54, -116, '#f7a65a', '#e0803c') + bee(pen, -52, -112),
  cactus: pen => butterfly(pen, -50, -152, '#f9cf63', '#e5a63a'),
  oak: pen => bird(pen, 34, -63, '#4a6f8f', '#ee7f4b')
}

// What lies in the soil before the first action.
const SEEDS = {
  sunflower: pen => pen.fill('M0 -20C6 -14 8 -6 6 0H-6C-8 -6 -6 -14 0 -20Z', '#3f3835') + pen.line('M-3 -1.5Q-4.4 -8 -1 -15M1 0Q1.4 -8 .6 -15', '#eadfc8', 1.5),
  tomato: pen => pen.fill('M1 -16C8 -14 10 -5 7 0H-7C-10 -6 -6 -14 1 -16Z', '#d9b777') + pen.fill('M1 -16C-6 -14 -10 -6 -7 0H-3C-5 -6 -3 -12 1 -16Z', '#f0d9a2') + pen.line('M2 -11q3 4 1.5 8', '#b98f52', 1.2),
  cherry: pen => pen.fill('M0 -17C8 -17 10 -7 8 0H-8C-10 -7 -8 -17 0 -17Z', '#b98352') + pen.fill('M0 -17C-8 -17 -10 -7 -8 0H-4C-6 -7 -5 -14 0 -17Z', '#dcae7b') + pen.line('M1.5 -16Q4 -8 2.5 0', '#8d5d38', 1.4),
  lavender: pen => pen.fill('M-6 -9C-2 -12 1 -7 0 0H-9C-11 -4 -9 -8 -6 -9ZM7 -12C11 -11 11 -4 8 0H2C0 -5 3 -12 7 -12Z', '#5a4655') + pen.line('M-6.5 -6.5q-1.5 2 -1 4M5.5 -9q-1.8 3 -1.4 6', '#a98fa6', 1.3),
  cactus: pen => pen.fill('M-5 -10C0 -11 2 -5 1 0H-9C-11 -5 -9 -9 -5 -10ZM7 -8C11 -7 11 -3 9 0H3C2 -4 4 -8 7 -8Z', '#2e2b33') + pen.line('M-6 -7.5q-1.5 1.5 -1.4 3.5M6.5 -6q-1.3 1.3 -1 3', '#8c8793', 1.3),
  oak: pen => acorn(pen, -3, -15, 7, 76)
}

const DRAW = { sunflower, tomato, cherry, lavender, cactus, oak }
const kindOf = kind => Object.hasOwn(PLANTS, String(kind)) ? String(kind) : 'sunflower'

// ---------------------------------------------------------------- the soil a plant stands in

const SOILS = { dark: '#4a3026', mid: '#6b4836', lit: '#8d6449', wet: '#4d3229' }

const mound = (pen, soil, wet) =>
  pen.fill('M-40 1.5C-27 1 -23 -7 -9 -8.5C6 -10 20 -7.5 27 -3C32 0 36 1 42 1.5C30 7 -28 7 -40 1.5Z', wet ? soil.wet : soil.mid)
  + pen.fill('M-33 .4C-24 -1 -20 -6.5 -8 -8C2 -9 9 -8 13 -6.8C2 -6 -10 -5 -17 -2C-22 0 -28 1 -33 .4Z', wet ? soil.mid : soil.lit)
  + pen.line('M-14 -1h4M4 1h5M17 -1.5h3M-25 2h3', soil.dark, 1.8)
const lip = (pen, soil, wet) =>
  pen.fill('M-13 -3.5C-10 -7 -6 -6 -4 -5C-1 -7 4 -7 6 -4.6C9 -6 13 -4 14 -2C7 1 -7 1 -13 -3.5Z', wet ? soil.wet : soil.mid)

// How much wider than a thin stem the foot of a full-grown plant is.
const FOOT = { oak: 2, cactus: 1.9, cherry: 1.4, lavender: 1.5 }

const drawPlant = (pen, kind, count, seed, soil = SOILS, wet = false, land = pen) => {
  const c = clampCount(count), g = growth(c)
  const body = c
    ? `<g transform="translate(0 -5)"><g class="sway" style="transform-origin:0px 0px">${DRAW[kind](pen, c, g, random(hash(kind) ^ Math.imul(seed | 0 || 1, 7919)))}${c < 300 ? '' : GUESTS[kind](pen)}</g></g>`
    : `<g transform="translate(0 -4) rotate(-9) scale(.8)">${SEEDS[kind](pen)}</g>`
  const wide = (k, inner) => `<g transform="scale(${f(k * 10) / 10} 1)">${inner}</g>`
  return wide(lerp(0.62, 1.2, Math.sqrt(g)), mound(land, soil, wet)) + body + wide(lerp(0.9, FOOT[kind] || 1, g), lip(land, soil, wet))
}

export function plant(kind, count, { seed = 1, size } = {}) {
  const c = clampCount(count)
  // The frame widens as the plant grows, so that a sprout is not lost in an empty box.
  const view = lerp(64, 212, growth(c) ** 0.85)
  const box = Number(size) > 0 ? ` width="${f(size)}" height="${f(size)}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(view)} ${f(view)}"${box} aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">`
    + `<g transform="translate(${f(view / 2)} ${f(view - 7)})">${drawPlant(makePen(), kindOf(kind), c, seed)}</g></svg>`
}

// ---------------------------------------------------------------- the sky and its light

const SKIES = [
  // hour, text tone, then top, middle and horizon, the light (multiplies colors), the haze and how much of it
  [0, 'dark', '#101b3d', '#1b2b55', '#3a4c7c', '#a0b4e6', '#26386e', 0.24],
  [4, 'dark', '#131f45', '#253162', '#54598c', '#a5b6e6', '#2c3970', 0.23],
  [5, 'dark', '#232a5a', '#4a4377', '#c07f8c', '#bfb0d8', '#4c4980', 0.18],
  [6, 'light', '#f2dcd6', '#fbd3bd', '#ffc39a', '#fff1ea', '#fbb5a8', 0.09],
  [8, 'light', '#d2e6ea', '#e8eee2', '#fdebcd', '#fffaf0', '#fff0d4', 0.06],
  [11, 'light', '#bfe0e8', '#d3e9ea', '#eef5e6', '#ffffff', '#ffffff', 0],
  [15, 'light', '#c5e1e4', '#dcebe2', '#f8efd2', '#fffdf6', '#fff3d6', 0.03],
  [17, 'light', '#f1dfc3', '#fbd9ab', '#fdc384', '#fff3dd', '#ffc79a', 0.08],
  [18, 'light', '#f0c8b4', '#f8b994', '#fb9f74', '#ffe8d6', '#f59c8c', 0.13],
  [19, 'light', '#d3a5ba', '#eaa5a3', '#f79b79', '#f3cdc4', '#c9808c', 0.2],
  [20, 'dark', '#2d2c60', '#54447c', '#cf7a80', '#c4b2d6', '#4f4680', 0.18],
  [21, 'dark', '#18234e', '#2f3468', '#6a5a8c', '#abb5e2', '#303a72', 0.22],
  [22, 'dark', '#111c40', '#1e2d58', '#43507f', '#a2b5e6', '#283a70', 0.24],
  [24, 'dark', '#101b3d', '#1b2b55', '#3a4c7c', '#a0b4e6', '#26386e', 0.24]
]
const clock = hour => { const h = Number(hour); return Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12 }

// Between two hours of the same tone the sky blends; where the tone changes, it changes at once,
// so there is never an in-between sky that neither text color can be read on.
const skyAt = hour => {
  const h = clock(hour)
  const i = SKIES.findIndex((s, n) => h >= s[0] && h < SKIES[n + 1]?.[0])
  const a = SKIES[i], b = SKIES[i + 1], t = a[1] === b[1] ? (h - a[0]) / (b[0] - a[0]) : 0
  const [top, middle, low, light, haze] = [2, 3, 4, 5, 6].map(k => mix(a[k], b[k], t))
  const amount = lerp(a[7], b[7], t), lamp = rgb(light)
  return { tone: a[1], top, middle, low, tint: c => mix(hex(rgb(c).map((v, n) => v * lamp[n] / 255)), haze, amount) }
}
const skyColor = (sky, t) => t < 0.42 ? mix(sky.top, sky.middle, t / 0.42) : mix(sky.middle, sky.low, clamp((t - 0.42) / 0.3))

export const skyTone = hour => skyAt(hour).tone

// The color of the scene's whole bottom edge, so that the page can go on below it. By day the haze
// that softens far things is left out, or the earth would turn chalky.
export const earth = hour => {
  const sky = skyAt(hour)
  return sky.tone === 'dark' ? sky.tint('#54332a') : mix('#4b2d20', sky.tint('#4b2d20'), 0.35)
}

// ---------------------------------------------------------------- the seasons

const SEASONS = [
  { far: '#9fb9cd', mid: '#bdd2dd', mid2: '#d8e5e8', field: '#f1f1e6', edge: '#b3b58d', tree: '#54797a', tree2: '#7b9a98', soil: '#6a4a3b' },
  { far: '#a5c7c3', mid: '#a9cd9d', mid2: '#c4dc9f', field: '#e3ebb8', edge: '#86b168', tree: '#6da673', tree2: '#f0b3bd', soil: '#6b4836' },
  { far: '#90bcba', mid: '#82b583', mid2: '#a5c97e', field: '#d8e09a', edge: '#6a9f57', tree: '#467f5e', tree2: '#5f9c66', soil: '#6f4b36' },
  { far: '#b9b2b6', mid: '#cfae78', mid2: '#e2bf78', field: '#f2dda6', edge: '#b59a52', tree: '#c8713c', tree2: '#dd9a3f', soil: '#69442f' }
]
const seasonAt = month => {
  const m = clamp(Math.floor(Number(month)) || 1, 1, 12), q = (m - 1) / 3, i = Math.floor(q), a = SEASONS[i], b = SEASONS[(i + 1) % 4]
  const out = { winter: m === 12 || m <= 2, spring: m >= 3 && m <= 5, summer: m >= 6 && m <= 8 }
  for (const key in a) out[key] = mix(a[key], b[key], q - i)
  return out
}

// ---------------------------------------------------------------- the garden

export function scene(list, { hour = 12, month = 1, width = 360, height = 300, watered = [] } = {}) {
  const W = clamp(Number(width) || 360, 80, 6000), H = clamp(Number(height) || 300, 80, 4000)
  const sky = skyAt(hour), year = seasonAt(month), dark = sky.tone === 'dark', now = clock(hour)
  // The plants keep more of their own color than the land does, so they stand out at any hour.
  const pen = makePen(sky.tint), raw = makePen(), bright = makePen(c => mix(sky.tint(c), c, dark ? 0.32 : 0.3)), rnd = random(4211)
  const wet = new Set(Array.isArray(watered) || watered instanceof Set ? watered : [])
  const plants = (Array.isArray(list) ? list : []).slice(0, 3)
  const u = H / 300, ground = SOIL * H, cols = plants.length || 1
  let out = ''

  // Sky: a step for each small change of color, each reaching down behind the next, so no seams show.
  let last = null
  for (let i = 0; i < 150; i++) {
    const c = skyColor(sky, i / 200)
    if (last && rgb(c).every((v, n) => abs(v - rgb(last)[n]) < 3)) continue
    out += raw.fill(`M0 ${f(i / 200 * H)}H${f(W)}V${f(H * 0.8)}H0Z`, last = c)
  }

  // Stars and moon, or sun.
  const sunX = W * (cols === 2 ? 0.5 : 0.335)
  if (dark) {
    let small = '', large = ''
    for (let i = 0; i < Math.round(26 + W / 40); i++) {
      const y = rnd() * 0.55, at = `M${f(rnd() * W)} ${f(y * H)}h0`
      if (i % 4 || y < 0.35) small += at; else large += at
    }
    out += raw.line(small, '#cfd8f2', 1.1 * u, 0.6) + raw.line(large, '#fff3d0', 2 * u, 0.85)
    const x = sunX, y = 0.45 * H, r = 19 * u
    out += raw.fill(disc(x, y, r * 1.9), mix(skyColor(sky, 0.45), '#cfd6ef', 0.1)) + raw.fill(`M${f(x + r * 0.42)} ${f(y - r * 0.91)}A${f(r)} ${f(r)} 0 1 0 ${f(x + r * 0.91)} ${f(y + r * 0.42)}A${f(r * 0.85)} ${f(r * 0.85)} 0 0 1 ${f(x + r * 0.42)} ${f(y - r * 0.91)}Z`, '#f8eed3')
  } else {
    const noon = 1 - abs(now - 12) / 7
    const y = lerp(0.56, 0.47, clamp(noon * 1.3)) * H, r = 23 * u, here = skyColor(sky, 0.46)
    const core = mix('#fff6d6', now > 12 ? '#ffe2a6' : '#fff0c0', clamp(1 - noon * 1.6))
    out += raw.fill(disc(sunX, y, r * 2.5), mix(here, core, 0.28)) + raw.fill(disc(sunX, y, r * 1.65), mix(here, core, 0.5)) + raw.fill(disc(sunX, y, r), core)
  }

  // Clouds: long flat shapes, barely lighter than the sky.
  const cloud = (x, y, s, k) => {
    const c = mix(skyColor(sky, y), dark ? '#8d93c4' : '#ffffff', dark ? 0.16 * k : 0.5 * k)
    return `<g transform="translate(${f(x * W)} ${f(y * H)}) scale(${f(s * u)})"><g class="cloud">${raw.fill('M-52 0C-58 -9 -44 -15 -36 -11C-33 -24 -13 -28 -5 -17C3 -25 19 -22 21 -11C31 -17 47 -11 43 0Z', c)}</g></g>`
  }
  out += cloud(0.12, 0.2, 0.9, 0.7) + cloud(0.83, 0.15, 1.1, 0.8) + cloud(0.62, 0.36, 0.7, 1)
  if (W / H > 1.9) out += cloud(0.37, 0.12, 0.8, 0.6) + cloud(0.95, 0.38, 0.9, 1) + cloud(0.1, 0.42, 0.7, 1)

  // Hills. Each is a ridge that other things can stand on.
  const ridge = (y, amp, wave, phase) => x => H * (y + amp * sin(x / H * wave + phase) + amp * 0.45 * sin(x / H * wave * 2.3 + phase * 2.1))
  const land = (r, c) => {
    const n = max(7, Math.round(W / H * 6)), pts = Array.from({ length: n + 1 }, (_, i) => { const x = lerp(-8, W + 8, i / n); return [x, r(x)] })
    return pen.fill(`${open(pts)}L${f(W + 8)} ${f(H * 0.9)}L-8 ${f(H * 0.9)}Z`, c)
  }
  const far = ridge(0.56, 0.032, 2.6, 0.6), mid = ridge(0.645, 0.028, 2.1, 2.9), close = ridge(0.705, 0.02, 1.6, 5.2), field = ridge(0.755, 0.013, 1.3, 1.4)
  out += land(far, year.far) + land(x => far(x + H * 0.7) + H * 0.045, mix(year.far, year.mid, 0.45)) + land(mid, year.mid)

  const treesAt = list => {
    const shapes = new Map(), trunks = [], add = (c, d) => shapes.set(c, (shapes.get(c) || '') + d)
    for (const [x, r, s, kind] of list) {
      const k = s * u, p = (dx, dy) => `${f(x + dx * k)} ${f(r(x) + 2 * u + dy * k)}`
      if (kind === 2) { // a pine, with snow in winter
        for (const i of [0, 1, 2]) add(year.tree, `M${p(-7 + i * 1.6, -3 - i * 6)}L${p(0, -14 - i * 6)}L${p(7 - i * 1.6, -3 - i * 6)}Z`)
        trunks.push(`M${p(0, 0)}L${p(0, -4)}`)
        if (year.winter) add('#f2f5f2', `M${p(-3, -18.5)}L${p(0, -26)}L${p(1.5, -21)}ZM${p(-5.4, -9)}L${p(-2.4, -14)}L${p(1, -10.5)}Z`)
      } else {
        const c = kind ? year.tree2 : year.tree
        const crown = (dx, dy, rx, ry) => `M${p(dx - rx, dy)}a${f(rx * k)} ${f(ry * k)} 0 1 1 ${f(2 * rx * k)} 0a${f(rx * k)} ${f(ry * k)} 0 1 1 ${f(-2 * rx * k)} 0Z`
        trunks.push(`M${p(0, 0)}L${p(0, -9)}`)
        add(c, crown(0, -14, 6.6, 8.6)); add(mix(c, '#ffffff', 0.2), crown(-1.6, -16, 4, 5.4))
      }
    }
    return pen.line(trunks.join(''), '#6d5647', 1.4 * u) + [...shapes].map(([c, d]) => pen.fill(d, c)).join('')
  }
  // Small woods on the far slope, more of them on wide screens.
  const woods = []
  for (let i = 0; i < Math.round(W / H * 2.6) + 1; i++) {
    const n = 2 + i % 3
    for (let j = 0; j < n; j++) woods.push([W * ((i * 0.618 + 0.07) % 1) + (j - n / 2) * 11 * u, mid, 0.62 + (i * 3 + j * 5) % 4 * 0.09, year.winter || (i + j) % 3 === 0 ? 2 : (i + j) % 2])
  }
  out += treesAt(woods)
  out += land(close, year.mid2)
  // Rows across the near slope.
  let rows = ''
  for (let i = 1; i < 4; i++) rows += open(Array.from({ length: 8 }, (_, n) => { const x = lerp(-8, W + 8, n / 7); return [x, close(x) + (i * i * 2.4 + 3) * u] }))
  out += pen.line(rows, mix(year.mid2, year.mid, 0.6), 1.1 * u)

  // A cottage between two plants, its windows lit at night.
  const hx = W * (cols === 2 ? (W / H > 2 ? 0.6 : 0.5) : cols === 1 ? 0.8 : 0.668), hy = close(hx) + 3 * u, b = 1.15 * u
  const box = (x, y, w, h) => `M${f(hx + x * b)} ${f(hy + y * b)}h${f(w * b)}v${f(h * b)}h${f(-w * b)}Z`
  const at = (x, y) => `${f(hx + x * b)} ${f(hy + y * b)}`
  out += treesAt([[hx - 15 * b, close, 0.95, 2], [hx + 18 * b, close, 0.8, year.winter ? 2 : 0]])
    + pen.fill(box(4, -25, 3.5, 10), '#9a5a48')
    + pen.fill(`M${at(-9, 0)}L${at(-9, -11)}L${at(-3, -18)}L${at(3, -11)}L${at(3, 0)}Z`, '#fbf3e2') + pen.fill(box(3, -12, 9, 12), '#e6d6bf')
    + pen.fill(`M${at(-3, -20)}L${at(9, -20)}L${at(14, -10.5)}L${at(3, -10.5)}Z`, year.winter ? '#f4f6f3' : '#b5604a') + pen.line(`M${at(-10.5, -10.5)}L${at(-3, -19.5)}L${at(3.5, -10.5)}`, '#8f4638', 1.7 * b)
    + raw.fill(box(-5, -8, 4, 4) + box(6, -8, 3.6, 4), dark ? '#ffd873' : sky.tint('#7fa3ad'))

  // The field behind the bed stays pale, so that small green things stand out against it.
  out += land(field, year.field)
  const clear = x => plants.every((_, i) => abs(x - spot(i, cols) * W) > 46 * u)
  let blades = ''
  const tufts = Math.round(W / (26 * u))
  for (let i = 0; i < tufts; i++) {
    const x = (i + 0.2 + rnd() * 0.6) / tufts * W, y = lerp(0.79, 0.845, rnd()) * H, s = (2.5 + rnd() * 3) * u
    blades += `M${f(x)} ${f(y)}l${f(-s * 0.5)} ${f(-s)}M${f(x + 2 * u)} ${f(y)}l${f(s * 0.3)} ${f(-s * 1.2)}`
  }
  out += pen.line(blades, mix(year.field, year.edge, 0.55), 1.2 * u)

  // The bed, with grass along its far edge. Its lowest part is one flat color that the page continues.
  const soil = { mid: year.soil, dark: mix(year.soil, '#2a1712', 0.45), lit: mix(year.soil, '#d9a77a', 0.3), wet: mix(year.soil, '#2b1a18', 0.5) }
  const edge = x => ground + (sin(x / (31 * u)) * 0.8 + sin(x / (13 * u) + 1) * 0.5) * u
  const grass = ['', '']
  for (let x = -4 * u; x < W; x += (4.8 + rnd() * 4) * u * (W / H > 2 ? 1.3 : 1)) {
    const s = (4 + rnd() * 6) * u * (clear(x) ? 1.25 : 0.7)
    grass[rnd() < 0.5 ? 0 : 1] += `M${f(x)} ${f(edge(x) + 2 * u)}q${f((rnd() - 0.5) * 2 * u)} ${f(-s * 0.6)} ${f((rnd() - 0.5) * 6 * u)} ${f(-s)}`
  }
  out += pen.line(grass[0], year.edge, 2 * u) + pen.line(grass[1], mix(year.edge, '#1f4f3c', 0.25), 1.8 * u)
  const n = max(8, Math.round(W / (30 * u)))
  const top = Array.from({ length: n + 1 }, (_, i) => { const x = lerp(-6, W + 6, i / n); return [x, edge(x)] })
  const layer = (y, sway, phase, c) => raw.fill(`${open(top.map(([x], i) => [x, y * H + sin(i * 1.7 + phase) * sway * u]))}V${f(H + 2)}H-6Z`, c)
  const base = earth(hour)
  out += pen.fill(`${open(top)}V${f(H + 2)}H-6Z`, soil.mid) + pen.line(open(top.map(([x, y]) => [x, y + 1.5 * u])), soil.lit, 1.6 * u)
    + layer(0.91, 1.3, 2, mix(pen.ink(soil.mid), base, 0.5)) + layer(0.95, 1.6, 0, base)
  let crumbs = '', stones = '', light = ''
  for (let i = 0; i < W / (11 * u); i++) {
    const x = rnd() * W, y = lerp(0.882, 0.972, rnd()) * H, k = rnd()
    if (k < 0.5) crumbs += `M${f(x)} ${f(y)}h${f((1 + rnd() * 4) * u)}`
    else if (k < 0.85) light += `M${f(x)} ${f(y)}h${f(rnd() * 3 * u)}`
    else stones += `M${f(x - 3 * u)} ${f(y)}q${f(u)} ${f(-3.6 * u)} ${f(3.6 * u)} ${f(-2.8 * u)}q${f(3 * u)} ${f(0.8 * u)} ${f(2.6 * u)} ${f(2.8 * u)}Z`
  }
  out += pen.line(crumbs, soil.dark, 1.7 * u) + raw.line(light, mix(base, pen.ink(soil.lit), 0.55), 1.5 * u) + raw.fill(stones, mix(base, pen.ink('#b9a79a'), 0.6))

  // Little wildflowers fill the gaps, where there is room.
  out += wildflowers(pen, year, W, u, edge, clear, rnd)

  if (W / H > 2 && cols > 1) out += `<g transform="translate(${f((spot(0, cols) + spot(1, cols)) / 2 * W + 10 * u)} ${f(ground + 2 * u)}) scale(${f(u * 0.95)})">${wateringCan(pen)}</g>`

  // The plants. They keep clear of the top third, where the page writes.
  // Young ones are drawn larger than life, so that the first weeks can be seen from across the garden.
  const scale = min((SOIL - 0.35) * H / FULL, W / cols / (2 * HALF + 2))
  plants.forEach((p, i) => {
    const s = p && typeof p === 'object' ? p : {}, kind = kindOf(s.plant), isWet = wet.has(s.id)
    out += `<g transform="translate(${f(spot(i, cols) * W)} ${f(ground + 1)}) scale(${Math.round(scale * 1000) / 1000})">`
      + `<g transform="scale(${Math.round(1000 + 750 * (1 - growth(s.count)) ** 2) / 1000})">`
      + drawPlant(bright, kind, s.count, hash(s.id ?? i) % 9973 + 1, soil, isWet, pen) + (isWet ? drops(bright, dark) : '') + '</g>' + marker(bright, kind) + '</g>'
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(W)} ${f(H)}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${out}</svg>`
}

const wateringCan = pen => pen.line('M15 -21C28 -25 31 -10 16 -6M-9 -22C-7 -33 9 -33 11 -22', '#3f7378', 2.6)
  + pen.line('M-12 -7L-27 -21', '#4f8a8e', 4.2) + pen.fill('M-31 -19L-24 -26L-22.5 -24.5L-29.5 -17.5Z', '#3f7378')
  + pen.fill('M-13 -22H15L17 0H-15Z', '#4f8a8e') + pen.fill('M6 -22H15L17 0H7Z', '#3f7378') + pen.fill('M-13 -22H-7L-8.5 0H-15Z', '#7fb3ae') + pen.line('M-14 -15.5H16', '#e9d9b5', 1.6)

const wildflowers = (pen, year, W, u, edge, clear, rnd) => {
  let stems = '', leaves = '', hearts = ''
  const petals = [[year.winter ? '#ffffff' : year.spring ? '#fff3f4' : year.summer ? '#ffffff' : '#f0a24a', ''], [year.winter ? '#e8eef5' : year.spring ? '#f7c9d2' : year.summer ? '#f6b9a0' : '#d9694a', '']]
  for (let x = 20 * u; x < W - 12 * u; x += (16 + rnd() * 30) * u) {
    const tall = (9 + rnd() * 9) * u, lean = (rnd() - 0.5) * 6 * u, tone = petals[rnd() < 0.6 ? 0 : 1], y = edge(x) + 2 * u
    if (!clear(x)) continue
    const tx = x + lean, ty = y - tall
    stems += `M${f(x)} ${f(y)}Q${f(x)} ${f(y - tall * 0.6)} ${f(tx)} ${f(ty)}`
    leaves += sliver(x, y, 6 * u, lean > 0 ? -150 : -30, 1.5 * u).all
    if (year.winter) tone[1] += `M${f(tx)} ${f(ty - u)}q${f(-3.4 * u)} ${f(3 * u)} ${f(-1.6 * u)} ${f(6 * u)}q${f(1.6 * u)} ${f(-1.4 * u)} ${f(3.2 * u)} 0q${f(1.8 * u)} ${f(-3 * u)} ${f(-1.6 * u)} ${f(-6 * u)}Z` // snowdrops hang their heads
    else { tone[1] += blossom(tx, ty, 2.9 * u, x); hearts += `M${f(tx)} ${f(ty)}h0` }
  }
  return pen.line(stems, GREEN.mid, 1.1 * u) + pen.fill(leaves, GREEN.mid) + petals.map(([c, d]) => year.winter ? pen.fill(d, c) : pen.line(d, c, 3 * u)).join('') + pen.line(hearts, '#f2b93b', 2 * u)
}

// A wooden tag with a picture of what is planted there.
const PICTURES = {
  sunflower: pen => pen.line(blossom(0, 0, 4.6), '#f2b322', 4.8) + pen.fill(disc(0, 0, 1.9), '#6b3a1c'),
  tomato: pen => pen.fill(disc(0, 0.4, 3.8), '#e2452f') + pen.line('M-2 -3.2h4M0 -3.2v-1.8', '#2f7a46', 1.3),
  cherry: pen => pen.line('M-2.2 1.5Q-1 -3 1 -4.5Q2.4 -2 2.4 2', '#5d7f3f', 0.9) + pen.fill(disc(-2.3, 2, 2.3) + disc(2.4, 2.4, 2.3), '#c8324a'),
  lavender: pen => pen.line('M0 4.5V-1', '#5f8a6c', 1.1) + pen.line('M0 -4v0M-1.3 -1.8h2.6M-1.5 .5h3', '#7c5cc4', 2.2),
  cactus: pen => pen.line('M0 4V-3M-3 -1V1H0M3 -2.5V0H0', '#2f7d5c', 2.2),
  oak: pen => acorn(pen, 0, -2.4, 2.7, 90)
}
const marker = (pen, kind) => '<g transform="translate(-48 0) rotate(-4) scale(1.3)">'
  + pen.fill('M-1.6 5L-1.3 -14H1.3L1.6 5Z', '#a87a4d')
  + pen.fill('M-8 -24.5Q-8 -26 -6.5 -26H6.5Q8 -26 8 -24.5V-13.5Q8 -12 6.5 -12H-6.5Q-8 -12 -8 -13.5Z', '#c39765')
  + pen.fill('M-8 -24.5Q-8 -26 -6.5 -26H6Q7 -26 7 -25V-14.5Q7 -13.3 5.8 -13.3H-6.5Q-8 -13.3 -8 -14.5Z', '#f1dcb3')
  + `<g transform="translate(-.5 -19.5)">${PICTURES[kind](pen)}</g></g>`

const drops = (pen, dark) => {
  const one = (x, y, r) => `<g transform="translate(${x} ${y})"><g class="drop">`
    + pen.fill(`M0 ${f(-r * 1.9)}C${f(r * 0.5)} ${f(-r * 0.9)} ${f(r)} ${f(-r * 0.3)} ${f(r)} ${f(r * 0.3)}A${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r * 0.3)}C${f(-r)} ${f(-r * 0.3)} ${f(-r * 0.5)} ${f(-r * 0.9)} 0 ${f(-r * 1.9)}Z`, dark ? '#9fd4f2' : '#3f9fc9')
    + pen.line(`M${f(-r * 0.45)} ${f(r * 0.25)}q0 ${f(r * 0.4)} ${f(r * 0.4)} ${f(r * 0.5)}`, '#e6f7ff', r * 0.28) + '</g></g>'
  return pen.line('M-22 .5h7M-10 2.5h4M9 1h9M22 2.5h3', dark ? '#8db4dc' : '#9fc9d8', 1.3)
    + one(-19, -15, 3) + one(18, -19, 3.4) + one(27, -9, 2.3) + one(-12, -27, 2.2)
}
