import {describe, expect, it} from 'vitest'
import {decodeWorld, deflate, encodeWorld, inflate} from '../src/core/snapshot'
import {World} from '../src/core/world'
import {Coop} from '../src/game/coop'
import type {GameMsg, SnapshotMeta} from '../src/game/messages'
import {Session} from '../src/net/session'
import {PRACTICE} from '../src/towns/practice'
import {FakeNet} from './fakeNet'

const wait = (ms = 15) => new Promise(r => setTimeout(r, ms))
const find = (id: string) => (id === PRACTICE.id ? PRACTICE : undefined)

/** 用假網路組出一位玩家；filter 可模擬漏接訊息。 */
function player(net: FakeNet, isHost: boolean, cid: string, filter: (m: GameMsg) => boolean = () => true) {
  let coop: Coop
  const done: number[] = []
  const session: Session = new Session(isHost, {roomId: 'r', password: 'p'}, cid, net.connect, {
    onState: s => s === 'reconnecting' && coop.onDisconnected(),
    onRoster: r => coop.onRoster(r),
    onMessage: (m, p) => filter(m as unknown as GameMsg) && coop.onMessage(m as unknown as GameMsg, p),
    onBinary: (d, m) => void coop.onSnapshot(d, m as SnapshotMeta),
    onSeated: (_, p) => void coop.sendSnapshot(p)
  })
  coop = new Coop(session, PRACTICE, find, {onWorld: () => {}, onZonesDone: z => done.push(...z)})
  return {session, coop, done}
}

const spray = (c: Coop, x: number, y: number) => c.setLocal({x: 600, y: 600, aimX: x, aimY: y, spray: true}, false)

describe('狀態壓縮', () => {
  it('還原後完全一致，而且比原始資料小很多', async () => {
    const a = new World(PRACTICE)
    for (let i = 0; i < 60; i++) a.apply({seq: i, power: 60, radius: 26, strokes: [[0, i * 15, 580, i * 15 + 15, 590]]})
    const packed = await deflate(encodeWorld(a))
    const b = new World(PRACTICE)
    decodeWorld(b, await inflate(packed as Uint8Array<ArrayBuffer>))
    expect(b.zones[0].level).toEqual(a.zones[0].level)
    expect(b.zones[0].remaining).toBe(a.zones[0].remaining)
    expect(packed.length).toBeLessThan(a.zones[0].level.length / 10)
  })

  it('損毀的資料會被拒絕，原狀態不變', () => {
    const w = new World(PRACTICE)
    const before = w.zones[0].level.slice()
    expect(() => decodeWorld(w, encodeWorld(w).slice(0, 3))).toThrow()
    expect(w.zones[0].level).toEqual(before)
  })
})

describe('多人同步', () => {
  it('兩人清洗後，雙方污垢完全相同', async () => {
    const net = new FakeNet()
    const host = player(net, true, 'h')
    await wait()
    const guest = player(net, false, 'g')
    await wait()
    expect(guest.coop.ready).toBe(true)
    for (let i = 0; i < 40; i++) {
      spray(host.coop, 600 + i * 4, 560)
      spray(guest.coop, 500 - i * 3, 590)
      guest.coop.tick(i * 100)
      await Promise.resolve()
      host.coop.tick(i * 100)
    }
    await wait()
    expect(host.coop.world.townProgress()).toBeGreaterThan(0)
    expect(guest.coop.world.zones[0].level).toEqual(host.coop.world.zones[0].level)
    expect(host.coop.players.get(1)!.aimX).toBe(500 - 39 * 3)
  })

  it('中途加入會拿到目前進度，之後持續一致', async () => {
    const net = new FakeNet()
    const host = player(net, true, 'h')
    await wait()
    for (let i = 0; i < 30; i++) {
      spray(host.coop, 500 + i * 5, 570)
      host.coop.tick(i * 100)
    }
    const late = player(net, false, 'l')
    for (let i = 30; i < 60; i++) {
      host.coop.tick(i * 100)
      await Promise.resolve()
    }
    await wait()
    expect(late.coop.ready).toBe(true)
    expect(late.coop.world.zones[0].level).toEqual(host.coop.world.zones[0].level)
  })

  it('漏接批次時會自動要求重傳並恢復一致', async () => {
    const net = new FakeNet()
    const host = player(net, true, 'h')
    await wait()
    const guest = player(net, false, 'g', m => !(m.t === 'w' && m.q === 5))
    await wait()
    for (let i = 0; i < 20; i++) {
      spray(host.coop, 500 + i * 5, 570)
      host.coop.tick(i * 100)
      await Promise.resolve()
    }
    await wait()
    expect(guest.coop.ready).toBe(true)
    expect(guest.coop.world.zones[0].level).toEqual(host.coop.world.zones[0].level)
  })

  it('有人離開後，不會留下還在噴水的分身', async () => {
    const net = new FakeNet()
    const host = player(net, true, 'h')
    await wait()
    const guest = player(net, false, 'g')
    await wait()
    spray(guest.coop, 500, 570)
    guest.coop.tick(0)
    await wait()
    expect(host.coop.players.has(1)).toBe(true)
    guest.session.leave()
    await wait()
    expect(host.coop.players.has(1)).toBe(false)
  })
})
