import {expect, it} from 'vitest'
import {HostSim} from '../src/core/hostSim'
import {World} from '../src/core/world'
import {FLOWER_TOWN} from '../src/towns/flower'
import {simulate} from './bots'

it('兩人洗完第一座城鎮約 30 分鐘（模擬玩家）', () => {
  const minutes = simulate(new World(FLOWER_TOWN), 2, new HostSim()) / 60
  console.log(`模擬時間 ${minutes.toFixed(1)} 分鐘`)
  expect(minutes).toBeGreaterThan(20)
  expect(minutes).toBeLessThan(40)
}, 60_000)
