import {hash} from '../core/geometry'
import {houseShape, ROOF_RATIO, roofParts, type Item, type ItemKind} from '../core/items'
import {LINE, mix, type Pen} from './pen'

export type Draw = (p: Pen, i: Item) => void

const ROOFS = ['#c2604a', '#4f7aa3', '#c98b45', '#5b8f6a', '#80699f', '#b8627a', '#3f8585']
/** 各城鎮的屋頂與牆面色票 */
const HOUSE = {
  flower: {
    roof: ['#c2604a', '#4f7aa3', '#d9a03f', '#5b8f6a', '#80699f', '#c95f86', '#3f8585', '#de7a3c', '#55618f', '#8a9a46', '#a85560', '#4fa08a'],
    wall: ['#f7ecd2', '#f7f6f0', '#f6cfae', '#cfe4f4', '#f5cdd5', '#d3ecc8', '#fbe59a', '#ded3f0', '#f0b49c', '#bfe0d6']
  },
  harbor: {
    roof: ['#d0684a', '#2f6c9e', '#2f9a9a', '#e0735f', '#3d4f86', '#e89a46', '#6b8fb5', '#b64a52'],
    wall: ['#fbf8ef', '#a9dbe0', '#fbdc7c', '#f4a08a', '#a8cdf0', '#f8c4a8', '#bfe8cd', '#f6e7c4']
  },
  snow: {
    roof: ['#9c3f42', '#2f6150', '#4a618c', '#6f4a3a', '#6d4a74', '#4d5563', '#b0603a'],
    wall: ['#b9855a', '#d8a86a', '#8f6247', '#efe3cc', '#b4554a', '#a9bccd', '#dcc6a4']
  }
}
/** 依位置挑一個固定的選項 */
const byPlace = <T,>(list: readonly T[], i: Item, seed: number) => list[Math.floor(hash(Math.round(i.x), Math.round(i.y), seed) * list.length)]
const DOORS = ['#557fa6', '#a8523f', '#5d8a55', '#7a628f', '#b07a3a']
const CARS = ['#e8b84a', '#d4654f', '#5a9fc4', '#7dab68', '#9a80b8']
const PETALS = ['#ffffff', '#f28fae', '#f7cf52', '#b99add', '#ea7560']
const WOOD = '#a87a50'
const STONE = '#c6c0b8'
const GLASS = '#a9d8ea'

/** k < 0 變深（偏冷），k > 0 變亮（偏暖）。 */
export const tone = (hex: string, k: number) => (k < 0 ? mix(hex, '#2b2f55', -k) : mix(hex, '#fff8e0', k))
const pick = <T,>(list: readonly T[], n = 0) => list[n % list.length]

/** 石磚鋪面：每塊顏色略有深淺。 */
function paving(p: Pen, i: Item, base: string, bw: number, bh: number, r: number) {
  p.rr(i.x, i.y, i.w, i.h, r, tone(base, -0.12))
  p.clip(() => {
    for (let row = 0; row * bh < i.h; row++)
      for (let k = -1; k * bw < i.w; k++) {
        const v = p.rnd(k + i.x, row + i.y, 5)
        p.rr(i.x + k * bw + (row % 2 ? bw / 2 : 0) + 2, i.y + row * bh + 2, bw - 4, bh - 4, 6, tone(base, v > 0.75 ? 0.3 : v < 0.2 ? -0.07 : 0.06), 0)
      }
  })
}

const road: Draw = (p, i) => {
  const flat = i.w >= i.h
  const side = 30
  p.rr(i.x, i.y, i.w, i.h, 0, '#ddd3bf', 0)
  const len = flat ? i.w : i.h
  // 人行道磚縫
  for (let d = 0; d < len; d += 34) {
    const o = d + 0.5
    if (flat) {
      p.stroke([i.x + o, i.y, i.x + o, i.y + side], '#bdb19b', 2)
      p.stroke([i.x + o + 17, i.y + i.h - side, i.x + o + 17, i.y + i.h], '#bdb19b', 2)
    } else {
      p.stroke([i.x, i.y + o, i.x + side, i.y + o], '#bdb19b', 2)
      p.stroke([i.x + i.w - side, i.y + o + 17, i.x + i.w, i.y + o + 17], '#bdb19b', 2)
    }
  }
  const lane = flat ? {x: i.x, y: i.y + side, w: i.w, h: i.h - side * 2} : {x: i.x + side, y: i.y, w: i.w - side * 2, h: i.h}
  p.rr(lane.x, lane.y, lane.w, lane.h, 0, '#a8a49f', 0)
  for (let k = 0; k < (lane.w * lane.h) / 1500; k++)
    p.el(lane.x + p.rnd(k, i.x + 1, 11) * lane.w, lane.y + p.rnd(k, i.y + 2, 12) * lane.h, 3, 1.6, k % 2 ? '#9a9692' : '#b8b4ae', 0)
  const edge = (a: number, w: number, c: string) =>
    p.stroke(flat ? [i.x, i.y + a, i.x + i.w, i.y + a] : [i.x + a, i.y, i.x + a, i.y + i.h], c, w)
  const across = flat ? i.h : i.w
  for (const a of [side, across - side]) {
    edge(a, 9, LINE)
    edge(a, 4, '#fffaf0')
  }
  edge(0, 3.5, LINE)
  edge(across, 3.5, LINE)
  for (let d = 24; d < len - 50; d += 92)
    flat ? p.rr(i.x + d, i.y + i.h / 2 - 5, 48, 10, 5, '#efe9d8', 0) : p.rr(i.x + i.w / 2 - 5, i.y + d, 10, 48, 5, '#efe9d8', 0)
  // 人孔蓋
  for (let d = 330; d < len - 60; d += 560) {
    const x = flat ? i.x + d : i.x + i.w * 0.34
    const y = flat ? i.y + i.h * 0.66 : i.y + d
    p.el(x, y, 21, 14, '#8a8784', 3)
    p.stroke([x - 11, y - 3, x + 11, y - 3], LINE, 2)
    p.stroke([x - 11, y + 4, x + 11, y + 4], LINE, 2)
  }
}

/** 十字路口：蓋在道路交會處，四邊是斑馬線。 */
const cross: Draw = (p, i) => {
  p.rr(i.x + 1, i.y + 1, i.w - 2, i.h - 2, 0, '#a8a49f', 0)
  for (let d = 40; d < i.w - 44; d += 28)
    for (const y of [i.y + 6, i.y + i.h - 32]) p.rr(i.x + d, y, 15, 26, 4, '#efe9d8', 0)
  for (let d = 40; d < i.h - 44; d += 28)
    for (const x of [i.x + 6, i.x + i.w - 32]) p.rr(x, i.y + d, 26, 15, 4, '#efe9d8', 0)
  const m = [i.x + i.w / 2, i.y + i.h / 2]
  p.el(m[0], m[1], 19, 15, '#8a8784', 3)
  p.el(m[0], m[1], 9, 7, '#a8a49f', 2)
}

/** 同一個街區的鋪面同色，不同街區換一種石材。 */
const blockPick = (list: readonly string[], i: Item, seed: number) => list[Math.floor(hash(Math.floor((i.x + i.w / 2) / 1200), Math.floor((i.y + i.h / 2) / 900), seed) * list.length)]

const plaza: Draw = (p, i) => {
  const base = blockPick(['#e2cfae', '#dcab94', '#c3c6cc', '#cf9a78', '#cbd0ae', '#e8d29a'], i, 631)
  paving(p, i, base, 58, 38, 26)
  p.outline(i.x + 9, i.y + 9, i.w - 18, i.h - 18, 19, tone(base, 0.55), 5)
}
const path: Draw = (p, i) => paving(p, i, blockPick(['#d6c4a4', '#c9b49a', '#bfc0bd', '#d2a98c'], i, 632), 34, 24, 10)

/** 雪地花圃：覆雪的常綠灌木與紅莓果。 */
const berries: Draw = (p, i) => {
  p.rr(i.x, i.y, i.w, i.h, 12, '#8a6446')
  p.rr(i.x + 5, i.y + 5, i.w - 10, i.h - 10, 8, '#eef4f8', 0)
  for (let x = i.x + 17; x < i.x + i.w - 12; x += 24)
    for (let y = i.y + 15; y < i.y + i.h - 8; y += 22) {
      p.el(x, y, 11, 8, '#4f8060', 2)
      p.el(x - 2, y - 4, 7, 3.5, '#ffffff', 0)
      p.el(x + 4, y + 2, 2.8, 2.8, '#d4453f', 0)
      p.el(x - 5, y + 3, 2.8, 2.8, '#d4453f', 0)
    }
}

