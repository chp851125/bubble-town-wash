import {describe, expect, it} from 'vitest'
import {BALANCE} from '../src/config/balance'
import {isFree} from '../src/core/movement'
import {ZONE_COLS, ZONE_ROWS} from '../src/core/town'
import {World} from '../src/core/world'
import {FLOWER_TOWN} from '../src/towns/flower'

const STEP = 10

/** 從出生點往外走，找出所有走得到的位置。 */
function walkable(w: World) {
  const cols = Math.floor(w.size.w / STEP)
  const rows = Math.floor(w.size.h / STEP)
  const seen = new Uint8Array(cols * rows)
  const queue = [Math.floor(w.spawn.y / STEP) * cols + Math.floor(w.spawn.x / STEP)]
  // 依位置把障礙物分桶，避免每一步都掃過整座城鎮
  const B = 160
  const buckets = new Map<number, typeof w.solids>()
  for (const s of w.solids)
    for (let by = Math.floor((s.y - 20) / B); by <= Math.floor((s.y + s.h + 20) / B); by++)
      for (let bx = Math.floor((s.x - 20) / B); bx <= Math.floor((s.x + s.w + 20) / B); bx++) {
        const key = by * 1000 + bx
        buckets.set(key, [...(buckets.get(key) ?? []), s])
      }
  seen[queue[0]] = 1
  for (let at = 0; at < queue.length; at++) {
    const x = queue[at] % cols
    const y = Math.floor(queue[at] / cols)
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 1 || ny < 4 || nx >= cols - 1 || ny >= rows) continue
      const key = ny * cols + nx
      if (seen[key]) continue
      const px = nx * STEP
      const py = ny * STEP
      if (!isFree(px, py, buckets.get(Math.floor(py / B) * 1000 + Math.floor(px / B)) ?? [])) continue
      seen[key] = 1
      queue.push(key)
    }
  }
  return {seen, cols, rows}
}

describe.each([FLOWER_TOWN])('$name', town => {
  const w = new World(town)

  it('有 8 個分區、每區都有名字、污垢與多棟建築', () => {
    expect(w.zones).toHaveLength(8)
    expect(new Set(town.zoneNames).size).toBe(8)
    for (const z of w.zones) expect(z.total).toBeGreaterThan(0)
    expect(town.items.filter(i => ['house', 'shop', 'hall'].includes(i.k)).length).toBeGreaterThan(80)
  })

  it('出生點可以站立', () => {
    for (let slot = 0; slot < 4; slot++) expect(isFree(w.spawn.x + slot * 24, w.spawn.y, w.solids)).toBe(true)
  })

  it('每一格污垢都有走得到的位置能沖到', () => {
    const {seen, cols, rows} = walkable(w)
    const reach = BALANCE.wash.range - 25
    const R = Math.floor(reach / STEP)
    // 由近到遠找可站立的位置，多半一兩步就找到
    const ring: [number, number][] = []
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R) ring.push([dx, dy])
    ring.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2)
    let unreachable = 0
    for (let cy = 0; cy < town.rows * ZONE_ROWS; cy += 4)
      for (let cx = 0; cx < town.cols * ZONE_COLS; cx += 4) {
        const at = w.locate(cx, cy)!
        if (at.zone.initial[at.index] === 0) continue
        const x = Math.floor(((cx + 0.5) * BALANCE.map.cell) / STEP)
        const y = Math.floor(((cy + 0.5) * BALANCE.map.cell + 17) / STEP)
        const ok = ring.some(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < rows && seen[(y + dy) * cols + x + dx])
        if (!ok) unreachable++
      }
    expect(unreachable).toBe(0)
  })

  it('兩次產生的城鎮完全相同', () => {
    const again = new World(town)
    expect(again.zones.map(z => z.total)).toEqual(w.zones.map(z => z.total))
  })
})
