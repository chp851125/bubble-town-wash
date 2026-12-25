import {BALANCE} from '../config/balance'
import {clamp, distToSegment, type Point, type Rect} from './geometry'
import {buildZones, townScale, townSize, townSolids, ZONE_COLS, ZONE_ROWS, type TownDef, type ZoneGrid} from './town'

/** 一位玩家在一次結算期間的噴水軌跡：[玩家編號, x0, y0, x1, y1]，座標為整數。 */
export type Stroke = [slot: number, x0: number, y0: number, x1: number, y1: number]

/** 房主每次結算廣播的內容；所有人用同一份資料算出同樣結果。 */
export interface WashBatch {
  seq: number
  power: number
  radius: number
  strokes: Stroke[]
}

const {cell, zoneW, zoneH} = BALANCE.map

export class World {
  readonly zones: ZoneGrid[]
  readonly solids: Rect[]
  readonly size: {w: number; h: number}
  readonly spawn: Point
  /** 髒度有變動的格子範圍，畫面讀取後清空。 */
  readonly changed: Rect[] = []
  /** 最近一次結算有洗到的分區 */
  touched: number[] = []

  constructor(readonly town: TownDef) {
    this.zones = buildZones(town)
    this.solids = townSolids(town)
    this.size = townSize(town)
    const k = townScale(town)
    this.spawn = {x: town.spawn.x * k, y: town.spawn.y * k}
  }

  zoneIndexAt(x: number, y: number): number {
    const zx = clamp(Math.floor(x / zoneW), 0, this.town.cols - 1)
    const zy = clamp(Math.floor(y / zoneH), 0, this.town.rows - 1)
    return zy * this.town.cols + zx
  }

  /** 以全圖格子座標取得分區與索引。 */
  locate(cx: number, cy: number): {zone: ZoneGrid; index: number; zoneIndex: number} | null {
    if (cx < 0 || cy < 0 || cx >= this.town.cols * ZONE_COLS || cy >= this.town.rows * ZONE_ROWS) return null
    const zx = Math.floor(cx / ZONE_COLS)
    const zy = Math.floor(cy / ZONE_ROWS)
    const zoneIndex = zy * this.town.cols + zx
    return {
      zone: this.zones[zoneIndex],
      index: (cy - zy * ZONE_ROWS) * ZONE_COLS + (cx - zx * ZONE_COLS),
      zoneIndex
    }
  }

  /** 這個位置是否還有頑固污垢。 */
  toughAt(p: Point): boolean {
    const at = this.locate(Math.floor(p.x / cell), Math.floor(p.y / cell))
    return !!at && at.zone.tough[at.index] !== 0 && at.zone.level[at.index] > 0
  }

  zoneProgress(i: number): number {
    const z = this.zones[i]
    return z.total === 0 ? 1 : 1 - z.remaining / z.total
  }

  townProgress(): number {
    let total = 0
    let remaining = 0
    for (const z of this.zones) {
      total += z.total
      remaining += z.remaining
    }
    return total === 0 ? 1 : 1 - remaining / total
  }

  get complete(): boolean {
    return this.zones.every(z => z.done)
  }

  /** 套用一次結算，回傳這次剛洗完的分區編號。 */
  apply(batch: WashBatch): number[] {
    const {edgeFalloff, toughSolo, toughTogether, finishAt} = BALANCE.wash
    const {radius, power, strokes} = batch
    const touched = new Set<number>()

    // 先記下每格各玩家造成的力道，全部算完再扣，結果與順序無關。
    const hits = new Map<number, {amount: number; slots: number}>()
    const cols = this.town.cols * ZONE_COLS
    for (const [slot, x0, y0, x1, y1] of strokes) {
      const len = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0))
      const spread = (2 * radius) / (2 * radius + len)
      const cx0 = Math.floor((Math.min(x0, x1) - radius) / cell)
      const cx1 = Math.floor((Math.max(x0, x1) + radius) / cell)
      const cy0 = Math.floor((Math.min(y0, y1) - radius) / cell)
      const cy1 = Math.floor((Math.max(y0, y1) + radius) / cell)
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          if (cx < 0 || cx >= cols || cy < 0) continue
          const d = distToSegment((cx + 0.5) * cell, (cy + 0.5) * cell, x0, y0, x1, y1)
          if (d > radius) continue
          const amount = power * spread * (1 - (1 - edgeFalloff) * (d / radius))
          const key = cy * cols + cx
          const hit = hits.get(key)
          if (hit) {
            hit.amount += amount
            hit.slots |= 1 << slot
          } else hits.set(key, {amount, slots: 1 << slot})
        }
      }
      this.changed.push({x: cx0, y: cy0, w: cx1 - cx0 + 1, h: cy1 - cy0 + 1})
    }

    for (const [key, hit] of hits) {
      const at = this.locate(key % cols, Math.floor(key / cols))
      if (!at) continue
      const {zone, index, zoneIndex} = at
      const level = zone.level[index]
      if (level === 0) continue
      let amount = hit.amount
      if (zone.tough[index]) amount *= (hit.slots & (hit.slots - 1)) !== 0 ? toughTogether : toughSolo
      const next = Math.max(0, level - Math.max(1, Math.round(amount)))
      zone.level[index] = next
      zone.remaining -= level - next
      touched.add(zoneIndex)
    }

    const finished: number[] = []
    this.touched = [...touched].sort((a, b) => a - b)
    for (const i of this.touched) {
      const zone = this.zones[i]
      if (!zone.done && zone.remaining <= zone.total * finishAt) {
        this.finishZone(i)
        finished.push(i)
      }
    }
    return finished
  }

  finishZone(i: number) {
    const zone = this.zones[i]
    zone.level.fill(0)
    zone.remaining = 0
    zone.done = true
    this.markZoneChanged(i)
  }

  markZoneChanged(i: number) {
    this.changed.push({
      x: (i % this.town.cols) * ZONE_COLS,
      y: Math.floor(i / this.town.cols) * ZONE_ROWS,
      w: ZONE_COLS,
      h: ZONE_ROWS
    })
  }
}

/** 水柱落點：超過射程就停在最遠處。 */
export function aimPoint(from: Point, target: Point, range = BALANCE.wash.range): Point {
  const dx = target.x - from.x
  const dy = target.y - from.y
  const d = Math.sqrt(dx * dx + dy * dy)
  if (d <= range) return {x: target.x, y: target.y}
  return {x: from.x + (dx / d) * range, y: from.y + (dy / d) * range}
}