const flowers: Draw = (p, i) => {
  if (p.snowy) return berries(p, i)
  p.rr(i.x, i.y, i.w, i.h, 12, '#8a6446')
  p.rr(i.x + 5, i.y + 5, i.w - 10, i.h - 10, 8, '#6f9f4c', 0)
  const cols = Math.floor((i.w - 14) / 17)
  const rows = Math.max(1, Math.floor((i.h - 10) / 15))
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const x = i.x + 15 + k * 17 + (r % 2) * 6
      const y = i.y + 13 + r * 15 + p.rnd(k, r + i.x, 3) * 4
      if (x > i.x + i.w - 9) continue
      p.stroke([x - 5, y + 6, x, y + 2, x + 5, y + 6], '#4f8a3f', 2)
      p.flower(x, y, pick(PETALS, Math.floor(p.rnd(k + i.y, r, 4) * 5)))
    }
}

const pond: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const cy = i.y + i.h / 2
  p.el(cx, cy, i.w / 2 - 4, i.h / 2 - 4, '#cdbb92')
  p.el(cx, cy, i.w / 2 - 17, i.h / 2 - 15, '#58aed2', 3)
  p.el(cx, cy + 5, i.w / 2 - 30, i.h / 2 - 26, '#7cc6e2', 0)
  for (let k = 0; k < 4; k++) {
    const x = cx + (p.rnd(k, i.x, 1) - 0.5) * i.w * 0.5
    const y = cy + (p.rnd(k, i.y, 2) - 0.5) * i.h * 0.45
    p.stroke([x - 13, y, x - 4, y - 3, x + 4, y, x + 13, y - 3], '#e8faff', 2.5)
  }
  for (const [dx, dy] of [[-0.24, 0.12], [0.2, -0.16], [0.26, 0.14]]) {
    p.el(cx + dx * i.w, cy + dy * i.h, 15, 9, '#5f9f50', 2.5)
    p.flower(cx + dx * i.w + 3, cy + dy * i.h - 3, '#ffb3cf')
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + p.rnd(k, i.x, 6) * 0.2
    p.el(cx + Math.cos(a) * (i.w / 2 - 8), cy + Math.sin(a) * (i.h / 2 - 8), 9 + p.rnd(k, 2) * 4, 7, k % 3 ? STONE : '#aaa59f', 2.5)
  }
}

function windowAt(p: Pen, x: number, y: number, w: number, h: number, shutter?: string, box = true) {
  if (shutter)
    for (const sx of [x - 13, x + w + 2]) {
      p.rr(sx, y - 2, 11, h + 4, 3, shutter, 2.5)
      for (let k = 6; k < h; k += 7) p.stroke([sx + 3, y + k, sx + 8, y + k], tone('#5b4038', 0.2), 1.3)
    }
  p.rr(x - 3, y - 3, w + 6, h + 6, 6, '#ffffff', 2.5)
  p.rr(x + 1, y + 1, w - 2, h - 2, 3, GLASS, 0)
  p.poly([x + 4, y + h - 4, x + w * 0.42, y + 3, x + w * 0.66, y + 3, x + w * 0.28, y + h - 4], 'rgba(255,255,255,.65)', 0)
  p.stroke([x + w / 2, y, x + w / 2, y + h], '#ffffff', 3.5)
  p.stroke([x, y + h / 2, x + w, y + h / 2], '#ffffff', 3.5)
  if (!box) return
  p.rr(x - 7, y + h + 4, w + 14, 9, 4, WOOD, 2.5)
  for (let k = 0; k < Math.floor(w / 9) + 1; k++) p.el(x + k * 9, y + h + 2, 4.5, 4.5, k % 2 ? '#5b9a4c' : pick(PETALS, k + (x | 0)), 1.3)
}

function roofShape(p: Pen, i: Item, color: string) {
  const {x, w} = i
  const {shape} = houseShape(i)
  const parts = roofParts(i)
  const top = parts[0].y
  const bottom = i.y + i.h * ROOF_RATIO
  const first = parts[0]
  const outline = [first.x + first.taper, top, first.x + first.w - first.taper, top]
  if (shape === 'barn') outline.push(first.x + first.w, parts[1].y)
  outline.push(x + w - (shape === 'flat' ? 10 : 3), bottom, x + (shape === 'flat' ? 10 : 3), bottom)
  if (shape === 'flat') outline.splice(0, 4, first.x, top, first.x + first.w, top)
  if (shape === 'barn') outline.push(first.x, parts[1].y)
  if (shape === 'flat') rooftop(p, i, top, color)
  p.poly(outline, color)
  p.clip(() => {
    if (shape === 'flat') {
      // 平屋頂鋪大塊防水磚
      for (let ry = top; ry < bottom; ry += 24) p.stroke([x, ry, x + w, ry], tone(color, -0.2), 1.5)
      for (let rx = x + 30; rx < x + w; rx += 46) p.stroke([rx, top, rx, bottom], tone(color, -0.2), 1.2)
      return
    }
    const round = hash(Math.round(x), Math.round(i.y), 603) > 0.6
    for (let r = 0, ry = top; ry < bottom; ry += 11, r++) {
      for (let rx = x + (r % 2) * 9 - 18; rx < x + w; rx += 18) {
        const v = p.rnd(rx, r, 9)
        p.rr(rx, ry, 18, round ? 14 : 11, round ? [0, 0, 9, 9] : 0, v > 0.62 ? tone(color, (v - 0.62) * 0.7) : v < 0.4 ? tone(color, (v - 0.4) * 0.5) : color, round ? 1.6 : 0)
        if (!round) p.stroke([rx, ry, rx, ry + 11], tone(color, -0.34), 1.1)
      }
      if (round) continue
      p.stroke([x, ry, x + w, ry], tone(color, -0.42), 1.5)
      p.stroke([x, ry + 1.6, x + w, ry + 1.6], tone(color, 0.16), 0.8)
    }
    p.poly([x, i.y, x + w * 0.42, i.y, x + w * 0.2, bottom, x, bottom], 'rgba(255,240,190,.16)', 0)
    // 右側壓暗，讓屋頂有體積
    p.poly([x + w * 0.76, i.y, x + w + 5, i.y, x + w + 5, bottom, x + w * 0.84, bottom], 'rgba(35,45,95,.2)', 0)
  })
  const ridgeX = first.x + first.taper - 4
  const ridgeW = first.w - first.taper * 2 + 8
  if (shape === 'gable') {
    // 山形屋頂的白色封簷板與圓窗
    p.stroke([x + 6, bottom - 4, x + w / 2 - 6, top + 2, x + w / 2 + 6, top + 2, x + w - 6, bottom - 4], '#fffaf0', 9)
    const cy = top + (bottom - top) * 0.55
    p.el(x + w / 2, cy, 23, 23, '#ffffff', 3)
    p.el(x + w / 2, cy, 17, 17, GLASS, 2)
    p.stroke([x + w / 2 - 17, cy, x + w / 2 + 17, cy], '#ffffff', 3)
    p.stroke([x + w / 2, cy - 17, x + w / 2, cy + 17], '#ffffff', 3)
  } else if (shape === 'flat') p.rr(first.x - 4, top - 8, first.w + 8, 14, 5, tone(color, 0.45), 3)
  else {
    p.shadow(x + w / 2, top + 8, w * 0.3, 3)
    p.rr(ridgeX, top - 7, ridgeW, 13, 6, tone(color, -0.13), 3)
    if (shape === 'barn') p.stroke([x + w * 0.14, parts[1].y, x + w * 0.86, parts[1].y], '#fffaf0', 5)
  }
  p.rr(x - 1, bottom - 5, w + 2, 11, 5, '#ffffff', 3)
  if (p.snowy) {
    if (shape === 'gable') p.stroke([x + w * 0.3, top + (bottom - top) * 0.42, x + w / 2, top, x + w * 0.7, top + (bottom - top) * 0.42], '#f4f8fb', 14)
    else snowCap(p, ridgeX - 2, top - 4, ridgeW + 4, shape === 'flat' ? 14 : 24)
    snowCap(p, x - 2, bottom - 8, w + 4, 13)
  }
}

/** 平屋頂上的水塔、盆栽或遮陽傘（畫在屋頂後緣）。 */
function rooftop(p: Pen, i: Item, edge: number, color: string) {
  const kind = byPlace(['tank', 'garden', 'parasol'], i, 604)
  const cx = i.x + i.w * byPlace([0.28, 0.5, 0.72], i, 605)
  if (kind === 'tank') {
    for (const d of [-18, 14]) p.rr(cx + d, edge - 18, 5, 22, 1, '#7c5636', 2)
    p.rr(cx - 24, edge - 48, 48, 34, 9, '#b9c4cc', 3)
    p.el(cx, edge - 48, 24, 7, '#dbe3e8', 2.5)
  } else if (kind === 'garden') {
    for (const d of [-52, 0, 52]) {
      p.rr(cx + d - 14, edge - 15, 28, 18, 4, '#bd7350', 2.5)
      p.foliage([[cx + d, edge - 24, 15], [cx + d - 9, edge - 17, 9], [cx + d + 9, edge - 17, 9]], '#5f9f50')
    }
  } else {
    p.rr(cx - 3, edge - 40, 6, 44, 2, '#8a6446', 2)
    p.poly([cx - 44, edge - 30, cx, edge - 56, cx + 44, edge - 30], tone(color, 0.3), 3)
    p.poly([cx - 14, edge - 30, cx, edge - 56, cx + 14, edge - 30], '#fffaf0', 2)
  }
}

