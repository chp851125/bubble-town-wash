import {expect, it} from 'vitest'
import {HostSim} from '../src/core/hostSim'
import {World} from '../src/core/world'
import {buy, newShared, nextCost, townReward, UPGRADE_KINDS, walkSpeed, washPower, washRadius, claimSteps} from '../src/core/progress'
import {TOWNS} from '../src/towns'
import {simulate} from './bots'

it('兩人洗完每座城鎮約 30 分鐘（模擬玩家，邊洗邊升級）', () => {
  const shared = newShared()
  const minutes = TOWNS.map(town => {
    const sim = new HostSim()
    const apply = () => {
      sim.power = washPower(shared, town.id)
      sim.radius = washRadius(shared)
    }
    apply()
    const world = new World(town)
    const seconds = simulate(world, 2, sim, () => walkSpeed(shared), () => {
      if (!claimSteps(shared, world, world.touched)) return
      // 有錢就買最便宜的升級
      for (;;) {
        const options = UPGRADE_KINDS.filter(k => nextCost(shared, k) !== null).sort((a, b) => nextCost(shared, a)! - nextCost(shared, b)!)
        if (!options.length || !buy(shared, options[0])) break
      }
      apply()
    })
    shared.coins += townReward(town.id)
    return seconds / 60
  })
  console.log(`模擬時間（分鐘）${minutes.map(m => m.toFixed(1)).join('、')}；升級 ${JSON.stringify(shared.up)}；剩餘金幣 ${shared.coins}`)
  for (const m of minutes) {
    expect(m).toBeGreaterThan(24)
    expect(m).toBeLessThan(36)
  }
}, 60_000)
