import {BALANCE} from '../config/balance'
import type {Point} from './geometry'
import {aimPoint, type Stroke, type WashBatch, type World} from './world'

export interface PlayerInput {
  x: number
  y: number
  aimX: number
  aimY: number
  spray: boolean
}

/** 水槍高度：水柱從腳底往上這麼多像素的位置射出。 */
export const GUN_Y = 26

export const gunOrigin = (p: Point): Point => ({x: p.x, y: p.y - GUN_Y})

/** 房主權威結算：收集每位玩家最新輸入，定時產生清洗批次。 */
export class HostSim {
  seq = 0
  power = BALANCE.wash.power
  radius = BALANCE.wash.radius
  private inputs = new Map<number, PlayerInput>()
  private last = new Map<number, Point>()

  setInput(slot: number, input: PlayerInput) {
    this.inputs.set(slot, input)
  }

  remove(slot: number) {
    this.inputs.delete(slot)
    this.last.delete(slot)
  }

  reset() {
    this.inputs.clear()
    this.last.clear()
  }

  /** 沒有人噴水時回傳 null，就不必廣播。 */
  tick(world: World): {batch: WashBatch; finished: number[]} | null {
    const strokes: Stroke[] = []
    for (const [slot, input] of this.inputs) {
      if (!input.spray) {
        this.last.delete(slot)
        continue
      }
      const hit = aimPoint(gunOrigin(input), {x: input.aimX, y: input.aimY})
      const to = {x: Math.round(hit.x), y: Math.round(hit.y)}
      const from = this.last.get(slot) ?? to
      strokes.push([slot, from.x, from.y, to.x, to.y])
      this.last.set(slot, to)
    }
    if (strokes.length === 0) return null
    const batch: WashBatch = {seq: ++this.seq, power: this.power, radius: this.radius, strokes}
    return {batch, finished: world.apply(batch)}
  }
}
