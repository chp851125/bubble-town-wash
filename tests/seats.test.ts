import {expect, it, vi} from 'vitest'
import {Session} from '../src/net/session'
import {FakeNet} from './fakeNet'

vi.mock('../src/config/app', async original => ({...(await original<typeof import('../src/config/app')>()), MAX_PLAYERS: 6}))

it('座位數跟著人數上限走', async () => {
  const net = new FakeNet()
  const open = (isHost: boolean, cid: string) => new Session(isHost, {roomId: 'r', password: 'p'}, cid, net.connect, {onState: () => {}, onRoster: () => {}})
  const host = open(true, 'h')
  await new Promise(r => setTimeout(r, 5))
  const guests = ['a', 'b', 'c', 'd', 'e', 'f'].map(c => open(false, c))
  await new Promise(r => setTimeout(r, 15))
  expect(host.roster.map(r => r.slot)).toEqual([0, 1, 2, 3, 4, 5])
  expect(guests.map(g => g.state).sort()).toEqual(['closed', 'playing', 'playing', 'playing', 'playing', 'playing'])
})