type Siding = 'plaster' | 'brick' | 'plank' | 'timber' | 'stripe'

function wallShape(p: Pen, i: Item, color: string, siding: Siding) {
  const top = i.y + i.h * ROOF_RATIO - 8
  const bottom = i.y + i.h - 6
  const x = i.x + 14
  const w = i.w - 28
  p.shadow(i.x + i.w / 2 + 5, bottom + 3, i.w / 2, 13)
  p.rr(x, top, w, bottom - top, [0, 0, 6, 6], color)
  p.clip(() => {
    if (siding === 'plank') for (let y = top + 27; y < bottom; y += 13) p.stroke([x, y, x + w, y], tone(color, -0.2), 1.8)
    else if (siding === 'stripe') for (let bx = x + 8; bx < x + w; bx += 30) p.rr(bx, top, 13, bottom - top, 0, tone(color, 0.4), 0)
    else if (siding === 'brick')
      for (let r = 0, y = top + 14; y < bottom; y += 12, r++) {
        p.stroke([x, y, x + w, y], tone(color, 0.35), 1.6)
        for (let bx = x + (r % 2) * 13; bx < x + w; bx += 26) p.stroke([bx, y, bx, y + 12], tone(color, 0.35), 1.6)
      }
    else
      for (let k = 0; k < 16; k++) {
        const bx = x + p.rnd(k, i.x, 21) * (w - 24)
        const by = top + 14 + p.rnd(k, i.y, 22) * (bottom - top - 30)
        p.stroke([bx, by, bx + 14, by], tone(color, -0.14), 2.2)
      }
    if (siding === 'timber') {
      const beam = '#7c5636'
      for (const bx of [x + 4, x + w * 0.25, x + w * 0.75, x + w - 4]) p.stroke([bx, top, bx, bottom], beam, 7)
      p.stroke([x, top + 24, x + w, top + 24], beam, 7)
      for (const [a, b] of [[x + 4, x + w * 0.25], [x + w - 4, x + w * 0.75]]) p.stroke([a, bottom - 12, b, top + 24], beam, 5)
    }
    p.rr(x - 4, top, w + 8, 19, 0, 'rgba(40,50,95,.24)', 0)
    for (let bx = x - 6, k = 0; bx < x + w; bx += 25, k++) p.rr(bx, bottom - 14, 23, 17, 5, k % 2 ? '#b5afa7' : STONE, 2)
  })
  return {top, bottom, x, w}
}

/** 積雪：上緣平、下緣一坨一坨垂下來。 */
function snowCap(p: Pen, x: number, y: number, w: number, depth: number) {
  const {c} = p
  const n = Math.max(2, Math.round(w / 26))
  const step = w / n
  c.beginPath()
  c.moveTo(x, y + 4)
  c.quadraticCurveTo(x, y - 7, x + 10, y - 7)
  c.lineTo(x + w - 10, y - 7)
  c.quadraticCurveTo(x + w, y - 7, x + w, y + 4)
  for (let k = n; k > 0; k--) {
    const d = depth * (0.55 + p.rnd(k + x, y, 71) * 0.6)
    c.quadraticCurveTo(x + (k - 0.5) * step, y + d * 1.7, x + (k - 1) * step, y + 4)
  }
  c.closePath()
  p.paint('#f4f8fb', 2.5, [x, y - 7, w, depth])
}

function chimney(p: Pen, x: number, y: number) {
  p.rr(x, y, 28, 46, 4, '#c98a6c')
  p.stroke([x + 3, y + 20, x + 25, y + 20], '#b86c55', 2)
  p.stroke([x + 3, y + 31, x + 25, y + 31], '#b86c55', 2)
  p.stroke([x + 14, y + 20, x + 14, y + 31], '#b86c55', 2)
  p.rr(x - 4, y - 5, 36, 11, 4, STONE, 3)
  if (p.snowy) snowCap(p, x - 5, y - 6, 38, 8)
}

function dormer(p: Pen, cx: number, bottom: number, wall: string, roof: string) {
  p.poly([cx - 33, bottom, cx - 33, bottom - 44, cx, bottom - 76, cx + 33, bottom - 44, cx + 33, bottom], wall)
  windowAt(p, cx - 15, bottom - 43, 30, 30, undefined, false)
  p.poly([cx - 45, bottom - 37, cx, bottom - 84, cx + 45, bottom - 37, cx + 36, bottom - 31, cx, bottom - 67, cx - 36, bottom - 31], tone(roof, -0.1), 3)
}

type WindowStyle = 'square' | 'arched' | 'round' | 'wide'

function styledWindow(p: Pen, style: WindowStyle, cx: number, bottom: number, accent: string) {
  if (style === 'square') return windowAt(p, cx - 17, bottom - 66, 34, 32, accent)
  if (style === 'wide') return windowAt(p, cx - 25, bottom - 64, 50, 30)
  if (style === 'round') {
    p.el(cx, bottom - 48, 21, 21, '#ffffff', 3)
    p.el(cx, bottom - 48, 15, 15, GLASS, 2)
  } else {
    p.rr(cx - 19, bottom - 72, 38, 46, [19, 19, 4, 4], '#ffffff', 3)
    p.rr(cx - 14, bottom - 67, 28, 37, [14, 14, 2, 2], GLASS, 2)
  }
  p.stroke([cx, bottom - (style === 'round' ? 63 : 67), cx, bottom - (style === 'round' ? 33 : 30)], '#ffffff', 3.5)
  p.stroke([cx - 15, bottom - 48, cx + 15, bottom - 48], '#ffffff', 3.5)
}

const house: Draw = (p, i) => {
  const n = i.c ?? 0
  const colors = HOUSE[p.theme]
  const roof = byPlace(colors.roof, i, 611)
  const wall = byPlace(colors.wall, i, 612)
  const door = pick(DOORS, n)
  const siding = byPlace<Siding>(p.snowy ? ['plank', 'plank', 'timber', 'brick'] : ['plaster', 'plaster', 'brick', 'plank', 'timber', 'stripe'], i, 613)
  const style = byPlace<WindowStyle>(['square', 'square', 'arched', 'round', 'wide'], i, 614)
  const {bottom, x, w} = wallShape(p, i, wall, siding)
  const {shape, drop} = houseShape(i)
  if (shape === 'slope' || shape === 'barn') chimney(p, i.x + i.w * (n % 2 ? 0.2 : 0.72), i.y - 6 + drop)
  roofShape(p, i, roof)
  const cx = i.x + i.w / 2
  const eave = i.y + i.h * ROOF_RATIO - 5
  if (shape === 'slope') {
    if (n % 3 !== 2 && i.w >= 220) dormer(p, cx, eave, wall, roof)
    else for (const q of i.w > 260 ? [0.32, 0.68] : [0.5]) dormer(p, i.x + i.w * q, eave - 8, wall, roof)
  } else if (shape === 'barn') dormer(p, cx, eave, wall, roof)
  // 門、門燈與階梯
  p.rr(cx - 34, bottom - 7, 68, 13, 5, STONE, 3)
  const arched = style === 'arched' || style === 'round'
  p.rr(cx - 25, bottom - 70, 50, 65, arched ? [23, 23, 2, 2] : 4, '#ffffff', 3)
  p.rr(cx - 19, bottom - 64, 38, 59, arched ? [18, 18, 2, 2] : 2, door, 2.5)
  p.rr(cx - 10, bottom - 53, 20, 18, arched ? [10, 10, 3, 3] : 3, GLASS, 2)
  p.el(cx + 12, bottom - 25, 3, 3, '#ffe08a', 1.5)
  if (!arched) p.poly([cx - 36, bottom - 70, cx - 24, bottom - 84, cx + 24, bottom - 84, cx + 36, bottom - 70], tone(roof, 0.1), 3)
  for (const s of [-1, 1]) {
    p.rr(cx + s * 40 - 9, bottom - 14, 18, 16, 4, '#bd7350', 2.5)
    p.foliage([[cx + s * 40, bottom - 24, 10], [cx + s * 40 - 7, bottom - 17, 7], [cx + s * 40 + 7, bottom - 17, 7]], '#5f9f50')
    p.el(cx + s * 40 - 3, bottom - 26, 2.6, 2.6, '#ffb3cf', 0)
    p.el(cx + s * 40 + 5, bottom - 20, 2.6, 2.6, '#ffe08a', 0)
  }
  const space = (w - 116) / 2
  const count = space > 105 ? 2 : 1
  for (let k = 0; k < count; k++) {
    const off = (space / count) * (k + 0.5)
    for (const wx of [x + off, x + w - off]) styledWindow(p, style, wx, bottom, tone(door, -0.05))
  }
  if (n % 2 && siding !== 'timber') ivy(p, x + 3, eave + 10, bottom)
}

