import {describe, expect, it} from 'vitest'
import {findDirt} from '../src/core/dirtHint'
import {World} from '../src/core/world'
import {PRACTICE} from '../src/towns/practice'

/** 把整座城鎮洗掉，只在指定格子留一點很淡的污垢。 */
function lastSpeck(cx: number, cy: number) {
  const w = new World(PRACTICE)
  w.zones.forEach((_, i) => w.finishZone(i))
  const at = w.locate(cx, cy)!
  at.zone.done = false
  at.zone.level[at.index] = 1
  return w
}

describe('髒污提示', () => {
  it('只剩一小點淡污垢也找得到位置', () => {
    const {spots, nearest} = findDirt(lastSpeck(100, 60), {x: 0, y: 0})
    expect(spots).toEqual([{x: 502.5, y: 302.5}])
    expect(nearest).toEqual(spots[0])
  })

  it('指向最近的那一處', () => {
    const w = new World(PRACTICE)
    const from = {x: 600, y: 600}
    const {spots, nearest} = findDirt(w, from)
    const d = (p: {x: number; y: number}) => Math.hypot(p.x - from.x, p.y - from.y)
    expect(d(nearest!)).toBe(Math.min(...spots.map(d)))
  })

  it('全部洗完就沒有提示', () => {
    const w = new World(PRACTICE)
    w.zones.forEach((_, i) => w.finishZone(i))
    expect(findDirt(w, {x: 0, y: 0})).toEqual({spots: [], nearest: null})
  })
})
