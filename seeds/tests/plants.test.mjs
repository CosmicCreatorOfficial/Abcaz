import test from 'node:test'
import assert from 'node:assert/strict'
import { PLANTS, SOIL, earth, growth, plant, scene, skyTone, spot, stage } from '../src/plants.js'

const KINDS = ['sunflower', 'tomato', 'cherry', 'lavender', 'cactus', 'oak']
const garden = (count, kinds = KINDS.slice(0, 3)) => kinds.map((k, i) => ({ id: 'abc'[i], plant: k, count }))
const PHONE = { width: 360, height: 300, hour: 12, month: 1 }, WIDE = { width: 1280, height: 420, hour: 12, month: 7 }
const HOURS = Array.from({ length: 97 }, (_, i) => i / 4)

const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
const luminance = hex => {
  const [r, g, b] = channels(hex).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

// The highest point and the widest reach of a plant, in its own units, from the ends of its strokes.
const reach = svg => {
  const swaying = svg.slice(svg.indexOf('class="sway"'))
  let top = 0, side = 0
  for (const [, d] of swaying.matchAll(/ d="([^"]+)"/g)) {
    let x = 0, y = 0, sx = 0, sy = 0
    for (const [, cmd, body] of d.matchAll(/([a-z])([^a-z]*)/g)) {
      const n = (body.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number), size = { m: 2, l: 2, h: 1, v: 1, q: 4, c: 6, a: 7, z: 1 }[cmd]
      if (cmd === 'z') { x = sx; y = sy }
      for (let i = 0; i < n.length; i += size) {
        if (cmd === 'h') x += n[i]
        else if (cmd === 'v') y += n[i]
        else { x += n[i + size - 2]; y += n[i + size - 1] }
        if (cmd === 'm' && !i) { sx = x; sy = y }
        top = Math.max(top, -y); side = Math.max(side, Math.abs(x))
      }
    }
  }
  return { top, side }
}