function ivy(p: Pen, x: number, top: number, bottom: number) {
  for (let y = bottom - 6, k = 0; y > top; y -= 8, k++) {
    p.el(x + Math.sin(k * 1.3) * 7, y, 7, 5.5, k % 2 ? '#5f9f50' : '#86bb62', 1.8)
    if (k % 4 === 2) p.el(x + Math.sin(k * 1.3) * 7, y, 2.4, 2.4, '#ffffff', 0)
  }
}

const shop: Draw = (p, i) => {
  const n = i.c ?? 0
  const colors = HOUSE[p.theme]
  const roof = byPlace(colors.roof, i, 611)
  const {bottom, x, w} = wallShape(p, i, byPlace(colors.wall, i, 612), byPlace<Siding>(['plaster', 'brick', 'plank', 'stripe'], i, 613))
  const {shape, drop} = houseShape(i)
  const eave = i.y + i.h * ROOF_RATIO
  const cx = i.x + i.w / 2
  if (shape === 'slope' || shape === 'barn') chimney(p, i.x + i.w * 0.14 + 10, i.y - 4 + drop)
  roofShape(p, i, roof)
  if (shape === 'slope') for (const q of i.w > 300 ? [0.22, 0.5, 0.78] : [0.28, 0.72]) dormer(p, i.x + i.w * q, eave - 48, '#fffaf0', roof)
  // 招牌板
  p.rr(cx - w * 0.44, eave - 46, w * 0.88, 46, 8, '#fff3d0')
  p.text(i.t ?? '', cx, eave - 22, 34, w * 0.82)
  // 櫥窗與門
  const gw = (w - 74) / 2 - 14
  for (const gx of [x + 9, x + w - gw - 9]) {
    p.rr(gx, bottom - 66, gw, 50, 6, '#ffffff', 3)
    p.rr(gx + 5, bottom - 61, gw - 10, 40, 3, GLASS, 1.5)
    p.poly([gx + 12, bottom - 23, gx + 30, bottom - 60, gx + 42, bottom - 60, gx + 24, bottom - 23], 'rgba(255,255,255,.6)', 0)
    for (let k = 0; k * 17 < gw - 26; k++) p.el(gx + 16 + k * 17, bottom - 27, 7, 6, pick(['#e8a860', '#ffb3cf', '#ffd76b', '#b7e08a'], k + n), 1.8)
  }
  p.rr(cx - 23, bottom - 66, 46, 61, 5, '#ffffff', 3)
  p.rr(cx - 17, bottom - 60, 34, 55, 3, pick(DOORS, n + 1), 2)
  p.rr(cx - 11, bottom - 54, 22, 26, 3, GLASS, 2)
  p.rr(cx - 30, bottom - 7, 60, 12, 4, STONE, 3)
  // 條紋雨棚
  const stripes = Math.round(w / 21)
  const sw = (w + 14) / stripes
  for (let k = 0; k < stripes; k++) p.rr(x - 7 + k * sw, eave + 4, sw, 27, [0, 0, 10, 10], k % 2 ? '#ffffff' : pick(['#c9584a', '#5a8fb8', '#6f9f62', '#d99c48'], n), 2.5)
}

const car: Draw = (p, i) => {
  const {x, y, w, h} = i
  const n = i.c ?? 0
  const color = pick(CARS, n)
  p.shadow(x + w / 2 + 4, y + h - 5, w / 2, 11)
  if (n % 2) {
    // 廂型車
    p.poly([x + 5, y + 14, x + 12, y + 7, x + w * 0.7, y + 7, x + w * 0.84, y + h * 0.44, x + w - 6, y + h * 0.52, x + w - 4, y + h - 18, x + 5, y + h - 18], color)
    p.rr(x + 14, y + 15, w * 0.2, h * 0.27, 5, GLASS, 2.5)
    p.rr(x + 22 + w * 0.2, y + 15, w * 0.2, h * 0.27, 5, GLASS, 2.5)
    p.poly([x + w * 0.54, y + 15, x + w * 0.67, y + 15, x + w * 0.77, y + h * 0.42, x + w * 0.54, y + h * 0.42], GLASS, 2.5)
    p.stroke([x + 8, y + h * 0.56, x + w - 8, y + h * 0.56], '#ffffff', 5)
  } else {
    p.poly([x + w * 0.2, y + h * 0.42, x + w * 0.31, y + 8, x + w * 0.66, y + 8, x + w * 0.8, y + h * 0.42], GLASS)
    p.stroke([x + w * 0.49, y + 8, x + w * 0.49, y + h * 0.42], LINE, 5)
    p.rr(x + 4, y + h * 0.38, w - 8, h * 0.44, [18, 24, 12, 12], color)
    p.rr(x + 16, y + h * 0.43, w * 0.4, 6, 3, 'rgba(255,255,255,.6)', 0)
  }
  p.stroke([x + w * 0.5, y + h * 0.46, x + w * 0.5, y + h - 21], tone(color, -0.3), 2.5)
  p.rr(x + w * 0.54, y + h * 0.6, 15, 5, 2, '#ffffff', 1.8)
  p.rr(x + 1, y + h - 27, w - 2, 9, 4, '#dcd9d6', 2.5)
  for (const q of [0.24, 0.77]) {
    p.el(x + w * q, y + h - 20, 17, 17, '#45424c')
    p.el(x + w * q, y + h - 20, 8, 8, '#f3eff8', 2)
    p.el(x + w * q, y + h - 20, 2, 2, LINE, 0)
  }
  p.el(x + w - 11, y + h * 0.58, 6, 7, '#fff3a8', 2)
  p.el(x + 9, y + h * 0.56, 4, 6, '#ff7a6b', 2)
}

const fountain: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const cy = i.y + i.h * 0.68
  const rx = i.w / 2 - 6
  const ry = i.h * 0.29
  p.shadow(cx + 4, cy + 12, rx + 4, ry)
  p.el(cx, cy + 6, rx, ry, '#aaa59f')
  p.el(cx, cy - 2, rx, ry, '#d9d4ca')
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI
    p.stroke([cx + Math.cos(a) * rx * 0.99, cy + Math.sin(a) * ry * 0.97, cx + Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.82], '#97928b', 2)
  }
  p.el(cx, cy - 4, rx * 0.82, ry * 0.75, '#58aed2', 3)
  p.el(cx, cy - 1, rx * 0.62, ry * 0.52, '#93d3ea', 0)
  p.poly([cx - 13, cy, cx - 8, i.y + 50, cx + 8, i.y + 50, cx + 13, cy], '#d9d4ca', 3)
  p.el(cx, i.y + 48, rx * 0.44, 14, '#d9d4ca', 3)
  p.el(cx, i.y + 45, rx * 0.35, 8.5, '#58aed2', 2)
  p.rr(cx - 5, i.y + 20, 10, 25, 4, '#d9d4ca', 2.5)
  p.el(cx, i.y + 17, 8, 8, '#ffd45e', 2.5)
  for (const s of [-1, 1])
    for (const r of [18, 32]) p.curve(cx, i.y + 16, cx + s * r, i.y + 4, cx + s * (r + 11), cy - 8, '#ffffff', 3)
}

const sign: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 4, w * 0.42, 7)
  for (const q of [0.22, 0.78]) p.rr(x + w * q - 4, y + h * 0.4, 9, h * 0.57, 3, WOOD, 3)
  p.rr(x + 2, y + 2, w - 4, h * 0.55, 13, WOOD)
  p.rr(x + 8, y + 8, w - 16, h * 0.55 - 12, 8, pick(['#ffd1e0', '#ffeaa8', '#cdeefb', '#d9f2c4'], i.c), 2)
  p.text(i.t ?? '', x + w / 2, y + 3 + h * 0.275, h * 0.32, w - 22)
  p.foliage([[x + w * 0.2, y + h - 6, 7], [x + w * 0.3, y + h - 7, 6], [x + w * 0.76, y + h - 6, 7]], '#5f9f50')
}

const LEAVES = {
  green: ['#5f9f4e', '#86bb62', '#ff7f6e'],
  pink: ['#e89ab4', '#f6c3d3', '#fff3f8'],
  orange: ['#d98a42', '#efb765', '#e8705c'],
  yellow: ['#e2bd3f', '#f4dc72', '#fff6c0'],
  lavender: ['#a58cc9', '#c6b2e2', '#f4ecff'],
  deep: ['#3f7d5a', '#66a272', '#ffd76b'],
  lime: ['#8cb53f', '#b4d565', '#ffffff'],
  red: ['#c4574a', '#e08366', '#ffd0a0']
}

