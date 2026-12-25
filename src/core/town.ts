import {BALANCE} from '../config/balance'
import {hash, noise, type Point, type Rect} from './geometry'
import {ITEM_RULES, type Item} from './items'

export interface ToughSpot extends Point {
  r: number
}

export type Theme = 'flower' | 'harbor' | 'snow'

export interface TownDef {
  theme: Theme
  /** 圖樣單位換算成遊戲像素的比例，預設用設定檔的 artScale */
  scale?: number
  id: string
  name: string
  cols: number
  rows: number
  zoneNames: string[]
  spawn: Point
  items: Item[]
  tough: ToughSpot[]
  seed: number
}

/** 單一分區的污垢格狀資料。 */
export interface ZoneGrid {
  /** 目前髒度 0..255 */
  level: Uint8Array
  /** 一開始的髒度，由城鎮定義固定產生，不需要傳輸 */
  initial: Uint8Array
  surface: Uint8Array
  tough: Uint8Array
  total: number
  remaining: number
  done: boolean
}

export const ZONE_COLS = BALANCE.map.zoneW / BALANCE.map.cell
export const ZONE_ROWS = BALANCE.map.zoneH / BALANCE.map.cell

export const townScale = (t: TownDef) => t.scale ?? BALANCE.map.artScale

export const townSize = (t: TownDef) => ({w: t.cols * BALANCE.map.zoneW, h: t.rows * BALANCE.map.zoneH})

/** 依「地面 → 物件由上到下」排序，畫面與污垢都用同一個順序。 */
export function sortedItems(town: TownDef): Item[] {
  const ground = town.items.filter(i => ITEM_RULES[i.k].ground)
  const objects = town.items.filter(i => !ITEM_RULES[i.k].ground).sort((a, b) => a.y + a.h - (b.y + b.h))
  return [...ground, ...objects]
}

export function townSolids(town: TownDef): Rect[] {
  const k = townScale(town)
  return town.items
    .flatMap(i => ITEM_RULES[i.k].solid?.(i) ?? [])
    .map(r => ({x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k}))
}

export function buildZones(town: TownDef): ZoneGrid[] {
  /** 一格污垢在圖樣單位中的大小 */
  const cell = BALANCE.map.cell / townScale(town)
  const cols = town.cols * ZONE_COLS
  const rows = town.rows * ZONE_ROWS
  const surface = new Uint8Array(cols * rows)

  for (const item of sortedItems(town)) {
    for (const d of ITEM_RULES[item.k].dirt?.(item) ?? []) {
      const x0 = Math.max(0, Math.ceil(d.x / cell - 0.5))
      const y0 = Math.max(0, Math.ceil(d.y / cell - 0.5))
      const x1 = Math.min(cols, Math.ceil((d.x + d.w) / cell - 0.5))
      const y1 = Math.min(rows, Math.ceil((d.y + d.h) / cell - 0.5))
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (d.ellipse) {
            const ex = ((x + 0.5) * cell - d.x - d.w / 2) / (d.w / 2)
            const ey = ((y + 0.5) * cell - d.y - d.h / 2) / (d.h / 2)
            if (ex * ex + ey * ey > 1) continue
          }
          if (d.taper) {
            const side = d.taper * (1 - ((y + 0.5) * cell - d.y) / d.h)
            const px = (x + 0.5) * cell
            if (px < d.x + side || px > d.x + d.w - side) continue
          }
          surface[y * cols + x] = d.s
        }
      }
    }
  }

  const zones: ZoneGrid[] = []
  for (let zy = 0; zy < town.rows; zy++) {
    for (let zx = 0; zx < town.cols; zx++) {
      const size = ZONE_COLS * ZONE_ROWS
      const zone: ZoneGrid = {
        level: new Uint8Array(size),
        initial: new Uint8Array(size),
        surface: new Uint8Array(size),
        tough: new Uint8Array(size),
        total: 0,
        remaining: 0,
        done: false
      }
      for (let y = 0; y < ZONE_ROWS; y++) {
        for (let x = 0; x < ZONE_COLS; x++) {
          const gx = zx * ZONE_COLS + x
          const gy = zy * ZONE_ROWS + y
          const s = surface[gy * cols + gx]
          if (!s) continue
          const i = y * ZONE_COLS + x
          zone.surface[i] = s
          const px = (gx + 0.5) * cell
          const py = (gy + 0.5) * cell
          const n = noise(gx, gy, 11, town.seed) * 0.6 + noise(gx, gy, 5, town.seed + 1) * 0.4
          const isTough = town.tough.some(t => {
            const r = t.r * (0.8 + n * 0.45)
            return (px - t.x) * (px - t.x) + (py - t.y) * (py - t.y) < r * r
          })
          const level = isTough ? 255 : n < 0.26 ? 0 : Math.floor(Math.min(1, (n - 0.12) * 1.7) * 235 + hash(gx, gy, town.seed + 2) * 20)
          zone.tough[i] = isTough ? 1 : 0
          zone.initial[i] = zone.level[i] = level
          zone.total += level
        }
      }
      zone.remaining = zone.total
      zone.done = zone.total === 0
      zones.push(zone)
    }
  }
  return zones
}