test('there are six plants, each with a name and an accent that shows on cream', () => {
  assert.deepEqual(Object.keys(PLANTS), KINDS)
  for (const { name, color } of Object.values(PLANTS)) {
    assert.ok(name)
    assert.match(color, /^#[0-9a-f]{6}$/)
    assert.ok(contrast(color, '#fff8ec') >= 3, `${name} ${contrast(color, '#fff8ec').toFixed(2)}`)
  }
})

test('growth starts at 0, ends at 1, always rises and is quick at first', () => {
  assert.equal(growth(0), 0)
  assert.equal(growth(365), 1)
  for (let c = 1; c <= 365; c++) assert.ok(growth(c) > growth(c - 1))
  for (const [c, g] of [[1, 0.05], [7, 0.14], [30, 0.29], [100, 0.52]]) assert.ok(Math.abs(growth(c) - g) < 0.01)
})

test('odd counts are clamped', () => {
  for (const odd of [-5, NaN, undefined, null, 'x', {}]) { assert.equal(growth(odd), 0); assert.equal(stage(odd), 'Seed'); assert.equal(plant('oak', odd), plant('oak', 0)) }
  for (const many of [366, 5000, Infinity]) { assert.equal(growth(many), 1); assert.equal(plant('oak', many), plant('oak', 365)) }
  assert.equal(plant('oak', 7.9), plant('oak', 7))
})

test('stages come in order', () => {
  const seen = []
  for (let c = 0; c <= 365; c++) if (seen.at(-1) !== stage(c)) seen.push(stage(c))
  assert.deepEqual(seen, ['Seed', 'Sprout', 'Seedling', 'Young plant', 'In bud', 'In bloom', 'Full grown'])
})

test('the same input gives the same drawing', () => {
  for (const k of KINDS) assert.equal(plant(k, 88, { seed: 3, size: 90 }), plant(k, 88, { seed: 3, size: 90 }))
  assert.equal(scene(garden(120), { ...WIDE, watered: ['b'] }), scene(garden(120), { ...WIDE, watered: ['b'] }))
})

test('every day looks different from the day before', () => {
  for (const k of KINDS) for (let c = 1; c <= 365; c++) {
    const inside = n => scene([{ id: 'a', plant: k, count: n }], PHONE)
    if (c <= 60 || c % 20 === 0) assert.notEqual(inside(c), inside(c - 1), `${k} ${c}`)
  }
})

test('plants grow taller through the year and stay inside their space', () => {
  for (const k of KINDS) {
    // Scenes draw young plants larger, as `larger` does here.
    const tall = [1, 7, 30, 100, 200, 365].map(c => reach(plant(k, c)))
    tall.forEach((t, i) => assert.ok(!i || t.top > tall[i - 1].top, `${k} ${tall.map(v => v.top.toFixed(0))}`))
    for (const seed of [1, 2, 77, 4096]) for (let c = 1; c <= 365; c += 7) {
      const { top, side } = reach(plant(k, c, { seed })), larger = 1 + 0.75 * (1 - growth(c)) ** 2
      assert.ok(top * larger <= 197, `${k} at ${c} is ${top * larger} tall`)
      assert.ok(side * larger <= 77, `${k} at ${c} with seed ${seed} reaches ${side * larger}`)
    }
  }
})

test('drawings are plain, still, hidden from screen readers and hold no ids', () => {
  const all = [...KINDS.flatMap(k => [0, 1, 30, 365].map(c => plant(k, c))), scene(garden(365), { ...WIDE, watered: ['a'] }), scene(garden(50, KINDS.slice(3)), { ...PHONE, hour: 22 })]
  for (const svg of all) {
    assert.match(svg, /^<svg [^>]*aria-hidden="true"/)
    assert.doesNotMatch(svg, /<(script|style|foreignObject|image|use|a)\b|\son\w+=|href|url\(|\sid=/i)
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/)
    assert.equal((svg.match(/<g\b/g) || []).length, (svg.match(/<\/g>/g) || []).length)
  }
})

test('unknown plants are sunflowers, and nothing a person typed reaches the drawing', () => {
  for (const odd of ['rose', '', undefined, 'toString', '__proto__']) assert.equal(plant(odd, 40), plant('sunflower', 40))
  const nasty = '"><script>'
  assert.ok(!scene([{ id: nasty, plant: nasty, count: nasty }], { ...PHONE, hour: nasty, month: nasty, width: nasty, watered: [nasty] }).includes('script'))
  for (const odd of [undefined, null, [], [null], [{}]]) assert.match(scene(odd, PHONE), /<\/svg>$/)
})

test('one to three plants are spread evenly, and only watered ones are wet', () => {
  assert.equal(spot(0, 1), 0.5)
  assert.deepEqual([0, 1].map(i => spot(i, 2)), [0.25, 0.75])
  assert.ok(spot(0, 3) > 0.15 && spot(2, 3) < 0.85 && spot(1, 3) === 0.5)
  assert.ok(SOIL === 0.86)
  const svg = scene(garden(20), { ...PHONE, watered: ['a', 'c', 'zzz'] })
  assert.equal(svg.match(/class="sway"/g).length, 3)
  assert.equal(svg.match(/class="drop"/g).length, 8)
  assert.ok(svg.match(/class="cloud"/g).length >= 3)
  assert.ok(!scene(garden(20), PHONE).includes('class="drop"'))
})

test('scenes stay small and quick', () => {
  for (const kinds of [KINDS.slice(0, 3), KINDS.slice(3)]) {
    assert.ok(scene(garden(365, kinds), { ...PHONE, width: 390, height: 380, watered: ['a'] }).length < 62e3)
    assert.ok(scene(garden(365, kinds), { ...WIDE, watered: ['a'] }).length < 72e3)
  }
  const start = performance.now()
  for (let i = 0; i < 20; i++) scene(garden(365), WIDE)
  assert.ok((performance.now() - start) / 20 < 30)
})

test('text on the top of the sky can be read at every hour', () => {
  for (const hour of HOURS) {
    const tone = skyTone(hour), ink = tone === 'light' ? '#10231a' : '#ffffff'
    assert.ok(tone === 'light' || tone === 'dark')
    const svg = scene([], { ...WIDE, hour })
    const sky = [...svg.matchAll(/<path d="m0 (\d*\.?\d*)h[^"]*z" fill="(#\w+)"/g)].filter(([, y]) => Number(y) < 0.36 * WIDE.height).map(m => m[2])
    const clouds = [...svg.matchAll(/class="cloud"><path [^>]*fill="(#\w+)"/g)].map(m => m[1])
    assert.ok(sky.length > 3 && clouds.length > 2)
    for (const c of [...sky, ...clouds]) assert.ok(contrast(ink, c) >= 4.5, `${hour}: ${ink} on ${c}`)
  }
  for (const odd of [NaN, undefined, 'x']) assert.equal(skyTone(odd), skyTone(12))
  assert.equal(skyTone(25), skyTone(1))
})

test('the bottom edge is one dark earth color that cream text can be read on', () => {
  for (const hour of HOURS) {
    const soil = earth(hour)
    assert.match(soil, /^#[0-9a-f]{6}$/)
    assert.ok(contrast('#fff8ec', soil) >= 7, `${hour}: ${soil}`)
    for (const month of [1, 7]) assert.ok(scene(garden(10), { ...PHONE, hour, month }).includes(`fill="${soil}"`))
  }
})
