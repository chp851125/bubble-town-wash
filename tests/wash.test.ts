import {describe, expect, it} from 'vitest'
import {BALANCE} from '../src/config/balance'
import {HostSim} from '../src/core/hostSim'
import {BODY, isFree, movePlayer} from '../src/core/movement'
import {aimPoint, World, type WashBatch} from '../src/core/world'
import {PRACTICE} from '../src/towns/practice'

const levelAt = (w: World, x: number, y: number) => {
  const at = w.locate(Math.floor(x / BALANCE.map.cell), Math.floor(y / BALANCE.map.cell))!
  return at.zone.level[at.index]
}
const batch = (seq: number, strokes: WashBatch['strokes']): WashBatch => ({seq, power: 60, radius: 26, strokes})
const TOUGH = PRACTICE.tough[0]

describe('清洗', () => {
  it('沖水會降低髒度與提高完成度', () => {
    const w = new World(PRACTICE)
    for (let i = 0; i < 30; i++) w.apply(batch(i, [[0, 200, 570, 200, 570]]))
    expect(levelAt(w, 200, 570)).toBe(0)
    expect(w.townProgress()).toBeGreaterThan(0)
  })

  it('remaining 與實際格子總和一致', () => {
    const w = new World(PRACTICE)
    for (let i = 0; i < 40; i++) w.apply(batch(i, [[0, i * 20, 570, i * 20 + 20, 570], [1, i * 10, 300, i * 10, 310]]))
    expect(w.zones[0].remaining).toBe(w.zones[0].level.reduce((a, b) => a + b, 0))
  })

  it('同一批次的筆觸順序不影響結果', () => {
    const a = new World(PRACTICE)
    const b = new World(PRACTICE)
    a.apply(batch(1, [[0, 700, 570, 740, 570], [1, 750, 560, 730, 580]]))
    b.apply(batch(1, [[1, 750, 560, 730, 580], [0, 700, 570, 740, 570]]))
    expect(a.zones[0].level).toEqual(b.zones[0].level)
  })

  it('頑固污垢：單人洗得掉，兩人同時沖快很多', () => {
    const ticks = (slots: number[]) => {
      const w = new World(PRACTICE)
      let n = 0
      while (levelAt(w, TOUGH.x, TOUGH.y) > 0 && n < 1000) w.apply(batch(++n, slots.map(s => [s, TOUGH.x, TOUGH.y, TOUGH.x, TOUGH.y])))
      return n
    }
    expect(ticks([0])).toBeLessThan(1000)
    expect(ticks([0])).toBeGreaterThan(ticks([0, 1]) * 5)
  })

  it('剩一點點時自動收尾，且只回報一次', () => {
    const w = new World(PRACTICE)
    const zone = w.zones[0]
    zone.level.fill(0)
    const at = w.locate(40, 114)!
    zone.level[at.index] = zone.remaining = 200
    expect(w.apply(batch(1, [[0, 202, 572, 202, 572]]))).toEqual([0])
    expect(w.apply(batch(2, [[0, 202, 572, 202, 572]]))).toEqual([])
    expect(w.complete).toBe(true)
  })

  it('水柱不會超過射程', () => {
    expect(aimPoint({x: 0, y: 0}, {x: 9999, y: 0}).x).toBe(BALANCE.wash.range)
  })

  it('停止噴水後再噴，不會把兩個落點連成一線', () => {
    const w = new World(PRACTICE)
    const sim = new HostSim()
    const input = {x: 300, y: 600, aimX: 200, aimY: 570, spray: true}
    sim.setInput(0, input)
    sim.tick(w)
    sim.setInput(0, {...input, spray: false})
    expect(sim.tick(w)).toBeNull()
    sim.setInput(0, {...input, aimX: 400})
    expect(sim.tick(w)!.batch.strokes[0]).toEqual([0, 400, 570, 400, 570])
  })
})

describe('走路', () => {
  it('不會走進房子，也不會走出地圖', () => {
    const w = new World(PRACTICE)
    let p = {x: 240, y: 470}
    for (let i = 0; i < 200; i++) p = movePlayer(p, {x: 0, y: -1}, 210, 0.05, w.solids, w.size)
    expect(p.y).toBeGreaterThan(370)
    expect(isFree(p.x, p.y, w.solids)).toBe(true)
    for (let i = 0; i < 400; i++) p = movePlayer(p, {x: -1, y: 1}, 210, 0.05, w.solids, w.size)
    expect(p.x).toBeGreaterThanOrEqual(BODY.w / 2)
    expect(p.y).toBeLessThanOrEqual(w.size.h)
  })
})
