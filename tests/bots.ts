import {BALANCE} from '../src/config/balance'
import {HostSim} from '../src/core/hostSim'
import {ZONE_COLS, ZONE_ROWS} from '../src/core/town'
import type {World} from '../src/core/world'

const {cell} = BALANCE.map

/** 每次結算瞄準點最多移動多遠，近似一般人掃動滑鼠的速度。 */
const AIM_STEP = 14

interface Bot {
  x: number
  y: number
  ax: number
  ay: number
  goal: {cx: number; cy: number} | null
}

const DIRTY = 20

/** 找離 (x, y) 最近、還看得出髒的格子：先看附近，沒有才掃整個分區。 */
function nearest(w: World, x: number, y: number, zone: number) {
  const cx = Math.floor(x / cell)
  const cy = Math.floor(y / cell)
  for (let r = 0; r <= 16; r++)
    for (let i = -r; i <= r; i++)
      for (const [dx, dy] of [[i, -r], [i, r], [-r, i], [r, i]]) {
        const at = w.locate(cx + dx, cy + dy)
        if (at && at.zoneIndex === zone && at.zone.level[at.index] > DIRTY) return {cx: cx + dx, cy: cy + dy}
      }
  const {level} = w.zones[zone]
  const ox = (zone % w.town.cols) * ZONE_COLS
  const oy = Math.floor(zone / w.town.cols) * ZONE_ROWS
  let best: {cx: number; cy: number} | null = null
  let bestD = Infinity
  for (let i = 0; i < level.length; i += 3) {
    if (level[i] <= DIRTY) continue
    const gx = ox + (i % ZONE_COLS)
    const gy = oy + Math.floor(i / ZONE_COLS)
    const d = (gx - cx) ** 2 + (gy - cy) ** 2
    if (d < bestD) {
      bestD = d
      best = {cx: gx, cy: gy}
    }
  }
  return best
}

/** 用模擬玩家把城鎮洗完，回傳秒數；onZone 可在分區完成時調整升級。 */
export function simulate(w: World, count: number, sim: HostSim, speed = () => BALANCE.player.speed, onZone: (zone: number) => void = () => {}) {
  const bots: Bot[] = Array.from({length: count}, (_, i) => ({x: w.spawn.x + i * 20, y: w.spawn.y, ax: w.spawn.x, ay: w.spawn.y, goal: null}))
  let ticks = 0
  for (let zone = 0; zone < w.zones.length; zone++)
    while (!w.zones[zone].done && ticks < 60_000) {
      ticks++
      bots.forEach((b, slot) => {
        const at = b.goal && w.locate(b.goal.cx, b.goal.cy)
        if (!at || at.zoneIndex !== zone || at.zone.level[at.index] <= DIRTY) b.goal = nearest(w, b.ax, b.ay, zone)
        let spray = false
        if (b.goal) {
          const target = {x: (b.goal.cx + 0.5) * cell, y: (b.goal.cy + 0.5) * cell}
          const dx = target.x - b.x
          const dy = target.y - b.y
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d > BALANCE.wash.range - 30) {
            // 繞路係數：實際要繞過房子
            const step = (speed() * BALANCE.wash.tickMs) / 1000 / 1.35
            b.x += (dx / d) * step
            b.y += (dy / d) * step
          }
          const mx = target.x - b.ax
          const my = target.y - b.ay
          const m = Math.sqrt(mx * mx + my * my)
          const k = m > AIM_STEP ? AIM_STEP / m : 1
          b.ax += mx * k
          b.ay += my * k
          spray = d <= BALANCE.wash.range
        }
        sim.setInput(slot, {x: b.x, y: b.y, aimX: b.ax, aimY: b.ay, spray})
      })
      for (const z of sim.tick(w)?.finished ?? []) onZone(z)
      w.changed.length = 0
    }
  return (ticks * BALANCE.wash.tickMs) / 1000
}
