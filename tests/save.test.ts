import {describe, expect, it} from 'vitest'
import {BALANCE} from '../src/config/balance'
import {buy, newShared, nextCost, sanitizeShared, washPower, washRadius} from '../src/core/progress'
import {decodeSave, encodeSave} from '../src/core/save'
import {World} from '../src/core/world'
import {TOWNS} from '../src/towns'

const [FLOWER, HARBOR] = TOWNS

describe('升級', () => {
  it('金幣不足不能買，買了會扣錢並變強，滿級後停止', () => {
    const s = newShared()
    expect(buy(s, 'pressure')).toBe(false)
    s.coins = 100_000
    const before = washPower(s, 'flower')
    const costs = BALANCE.upgrades.pressure.costs
    for (const cost of costs) {
      const coins = s.coins
      expect(buy(s, 'pressure')).toBe(true)
      expect(coins - s.coins).toBe(cost)
    }
    expect(washPower(s, 'flower')).toBeGreaterThan(before)
    expect(nextCost(s, 'pressure')).toBeNull()
    expect(buy(s, 'pressure')).toBe(false)
  })

  it('噴頭寬度會加大水花', () => {
    const s = newShared()
    const r = washRadius(s)
    s.up.width = 2
    expect(washRadius(s)).toBeGreaterThan(r)
  })

  it('不合理的進度資料會被修正', () => {
    const s = sanitizeShared({coins: -5, up: {pressure: 99, width: 'x'}, cleared: ['snow', '假的']}, ['flower', 'harbor', 'snow'])
    expect(s).toEqual({coins: 0, up: {pressure: 5, width: 0, speed: 0}, cleared: ['snow'], paid: {}})
  })
})

describe('存檔碼', () => {
  async function sample() {
    const flower = new World(FLOWER)
    const harbor = new World(HARBOR)
    for (let i = 0; i < 80; i++) flower.apply({seq: i, power: 40, radius: 26, strokes: [[0, 400 + i * 9, 480, 409 + i * 9, 490]]})
    harbor.finishZone(3)
    const shared = {coins: 345, up: {pressure: 2, width: 1, speed: 0}, cleared: ['flower'], paid: {flower: [10, 3, 0]}}
    return {flower, harbor, shared, code: await encodeSave({shared, town: 'harbor', worlds: new Map([['flower', flower], ['harbor', harbor]])})}
  }

  it('匯出後匯入，所有進度完全還原', async () => {
    const {flower, harbor, shared, code} = await sample()
    const save = await decodeSave(`  ${code.slice(0, 40)}\n${code.slice(40)} `, TOWNS)
    expect(save.shared).toEqual(shared)
    expect(save.town).toBe('harbor')
    expect(save.worlds.get('flower')!.zones.map(z => z.remaining)).toEqual(flower.zones.map(z => z.remaining))
    expect(save.worlds.get('flower')!.zones[0].level).toEqual(flower.zones[0].level)
    expect(save.worlds.get('harbor')!.zones[3].done).toBe(harbor.zones[3].done)
    expect(code.length).toBeLessThan(20_000)
  })

  it('亂打、缺字或被改過的存檔碼會被拒絕', async () => {
    const {code} = await sample()
    for (const bad of ['', 'hello', 'BTW1.', code.slice(0, -10), code.replace('BTW1.', 'BTW1.0')]) await expect(decodeSave(bad, TOWNS)).rejects.toThrow()
  })
})
