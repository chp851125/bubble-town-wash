import {BALANCE} from '../config/balance'
import type {Point} from './geometry'
import {ZONE_COLS, ZONE_ROWS} from './town'
import type {World} from './world'

const {cell, zoneW, zoneH} = BALANCE.map

export interface DirtHint {
  /** 每一小塊還有髒污的地方（遊戲像素） */
  spots: Point[]
  /** 離指定位置最近的一處；全部洗完為 null */
  nearest: Point | null
}

/** 把地圖切成 block×block 格的小塊，回報還有髒污的位置；再淡的污垢也算。 */
export function findDirt(world: World, from: Point, block = 8): DirtHint {
  const spots: Point[] = []
  let nearest: Point | null = null
  let best = Infinity
  world.zones.forEach((zone, i) => {
    if (zone.done) return
    const left = (i % world.town.cols) * zoneW
    const top = Math.floor(i / world.town.cols) * zoneH
    for (let by = 0; by < ZONE_ROWS; by += block)
      for (let bx = 0; bx < ZONE_COLS; bx += block) {
        let sx = 0
        let sy = 0
        let n = 0
        for (let y = by; y < Math.min(by + block, ZONE_ROWS); y++)
          for (let x = bx; x < Math.min(bx + block, ZONE_COLS); x++)
            if (zone.level[y * ZONE_COLS + x]) {
              sx += x
              sy += y
              n++
            }
        if (!n) continue
        const p = {x: left + (sx / n + 0.5) * cell, y: top + (sy / n + 0.5) * cell}
        spots.push(p)
        const d = (p.x - from.x) ** 2 + (p.y - from.y) ** 2
        if (d < best) {
          best = d
          nearest = p
        }
      }
  })
  return {spots, nearest}
}