const tree: Draw = (p, i) => {
  const s = i.w / 100
  const cx = i.x + i.w / 2
  const base = i.y + i.h - 12
  const kinds = Object.keys(LEAVES) as (keyof typeof LEAVES)[]
  const [main, light, fruit] = LEAVES[byPlace<keyof typeof LEAVES>(['green', 'green', ...kinds], i, 621)]
  const form = byPlace(['round', 'round', 'tall', 'wide', 'puff'], i, 622)
  p.shadow(cx + 5, base + 3, (form === 'wide' ? 46 : 38) * s, 11 * s)
  const trunk = form === 'wide' || form === 'puff' ? 66 : 42
  p.poly([cx - 11 * s, base + 3, cx - 6 * s, base - trunk * s, cx + 6 * s, base - trunk * s, cx + 12 * s, base + 3], '#8d6544')
  p.stroke([cx - 2 * s, base - 8, cx - 1 * s, base - 24 * s], '#6a4a34', 2)
  const top = i.y + 34 * s
  // 各樹形的葉團：[x 偏移, y 偏移, 半徑]
  const blobs: Record<string, number[][]> = {
    round: [[0, 0, 30], [-25, 18, 23], [25, 18, 23], [-13, 36, 23], [14, 36, 23]],
    tall: [[0, -14, 17], [0, 6, 23], [-7, 30, 24], [8, 34, 23], [0, 54, 22]],
    wide: [[0, 4, 28], [-32, 18, 22], [32, 18, 22], [-12, 20, 23], [14, 22, 23]],
    puff: [[0, -4, 27], [-28, 40, 19], [28, 34, 21]]
  }
  if (form === 'puff') for (const d of [-26, 26]) p.stroke([cx, base - 40 * s, cx + d * s, top + 40 * s], '#8d6544', 6 * s)
  const circles = blobs[form].map(([dx, dy, r]): [number, number, number] => [cx + dx * s, top + dy * s, r * s])
  if (form === 'puff') for (const c of circles) p.foliage([c], main)
  else p.foliage(circles, main)
  for (let k = 0; k < 10; k++) {
    const [bx, by, r] = circles[k % circles.length]
    const x = bx + (p.rnd(k, i.x, 1) - 0.5) * r * 1.3
    const y = by + (p.rnd(k, i.y, 2) - 0.5) * r * 1.3
    if (k % 2) p.el(x, y, 3.6 * s, 3.6 * s, fruit, 1.8)
    else p.el(x, y, 4 * s, 2.6 * s, light, 0)
  }
}

const bush: Draw = (p, i) => {
  const {x, y, w, h} = i
  const r = h * 0.34
  p.shadow(x + w / 2 + 3, y + h - 5, w / 2, 8)
  const n = Math.max(2, Math.round(w / (r * 1.5)))
  const circles: [number, number, number][] = []
  for (let k = 0; k < n; k++) {
    const cx = x + r + 4 + ((w - 2 * r - 8) * k) / Math.max(1, n - 1)
    circles.push([cx, y + h - r - 6, r], [cx + r * 0.3, y + h * 0.42 - (k % 2) * 4, r * 0.88])
  }
  p.foliage(circles.filter(c => c[0] + c[2] < x + w), byPlace(['#5b9a4c', '#5b9a4c', '#3f7d5a', '#8aab48', '#6f9a78'], i, 623))
  if (p.snowy) snowCap(p, x + 12, y + h * 0.26, w - 24, 9)
  else for (let k = 0; k < w / 15; k++) p.flower(x + 14 + p.rnd(k, x, 7) * (w - 28), y + h * 0.35 + p.rnd(k, y, 8) * h * 0.4, pick(PETALS, k + (x | 0)), 0.7)
}

const fence: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 3, w / 2, 5)
  // 同一戶左右兩段用同一種
  const kind = Math.floor(hash(Math.floor(x / 330), Math.round(y), 624) * 4)
  if (kind === 1) {
    p.foliage(Array.from({length: Math.max(2, Math.round(w / 22))}, (_, k): [number, number, number] => [Math.min(x + w - 14, x + 14 + k * 22), y + h - 17, 15]), '#4f8a48')
    return
  }
  if (kind === 2) {
    for (let r = 0; r < 2; r++)
      for (let px = x + r * 11; px < x + w - 8; px += 23) p.rr(px, y + h - 30 + r * 14, Math.min(22, x + w - px), 14, 5, (px + r) % 3 ? STONE : '#aaa59f', 2)
    return
  }
  for (const q of [0.42, 0.7]) p.rr(x, y + h * q - 4, w, 8, 3, '#fffaf0', 2.5)
  const n = Math.max(2, Math.round(w / 19))
  for (let k = 0; k <= n; k++) {
    const px = x + ((w - 11) * k) / n
    p.poly([px, y + h - 3, px, y + 10, px + 5.5, y + 2, px + 11, y + 10, px + 11, y + h - 3], p.snowy || kind === 3 ? '#a87a50' : '#ffffff', 2.5)
    if (p.snowy) p.el(px + 5.5, y + 5, 7, 5, '#f4f8fb', 1.5)
  }
}

const lamp: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const b = i.y + i.h
  p.shadow(cx + 2, b - 4, 14, 5)
  p.el(cx, i.y + 24, 24, 24, 'rgba(255,240,160,.35)', 0)
  p.rr(cx - 4, i.y + 34, 8, i.h - 40, 3, '#46565c', 3)
  p.rr(cx - 10, b - 15, 20, 11, 4, '#46565c', 3)
  p.poly([cx - 9, i.y + 38, cx - 13, i.y + 14, cx + 13, i.y + 14, cx + 9, i.y + 38], '#fff0a0', 3)
  p.poly([cx - 17, i.y + 15, cx, i.y + 2, cx + 17, i.y + 15], '#46565c', 3)
  // 掛花籃
  p.stroke([cx, i.y + 52, cx + 15, i.y + 52], LINE, 3)
  p.el(cx + 15, i.y + 60, 8, 6, '#5f9f50', 2)
  p.el(cx + 13, i.y + 58, 3, 3, '#ff9fc0', 0)
  p.el(cx + 18, i.y + 61, 3, 3, '#ffe08a', 0)
}

const bench: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 3, w / 2, 6)
  for (const q of [0.12, 0.82]) p.rr(x + w * q, y + h * 0.5, 7, h * 0.45, 2, '#46565c', 2.5)
  for (let k = 0; k < 2; k++) p.rr(x, y + 3 + k * 11, w, 9, 4, '#b98a5e', 2.5)
  p.rr(x - 2, y + h * 0.58, w + 4, 12, 5, WOOD, 2.5)
}

const mailbox: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  p.shadow(cx, i.y + i.h - 3, 12, 4)
  p.rr(cx - 4, i.y + 22, 8, i.h - 26, 2, WOOD, 2.5)
  p.rr(i.x + 1, i.y + 3, i.w - 2, 24, [12, 12, 4, 4], '#c9584a', 3)
  p.rr(cx - 8, i.y + 13, 16, 5, 2, '#ffffff', 1.5)
}

const HALL_ROOF = '#8a4b45'

/** 大型公共建築：寬屋頂、中央山牆與立柱。 */
const hall: Draw = (p, i) => {
  const {bottom, x, w} = wallShape(p, i, '#f1e6cf', 'plaster')
  const eave = i.y + i.h * ROOF_RATIO
  const cx = i.x + i.w / 2
  roofShape(p, i, pick([HALL_ROOF, ...ROOFS], i.c))
  for (const q of [0.14, 0.86]) dormer(p, i.x + i.w * q, eave - 20, '#f1e6cf', HALL_ROOF)
  for (let wx = x + 16; wx < x + w - 40; wx += 58) if (Math.abs(wx + 17 - cx) > 104) windowAt(p, wx, bottom - 76, 34, 46, undefined, false)
  p.rr(cx - 96, eave - 8, 192, bottom - eave + 4, 2, '#f8f0dd')
  p.poly([cx - 116, eave, cx, eave - 92, cx + 116, eave], '#f8f0dd')
  p.poly([cx - 124, eave, cx, eave - 102, cx + 124, eave, cx + 108, eave, cx, eave - 84, cx - 108, eave], '#c6c0b8')
  p.text(i.t ?? '', cx, eave - 24, 34, 150)
  p.rr(cx - 24, bottom - 74, 48, 70, [24, 24, 0, 0], '#6d4d3a')
  p.stroke([cx, bottom - 72, cx, bottom - 6], LINE, 3)
  for (const s of [-1, 1]) for (const d of [44, 80]) {
    p.rr(cx + s * d - 7, eave + 4, 14, bottom - eave - 10, 3, '#ffffff', 3)
    p.rr(cx + s * d - 10, eave, 20, 8, 2, '#ddd6c8', 2)
  }
  p.rr(cx - 104, bottom - 6, 208, 12, 3, STONE, 3)
}

