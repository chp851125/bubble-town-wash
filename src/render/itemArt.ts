import {ROOF_RATIO, ROOF_TAPER, type Item, type ItemKind} from '../core/items'
import {LINE, mix, type Pen} from './pen'

export type Draw = (p: Pen, i: Item) => void

const ROOFS = ['#c2604a', '#4f7aa3', '#c98b45', '#5b8f6a', '#80699f', '#b8627a', '#3f8585']
const WALLS = ['#f7ecd2', '#f3efe4', '#f0d9c0', '#dfe9ef', '#f2dfdf', '#e6ecd2']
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

const plaza: Draw = (p, i) => {
  paving(p, i, '#e2cfae', 58, 38, 26)
  p.outline(i.x + 9, i.y + 9, i.w - 18, i.h - 18, 19, '#fff3da', 5)
}
const path: Draw = (p, i) => paving(p, i, '#d6c4a4', 34, 24, 10)

const flowers: Draw = (p, i) => {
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
  const {x, y, w} = i
  const bottom = y + i.h * ROOF_RATIO
  const t = ROOF_TAPER
  p.poly([x + t + 3, y + 14, x + w - t - 3, y + 14, x + w - 3, bottom, x + 3, bottom], color)
  p.clip(() => {
    for (let r = 0, ry = y + 14; ry < bottom; ry += 11, r++) {
      for (let rx = x + (r % 2) * 9 - 18; rx < x + w; rx += 18) {
        const v = p.rnd(rx, r, 9)
        p.rr(rx, ry, 18, 11, 0, v > 0.62 ? tone(color, (v - 0.62) * 0.7) : v < 0.4 ? tone(color, (v - 0.4) * 0.5) : color, 0)
        p.stroke([rx, ry, rx, ry + 11], tone(color, -0.34), 1.1)
      }
      p.stroke([x, ry, x + w, ry], tone(color, -0.42), 1.5)
      p.stroke([x, ry + 1.6, x + w, ry + 1.6], tone(color, 0.16), 0.8)
    }
    p.poly([x, y, x + w * 0.42, y, x + w * 0.2, bottom, x, bottom], 'rgba(255,240,190,.16)', 0)
    // 右側壓暗，讓屋頂有體積
    p.poly([x + w * 0.76, y, x + w + 5, y, x + w + 5, bottom, x + w * 0.84, bottom], 'rgba(35,45,95,.2)', 0)
  })
  p.shadow(x + w / 2, y + 22, w * 0.3, 3)
  p.rr(x + t - 4, y + 7, w - t * 2 + 8, 13, 6, tone(color, -0.13), 3)
  p.rr(x - 1, bottom - 5, w + 2, 11, 5, '#ffffff', 3)
}

function wallShape(p: Pen, i: Item, color: string, brick: boolean) {
  const top = i.y + i.h * ROOF_RATIO - 8
  const bottom = i.y + i.h - 6
  const x = i.x + 14
  const w = i.w - 28
  p.shadow(i.x + i.w / 2 + 5, bottom + 3, i.w / 2, 13)
  p.rr(x, top, w, bottom - top, [0, 0, 6, 6], color)
  p.clip(() => {
    for (let k = 0; k < 16; k++) {
      const bx = x + p.rnd(k, i.x, 21) * (w - 24)
      const by = top + 14 + p.rnd(k, i.y, 22) * (bottom - top - 30)
      p.stroke([bx, by, bx + 14, by], tone('#e0bb8c', brick ? -0.05 : 0.25), 2.2)
      if (brick) p.stroke([bx + 7, by, bx + 7, by + 7], tone('#e0bb8c', -0.05), 2.2)
    }
    p.rr(x - 4, top, w + 8, 19, 0, 'rgba(40,50,95,.24)', 0)
    for (let bx = x - 6, k = 0; bx < x + w; bx += 25, k++) p.rr(bx, bottom - 14, 23, 17, 5, k % 2 ? '#b5afa7' : STONE, 2)
  })
  return {top, bottom, x, w}
}

function chimney(p: Pen, x: number, y: number) {
  p.rr(x, y, 28, 46, 4, '#c98a6c')
  p.stroke([x + 3, y + 20, x + 25, y + 20], '#b86c55', 2)
  p.stroke([x + 3, y + 31, x + 25, y + 31], '#b86c55', 2)
  p.stroke([x + 14, y + 20, x + 14, y + 31], '#b86c55', 2)
  p.rr(x - 4, y - 5, 36, 11, 4, STONE, 3)
}

function dormer(p: Pen, cx: number, bottom: number, wall: string, roof: string) {
  p.poly([cx - 33, bottom, cx - 33, bottom - 44, cx, bottom - 76, cx + 33, bottom - 44, cx + 33, bottom], wall)
  windowAt(p, cx - 15, bottom - 43, 30, 30, undefined, false)
  p.poly([cx - 45, bottom - 37, cx, bottom - 84, cx + 45, bottom - 37, cx + 36, bottom - 31, cx, bottom - 67, cx - 36, bottom - 31], tone(roof, -0.1), 3)
}

