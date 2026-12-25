import {expect, it} from 'vitest'
import {claimSteps, newShared, sanitizeShared, stepReward} from '../src/core/progress'
import {World} from '../src/core/world'
import {TOWNS} from '../src/towns'

it('分區每洗 10% 給一次金幣，不重複領', () => {
  const world = new World(TOWNS[0])
  const shared = newShared()
  const zone = world.zones[0]
  const washTo = (part: number) => (zone.remaining = Math.floor(zone.total * (1 - part)))

  washTo(0.09)
  expect(claimSteps(shared, world, [0])).toBe(0)
  washTo(0.34)
  expect(claimSteps(shared, world, [0])).toBe(3 * stepReward('flower'))
  expect(claimSteps(shared, world, [0])).toBe(0)
  world.finishZone(0)
  expect(claimSteps(shared, world, [0])).toBe(7 * stepReward('flower'))
  expect(shared.coins).toBe(10 * stepReward('flower'))
  expect(sanitizeShared(shared, ['flower']).paid).toEqual(shared.paid)
})