const clock: Draw = (p, i) => {
  const {x, y, w, h} = i
  const cx = x + w / 2
  p.shadow(cx + 6, y + h - 6, w * 0.55, 14)
  p.rr(x + 10, y + 60, w - 20, h - 68, 4, '#e8d6b6')
  p.clip(() => {
    for (let r = 0; r < (h - 60) / 16; r++) for (let k = 0; k < 5; k++) p.outline(x + 10 + k * 26 - (r % 2) * 13, y + 60 + r * 16, 26, 16, 0, '#cdb68f', 1.4)
  })
  p.rr(x + 2, y + 50, w - 4, 14, 3, STONE)
  p.poly([x + 6, y + 50, cx, y - 6, x + w - 6, y + 50], '#4f7aa3')
  p.stroke([cx, y - 6, cx, y - 22], LINE, 5)
  p.el(cx, y - 24, 5, 5, '#f7cf52', 2)
  p.el(cx, y + 98, w * 0.31, w * 0.31, '#ffffff', 6)
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    p.stroke([cx + Math.cos(a) * w * 0.25, y + 98 + Math.sin(a) * w * 0.25, cx + Math.cos(a) * w * 0.28, y + 98 + Math.sin(a) * w * 0.28], LINE, 4)
  }
  p.stroke([cx, y + 98, cx, y + 98 - w * 0.2], LINE, 7)
  p.stroke([cx, y + 98, cx + w * 0.14, y + 104], LINE, 7)
  p.rr(cx - 17, y + h - 60, 34, 52, [17, 17, 0, 0], '#6d4d3a')
  p.rr(cx - 11, y + h - 116, 22, 32, [11, 11, 0, 0], GLASS)
}

const statue: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const b = i.y + i.h
  p.shadow(cx + 4, b - 5, i.w * 0.46, 9)
  p.rr(i.x + 8, b - 22, i.w - 16, 16, 3, STONE)
  p.rr(i.x + 16, b - 56, i.w - 32, 36, 3, '#d9d4ca')
  p.rr(cx - 13, i.y + 32, 26, b - i.y - 84, [10, 10, 4, 4], '#9fb0a6')
  p.el(cx, i.y + 20, 13, 13, '#9fb0a6')
  p.stroke([cx + 10, i.y + 42, cx + 26, i.y + 14], '#8b9c92', 8)
  p.el(cx + 27, i.y + 9, 8, 8, '#d6ecf4', 3)
}

const busstop: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 5, w / 2, 8)
  p.rr(x + 12, y + 28, w - 24, h - 48, 3, 'rgba(180,220,235,.75)', 3)
  for (const q of [10, w - 17]) p.rr(x + q, y + 22, 7, h - 28, 2, '#46565c', 3)
  p.rr(x + 20, y + h - 42, w - 40, 11, 3, WOOD, 3)
  p.rr(x, y + 2, w, h * 0.32, 9, '#5d8a55')
  p.text(i.t ?? '公車站', x + w / 2, y + 4 + h * 0.16, 28, w - 16, '#ffffff')
}

const stall: Draw = (p, i) => {
  const {x, y, w, h} = i
  const n = i.c ?? 0
  p.shadow(x + w / 2 + 3, y + h - 5, w / 2, 9)
  for (const q of [8, w - 14]) p.rr(x + q, y + 20, 6, h - 28, 2, '#8a6446', 2.5)
  p.rr(x + 8, y + h * 0.52, w - 16, h * 0.4, 3, WOOD)
  p.rr(x + 4, y + h * 0.5, w - 8, 13, 3, '#c49a6c', 2.5)
  for (let r = 0; r < 2; r++) for (let k = 0; k * 14 < w - 36; k++) p.el(x + 19 + k * 14 + r * 5, y + h * 0.66 + r * 10, 7, 6, pick([['#d4553f', '#e58a3a'], ['#e8b84a', '#7dab68'], ['#c98a52', '#e3b57d'], ['#e89ab4', '#b99add']], n)[(k + r) % 2], 2)
  const stripes = Math.max(4, Math.round(w / 20))
  const sw = w / stripes
  for (let k = 0; k < stripes; k++) p.rr(x + k * sw, y, sw, h * 0.42, [3, 3, 9, 9], k % 2 ? '#fffaf0' : pick(['#c9584a', '#5a8fb8', '#6f9f62', '#d99c48'], n), 2.5)
}

const laundry: Draw = (p, i) => {
  const {x, y, w, h} = i
  for (const q of [3, w - 9]) p.rr(x + q, y + 4, 6, h - 6, 2, '#8a6446', 2.5)
  p.curve(x + 6, y + 10, x + w / 2, y + 20, x + w - 6, y + 10, LINE, 3)
  for (let k = 0; k * 27 < w - 40; k++) {
    const c = pick(['#ffffff', '#f2a3bb', '#a9d8ea', '#f7d766', '#b9d99a'], k + (x | 0))
    if (k % 2) p.poly([x + 16 + k * 27, y + 14, x + 38 + k * 27, y + 14, x + 40 + k * 27, y + 46, x + 14 + k * 27, y + 46], c, 2.5)
    else p.rr(x + 16 + k * 27, y + 14, 22, 38, 2, c, 2.5)
  }
}

const slide: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 6, w / 2, 10)
  for (const q of [0.12, 0.34]) p.rr(x + w * q, y + 16, 7, h - 24, 2, '#46565c', 2.5)
  for (let k = 0; k < 5; k++) p.stroke([x + w * 0.13, y + h - 20 - k * 17, x + w * 0.37, y + h - 20 - k * 17], '#46565c', 5)
  p.poly([x + w * 0.36, y + 36, x + w * 0.5, y + 36, x + w - 4, y + h - 18, x + w - 4, y + h - 6, x + w * 0.76, y + h - 6], '#e8b84a')
  p.poly([x + w * 0.04, y + 20, x + w * 0.24, y, x + w * 0.46, y + 20], '#c9584a')
}

const swing: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 6, w / 2, 7)
  for (const q of [6, w - 6]) {
    p.stroke([x + q, y + 8, x + q - 8, y + h - 6], '#5a8fb8', 7)
    p.stroke([x + q, y + 8, x + q + 8, y + h - 6], '#5a8fb8', 7)
  }
  p.stroke([x + 6, y + 8, x + w - 6, y + 8], '#5a8fb8', 8)
  for (const q of [0.32, 0.68]) {
    p.stroke([x + w * q - 9, y + 8, x + w * q - 9, y + h - 28], LINE, 3)
    p.stroke([x + w * q + 9, y + 8, x + w * q + 9, y + h - 28], LINE, 3)
    p.rr(x + w * q - 13, y + h - 30, 26, 7, 2, '#c9584a', 2.5)
  }
}

/** 露天咖啡座：遮陽傘加兩張椅子。 */
const table: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const b = i.y + i.h
  p.shadow(cx + 4, b - 8, i.w * 0.42, 9)
  for (const s of [-1, 1]) p.rr(cx + s * i.w * 0.32 - 8, b - 34, 16, 24, 4, WOOD, 3)
  p.rr(cx - 3, i.y + 20, 6, i.h - 32, 2, '#8a6446', 2.5)
  p.el(cx, b - 30, i.w * 0.24, 10, '#fffaf0')
  p.el(cx - 6, b - 33, 4, 3, '#c98a52', 2)
  const r = i.w / 2 - 2
  const color = pick(['#c9584a', '#5a8fb8', '#d99c48', '#6f9f62'], i.c)
  p.el(cx, i.y + i.h * 0.3, r, i.h * 0.28, color)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4
    p.poly([cx, i.y + i.h * 0.2, cx + Math.cos(a) * r * 0.97, i.y + i.h * 0.3 + Math.sin(a) * i.h * 0.27, cx + Math.cos(a + 0.75) * r * 0.97, i.y + i.h * 0.3 + Math.sin(a + 0.75) * i.h * 0.27], '#fffaf0', 0)
  }
  p.el(cx, i.y + i.h * 0.19, 4, 4, '#ffffff', 2.5)
}

const veg: Draw = (p, i) => {
  p.rr(i.x, i.y, i.w, i.h, 6, '#8a6446')
  for (let r = 0; r * 26 < i.h - 20; r++) {
    p.rr(i.x + 7, i.y + 9 + r * 26, i.w - 14, 15, 6, '#6e4c34', 0)
    for (let k = 0; k * 20 < i.w - 26; k++) {
      const x = i.x + 17 + k * 20
      const y = i.y + 14 + r * 26
      p.el(x, y, 9, 7, r % 2 ? '#6f9f4c' : '#8fbf66', 2)
      p.el(x, y - 1, 4, 3.5, pick(['#d4553f', '#b9d67c', '#e58a3a'], r), 0)
    }
  }
}