const house: Draw = (p, i) => {
  const n = i.c ?? 0
  const roof = pick(ROOFS, n)
  const wall = pick(WALLS, n + Math.floor(n / 6))
  const door = pick(DOORS, n)
  const {bottom, x, w} = wallShape(p, i, wall, n % 3 === 1)
  chimney(p, i.x + i.w * (n % 2 ? 0.2 : 0.72), i.y - 6)
  roofShape(p, i, roof)
  const cx = i.x + i.w / 2
  const eave = i.y + i.h * ROOF_RATIO - 5
  if (n % 3 !== 2 && i.w >= 220) dormer(p, cx, eave, wall, roof)
  else for (const q of i.w > 260 ? [0.32, 0.68] : [0.5]) dormer(p, i.x + i.w * q, eave - 8, wall, roof)
  // 門、門燈與階梯
  p.rr(cx - 34, bottom - 7, 68, 13, 5, STONE, 3)
  p.rr(cx - 25, bottom - 70, 50, 65, [23, 23, 2, 2], '#ffffff', 3)
  p.rr(cx - 19, bottom - 64, 38, 59, [18, 18, 2, 2], door, 2.5)
  p.rr(cx - 10, bottom - 53, 20, 18, [10, 10, 3, 3], GLASS, 2)
  p.el(cx + 12, bottom - 25, 3, 3, '#ffe08a', 1.5)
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
    windowAt(p, x + off - 17, bottom - 66, 34, 32, tone(door, -0.05))
    windowAt(p, x + w - off - 17, bottom - 66, 34, 32, tone(door, -0.05))
  }
  if (n % 2) ivy(p, x + 3, eave + 10, bottom)
}

function ivy(p: Pen, x: number, top: number, bottom: number) {
  for (let y = bottom - 6, k = 0; y > top; y -= 8, k++) {
    p.el(x + Math.sin(k * 1.3) * 7, y, 7, 5.5, k % 2 ? '#5f9f50' : '#86bb62', 1.8)
    if (k % 4 === 2) p.el(x + Math.sin(k * 1.3) * 7, y, 2.4, 2.4, '#ffffff', 0)
  }
}

const shop: Draw = (p, i) => {
  const n = i.c ?? 0
  const roof = pick(ROOFS, n)
  const {bottom, x, w} = wallShape(p, i, pick(['#ffd9bd', '#fff0c9', '#dff0ff', '#e9f5d6'], n), true)
  const eave = i.y + i.h * ROOF_RATIO
  const cx = i.x + i.w / 2
  chimney(p, i.x + i.w * 0.14 + 10, i.y - 4)
  roofShape(p, i, roof)
  for (const q of i.w > 300 ? [0.22, 0.5, 0.78] : [0.28, 0.72]) dormer(p, i.x + i.w * q, eave - 34, '#fffaf0', roof)
  // 招牌板
  p.rr(cx - Math.min(92, w * 0.36), eave - 31, Math.min(184, w * 0.72), 31, 9, '#fff3d0')
  p.text(i.t ?? '', cx, eave - 15, 19, Math.min(170, w * 0.66))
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
  p.text(i.t ?? '', x + w / 2, y + 3 + h * 0.275, Math.min(20, h * 0.24), w - 24)
  p.foliage([[x + w * 0.2, y + h - 6, 7], [x + w * 0.3, y + h - 7, 6], [x + w * 0.76, y + h - 6, 7]], '#5f9f50')
}

const tree: Draw = (p, i) => {
  const s = i.w / 100
  const cx = i.x + i.w / 2
  const base = i.y + i.h - 12
  const [main, light, fruit] = pick(
    [
      ['#5f9f4e', '#86bb62', '#ff7f6e'],
      ['#e89ab4', '#f6c3d3', '#fff3f8'],
      ['#d98a42', '#efb765', '#e8705c']
    ],
    i.c
  )
  p.shadow(cx + 5, base + 3, 38 * s, 11 * s)
  p.poly([cx - 11 * s, base + 3, cx - 7 * s, base - 42 * s, cx + 7 * s, base - 42 * s, cx + 12 * s, base + 3], '#8d6544')
  p.stroke([cx - 2 * s, base - 8, cx - 1 * s, base - 24 * s], '#6a4a34', 2)
  const top = i.y + 34 * s
  p.foliage(
    [
      [cx, top, 30 * s],
      [cx - 25 * s, top + 18 * s, 23 * s],
      [cx + 25 * s, top + 18 * s, 23 * s],
      [cx - 13 * s, top + 36 * s, 23 * s],
      [cx + 14 * s, top + 36 * s, 23 * s]
    ],
    main
  )
  for (let k = 0; k < 8; k++) {
    const x = cx + (p.rnd(k, i.x, 1) - 0.5) * 66 * s
    const y = top + (p.rnd(k, i.y, 2) - 0.2) * 54 * s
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
  p.foliage(circles.filter(c => c[0] + c[2] < x + w), '#5b9a4c')
  for (let k = 0; k < w / 15; k++) p.flower(x + 14 + p.rnd(k, x, 7) * (w - 28), y + h * 0.35 + p.rnd(k, y, 8) * h * 0.4, pick(PETALS, k + (x | 0)), 0.7)
}

const fence: Draw = (p, i) => {
  const {x, y, w, h} = i
  p.shadow(x + w / 2, y + h - 3, w / 2, 5)
  for (const q of [0.42, 0.7]) p.rr(x, y + h * q - 4, w, 8, 3, '#fffaf0', 2.5)
  const n = Math.max(2, Math.round(w / 19))
  for (let k = 0; k <= n; k++) {
    const px = x + ((w - 11) * k) / n
    p.poly([px, y + h - 3, px, y + 10, px + 5.5, y + 2, px + 11, y + 10, px + 11, y + h - 3], '#ffffff', 2.5)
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

export const ITEM_ART: Record<ItemKind, Draw> = {road, cross, plaza, path, flowers, pond, house, shop, car, fountain, sign, tree, bush, fence, lamp, bench, mailbox}