const crate: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 4, w / 2, 6)
  p.rr(x + 2, y + h * 0.3, w - 4, h * 0.66, 3, WOOD)
  p.stroke([x + 5, y + h * 0.5, x + w - 5, y + h * 0.5], '#7c5636', 2)
  p.stroke([x + 5, y + h * 0.74, x + w - 5, y + h * 0.74], '#7c5636', 2)
  for (let k = 0; k * 12 < w - 16; k++) p.el(x + 11 + k * 12, y + h * 0.28, 7, 6, pick(['#d4553f', '#e58a3a', '#7dab68', '#e8b84a'], (i.c ?? 0) + (k % 2)), 2)
}

const sea: Draw = (p, i) => {
  p.rr(i.x, i.y, i.w, i.h, 0, '#4f9fc4', 0)
  p.clip(() => {
    for (let gy = Math.floor(i.y / 46); gy <= (i.y + i.h) / 46; gy++)
      for (let gx = Math.floor(i.x / 110) - 1; gx <= (i.x + i.w) / 110; gx++) {
        const x = (gx + p.rnd(gx, gy, 81)) * 110
        const y = (gy + p.rnd(gx, gy, 82)) * 46
        const v = p.rnd(gx, gy, 83)
        if (v < 0.35) p.glow(x, y, 120, 40, '#6fbbd8', 0.6)
        p.stroke([x, y, x + 12, y - 5, x + 24, y, x + 36, y - 5, x + 48, y], v > 0.5 ? '#bfe4ef' : '#3a86ad', 2.5)
      }
  })
}

/** 岸邊的白色浪花由木棧道與海的交界呈現。 */
const pier: Draw = (p, i) => {
  p.rr(i.x, i.y, i.w, i.h, 0, '#b98a5e')
  const flat = i.w > i.h
  const len = flat ? i.w : i.h
  for (let d = 0, k = 0; d < len; d += 20, k++) {
    const v = p.rnd(k, i.x + i.y, 6)
    const c = v > 0.7 ? '#cba077' : v < 0.25 ? '#a5784f' : '#b98a5e'
    if (flat) p.rr(i.x + d, i.y + 2, 18, i.h - 4, 2, c, 1.5)
    else p.rr(i.x + 2, i.y + d, i.w - 4, 18, 2, c, 1.5)
  }
  if (!flat) for (let y = i.y + 60; y < i.y + i.h; y += 150) for (const x of [i.x + 2, i.x + i.w - 14]) {
    p.rr(x, y, 12, 26, 4, '#7c5636', 3)
    p.el(x + 6, y + 2, 6, 4, '#d9d4ca', 2)
  }
}

const boat: Draw = (p, i) => {
  const {x, y, w, h} = i
  const color = pick(['#d4654f', '#5a8fb8', '#e8b84a', '#6f9f62', '#f3efe4'], i.c)
  p.el(x + w / 2, y + h - 8, w / 2 + 4, 12, '#bfe4ef', 0)
  p.stroke([x + w * 0.42, y + h * 0.5, x + w * 0.42, y], LINE, 7)
  p.poly([x + w * 0.45, y + 4, x + w * 0.45, y + h * 0.42, x + w * 0.86, y + h * 0.42], '#fffaf0')
  p.poly([x + w * 0.39, y + 10, x + w * 0.39, y + h * 0.42, x + w * 0.14, y + h * 0.42], tone(color, 0.35))
  p.poly([x + 4, y + h * 0.5, x + w - 2, y + h * 0.46, x + w * 0.84, y + h - 8, x + w * 0.17, y + h - 8], color)
  p.stroke([x + 14, y + h * 0.62, x + w * 0.92, y + h * 0.59], '#fffaf0', 6)
  for (const q of [0.34, 0.5, 0.66]) p.el(x + w * q, y + h * 0.76, 6, 6, GLASS, 2.5)
}

const lighthouse: Draw = (p, i) => {
  const {x, y, w, h} = i
  const cx = x + w / 2
  const b = y + h - 8
  p.shadow(cx + 8, b, w * 0.52, 16)
  p.el(cx, b - 6, w * 0.5, 16, STONE)
  const half = (t: number) => w * (0.2 + 0.17 * t)
  p.poly([cx - half(0), y + 86, cx + half(0), y + 86, cx + half(1), b - 6, cx - half(1), b - 6], '#f7f1e2')
  p.clip(() => {
    const step = (h - 90) / 7
    for (let k = 0; k < 7; k += 2) p.rr(x, y + 100 + k * step, w, step, 0, '#c9584a', 0)
    p.rr(cx + w * 0.14, y, w, h, 0, 'rgba(40,50,95,.2)', 0)
  })
  p.rr(cx - w * 0.28, y + 78, w * 0.56, 12, 4, STONE)
  p.rr(cx - w * 0.16, y + 36, w * 0.32, 44, 3, '#fff0a0')
  p.stroke([cx, y + 38, cx, y + 78], LINE, 4)
  p.poly([cx - w * 0.23, y + 38, cx, y + 4, cx + w * 0.23, y + 38], '#a8523f')
  p.el(cx, y + 58, 70, 46, 'rgba(255,240,160,.22)', 0)
  p.rr(cx - 18, b - 60, 36, 54, [18, 18, 0, 0], '#557fa6')
  for (const q of [0.4, 0.62]) p.rr(cx - 9, y + h * q, 18, 26, [9, 9, 2, 2], GLASS, 3)
}

const container: Draw = (p, i) => {
  const {x, y, w, h} = i
  const color = pick(['#c9584a', '#4f7aa3', '#d99c48', '#5d8a6a', '#8f86a8'], i.c)
  p.shadow(x + w / 2 + 4, y + h - 4, w / 2, 10)
  p.rr(x + 2, y + 2, w - 4, h * 0.36, 2, tone(color, 0.18))
  p.rr(x + 2, y + h * 0.36, w - 4, h * 0.6, 2, color)
  for (let k = 12; k < w - 60; k += 13) p.stroke([x + k, y + h * 0.4, x + k, y + h * 0.92], tone(color, -0.25), 3)
  p.rr(x + w - 54, y + h * 0.4, 22, h * 0.52, 1, tone(color, -0.08), 2.5)
  p.rr(x + w - 30, y + h * 0.4, 22, h * 0.52, 1, tone(color, -0.08), 2.5)
}

const crane: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 6, w * 0.36, 11)
  const m = x + w * 0.42
  const beam = (pts: number[]) => p.stroke(pts, '#c98b2e', 11)
  beam([m - 20, y + h * 0.8, m - 20, y + 60])
  beam([m + 20, y + h * 0.8, m + 20, y + 60])
  for (let k = 0; k < 7; k++) p.stroke([m - 20, y + 70 + k * ((h * 0.8 - 70) / 7), m + 20, y + 70 + (k + 1) * ((h * 0.8 - 70) / 7)], '#c98b2e', 5)
  beam([x + 6, y + 60, x + w - 6, y + 40])
  p.stroke([m, y + 10, x + 10, y + 58], LINE, 4)
  p.stroke([m, y + 10, x + w - 20, y + 42], LINE, 4)
  p.stroke([x + w - 22, y + 42, x + w - 22, y + h * 0.45], LINE, 4)
  p.rr(x + w - 40, y + h * 0.45, 36, 26, 2, WOOD, 3)
  p.rr(m - 26, y + 52, 52, 42, 4, '#e8b84a')
  p.rr(m - 14, y + 60, 28, 18, 2, GLASS, 2)
  p.rr(x + w * 0.2, y + h * 0.78, w * 0.6, h * 0.18, 4, '#8a8784')
}

const barrel: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 3, w / 2, 5)
  p.rr(x + 3, y + 8, w - 6, h - 10, [8, 8, 9, 9], '#a5714a')
  for (const q of [0.38, 0.72]) p.stroke([x + 4, y + h * q, x + w - 4, y + h * q], '#5f6266', 5)
  p.el(x + w / 2, y + 9, w / 2 - 4, 7, '#c49a6c', 2.5)
}

const palm: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const base = i.y + i.h - 8
  const tx = cx + i.w * 0.06
  const ty = i.y + i.h * 0.3
  p.shadow(cx + 4, base, i.w * 0.3, 8)
  p.poly([cx - 13, base + 3, tx - 7, ty, tx + 7, ty, cx + 12, base + 3], '#a5794f')
  for (let k = 1; k < 7; k++) p.stroke([cx - 9, base - (k * (base - ty)) / 7, cx + 10, base - (k * (base - ty)) / 7 - 3], '#7c5636', 2.5)
  for (const [a, len, light] of [[2.6, 0.5, 0], [0.5, 0.5, 0], [3.4, 0.52, 1], [-0.3, 0.52, 1], [4.1, 0.42, 1], [5.3, 0.42, 1], [1.6, 0.36, 0]] as const) {
    const L = i.w * len
    const ex = tx + Math.cos(a) * L
    const ey = ty + Math.sin(a) * L * 0.62 + 16
    const mx = tx + Math.cos(a) * L * 0.6
    const my = ty + Math.sin(a) * L * 0.7 - 14
    const [dk, lt] = byPlace([['#4f8540', '#7dae4c'], ['#2f7a62', '#58a884'], ['#6f8a35', '#a9b94a']], i, 626)
    const color = light ? lt : dk
    for (let t = 0.12; t < 1; t += 0.085) {
      const u = 1 - t
      const x = u * u * tx + 2 * u * t * mx + t * t * ex
      const y = u * u * ty + 2 * u * t * my + t * t * ey
      p.stroke([x, y, x + Math.cos(a) * 5 - 5, y + 19 * (1.1 - t)], color, 5)
      p.stroke([x, y, x + Math.cos(a) * 5 + 5, y + 15 * (1.1 - t)], tone(color, 0.14), 4)
    }
    p.curve(tx, ty, mx, my, ex, ey, tone(color, -0.2), 3)
  }
  for (const d of [-8, 4]) p.el(tx + d, ty + 5, 7, 7, '#8a5a3a', 2.5)
}

const fishrack: Draw = (p, i) => {
  const {x, y, w, h} = i
  for (const q of [4, w - 11]) p.rr(x + q, y + 4, 7, h - 8, 2, '#8a6446', 2.5)
  for (const q of [0.12, 0.46]) {
    p.stroke([x + 4, y + h * q + 6, x + w - 4, y + h * q + 6], '#8a6446', 5)
    for (let k = 0; k * 19 < w - 34; k++) {
      const fx = x + 21 + k * 19
      const fy = y + h * q + 21
      p.poly([fx, fy + 9, fx - 6, fy + 17, fx + 6, fy + 17], '#7f9fb0', 1.5)
      p.el(fx, fy, 6, 12, k % 2 ? '#9fb8c4' : '#d9a08a', 2)
    }
  }
}

const rink: Draw = (p, i) => {
  p.rr(i.x, i.y, i.w, i.h, 90, '#f4f8fb')
  p.rr(i.x + 16, i.y + 16, i.w - 32, i.h - 32, 76, '#b9dcec')
  p.clip(() => {
    for (let k = 0; k < (i.w * i.h) / 9000; k++) {
      const x = i.x + p.rnd(k, i.x, 1) * i.w
      const y = i.y + p.rnd(k, i.y, 2) * i.h
      if (k % 3) p.arc(x, y, 30 + p.rnd(k, 3) * 60, p.rnd(k, 4) * 6, p.rnd(k, 4) * 6 + 1.1, '#e6f4fa', 2.5)
      else p.glow(x, y, 90, 40, '#d9eff8', 0.8)
    }
  })
  p.outline(i.x + 40, i.y + 40, i.w - 80, i.h - 80, 56, '#d4655a', 4)
}

const hotspring: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const cy = i.y + i.h / 2
  p.el(cx, cy, i.w / 2 - 6, i.h / 2 - 6, '#8f8a86')
  p.el(cx, cy, i.w / 2 - 22, i.h / 2 - 19, '#6fbfc4', 3)
  p.el(cx - 10, cy + 4, i.w / 2 - 46, i.h / 2 - 38, '#93d6d4', 0)
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2
    const x = cx + Math.cos(a) * (i.w / 2 - 12)
    const y = cy + Math.sin(a) * (i.h / 2 - 11)
    p.el(x, y, 15 + p.rnd(k, i.x) * 5, 11, k % 2 ? '#9d9894' : '#7f7b78', 3)
    p.el(x - 2, y - 6, 9, 4, '#f4f8fb', 0)
  }
  for (let k = 0; k < 5; k++) p.glow(cx + (k - 2) * i.w * 0.15, cy - 16 - (k % 2) * 22, 52, 34, '#ffffff', 0.55)
}

const pine: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const base = i.y + i.h - 10
  p.shadow(cx + 5, base + 2, i.w * 0.36, 10)
  p.rr(cx - 8, base - 26, 16, 28, 3, '#7c5636')
  const top = i.y + 6
  const H = base - 20 - top
  for (let k = 3; k >= 0; k--) {
    const y1 = top + H * (0.34 + k * 0.22)
    const y0 = top + H * k * 0.19
    const r = i.w * (0.2 + k * 0.095)
    const pts = [cx, y0]
    for (let s = 0; s <= 6; s++) pts.push(cx + r - (s * r) / 3, y1 + (s % 2 ? -7 : 4))
    p.poly(pts, tone(byPlace(['#3f7358', '#2f6b6a', '#4f7a45', '#4a6f8a'], i, 625), k % 2 ? -0.06 : 0.04))
    p.poly([cx, y0, cx - r * 0.62, y0 + (y1 - y0) * 0.66, cx - r * 0.28, y0 + (y1 - y0) * 0.56, cx - 2, y0 + (y1 - y0) * 0.7, cx + r * 0.2, y0 + (y1 - y0) * 0.4], '#f4f8fb', 0)
  }
}

const snowman: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const b = i.y + i.h
  p.shadow(cx + 3, b - 5, i.w * 0.4, 7)
  p.el(cx, b - 27, 27, 24, '#f7fafc', 3)
  p.el(cx, b - 64, 20, 19, '#f7fafc', 3)
  p.rr(cx - 19, b - 54, 38, 9, 4, '#c9584a', 2.5)
  p.rr(cx + 6, b - 50, 9, 20, 3, '#c9584a', 2.5)
  for (const d of [-6, 6]) p.el(cx + d, b - 68, 2.6, 2.6, LINE, 0)
  p.poly([cx, b - 64, cx + 16, b - 61, cx, b - 59], '#e58a3a', 2)
  p.rr(cx - 14, b - 98, 28, 17, 2, '#4a5a78', 3)
  p.rr(cx - 21, b - 84, 42, 6, 2, '#4a5a78', 3)
  p.stroke([cx - 24, b - 36, cx - 38, b - 52], '#7c5636', 4)
  p.stroke([cx + 24, b - 36, cx + 38, b - 48], '#7c5636', 4)
}

const logpile: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 4, w / 2, 7)
  for (let r = 0; r < 3; r++)
    for (let k = 0; k * 25 + r * 12.5 < w - 24 - r * 12; k++) {
      const cx = x + 14 + r * 12.5 + k * 25
      const cy = y + h - 16 - r * 20
      p.el(cx, cy, 12, 12, '#a5714a', 3)
      p.el(cx, cy, 8, 8, '#dcb98a', 1.5)
      p.el(cx, cy, 3.5, 3.5, '#b98a5e', 1.2)
    }
  snowCap(p, x + 24, y + h - 68, w - 48, 9)
}

const skirack: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 4, w / 2, 6)
  for (let k = 0; k * 17 < w - 20; k++) p.rr(x + 8 + k * 17, y + 2 + (k % 2) * 6, 9, h - 14, [5, 5, 1, 1], pick(['#c9584a', '#4f7aa3', '#e8b84a', '#5d8a6a'], k + (x | 0)), 2.5)
  p.rr(x, y + h * 0.5, w, 9, 3, WOOD, 3)
  for (const q of [2, w - 9]) p.rr(x + q, y + h * 0.42, 7, h * 0.54, 2, '#7c5636', 2.5)
}

const campfire: Draw = (p, i) => {
  const cx = i.x + i.w / 2
  const b = i.y + i.h
  p.el(cx, b - 34, i.w * 0.6, i.h * 0.5, 'rgba(255,190,90,.25)', 0)
  for (let k = 0; k < 9; k++) p.el(cx + Math.cos(k * 0.7) * 34, b - 20 + Math.sin(k * 0.7) * 13, 9, 7, '#8f8a86', 2.5)
  p.stroke([cx - 22, b - 14, cx + 22, b - 26], '#7c5636', 10)
  p.stroke([cx + 22, b - 14, cx - 22, b - 26], '#8d6544', 10)
  p.poly([cx - 18, b - 24, cx - 20, b - 48, cx - 9, b - 40, cx, b - 72, cx + 9, b - 42, cx + 20, b - 50, cx + 18, b - 24], '#e58a3a')
  p.poly([cx - 9, b - 24, cx, b - 52, cx + 9, b - 24], '#f7d766', 0)
}

export const ITEM_ART: Record<ItemKind, Draw> = {road, cross, plaza, path, flowers, pond, house, shop, car, fountain, sign, tree, bush, fence, lamp, bench, mailbox, hall, clock, statue, busstop, stall, laundry, slide, swing, table, veg, crate, sea, pier, boat, lighthouse, container, barrel, palm, fishrack, crane, rink, hotspring, pine, snowman, logpile, skirack, campfire}
