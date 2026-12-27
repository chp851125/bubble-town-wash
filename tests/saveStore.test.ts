import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {World} from '../src/core/world'
import {Coop, type Link} from '../src/game/coop'
import {AutoSave, clearHostData, loadHostRoom, loadSave, removeOldSave, saveHostRoom} from '../src/game/saveStore'
import {TOWNS} from '../src/towns'

class FakeStorage {
  data = new Map<string, string>()
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, v: string) => void this.data.set(k, v)
  removeItem = (k: string) => void this.data.delete(k)
}

const link: Link = {isHost: true, slot: 0, send: () => {}, sendToHost: () => {}, sendBinary: () => {}, slotOf: () => undefined}
const newCoop = () => new Coop(link, TOWNS[0], TOWNS, {onWorld: () => {}, onZonesDone: () => {}})
const room = {config: {roomId: 'ABC234', password: 'pass'}, name: '阿明', cid: 'h', since: 5}

let tab: FakeStorage
let browser: FakeStorage
let page: EventTarget
beforeEach(() => {
  vi.stubGlobal('sessionStorage', (tab = new FakeStorage()))
  vi.stubGlobal('localStorage', (browser = new FakeStorage()))
  vi.stubGlobal('window', (page = new EventTarget()))
  vi.stubGlobal('document', new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

it('重新整理的當下就存好，回來後房間與進度都在', async () => {
  const coop = newCoop()
  const auto = new AutoSave(coop, () => expect.unreachable())
  saveHostRoom(room)
  coop.setLocal({x: 600, y: 600, aimX: 640, aimY: 590, spray: true}, false)
  for (let i = 0; i < 20; i++) coop.tick(i * 100)
  coop.shared.coins = 77
  page.dispatchEvent(new Event('pagehide'))
  auto.stop()

  expect(loadHostRoom()).toEqual(room)
  const back = newCoop()
  back.load((await loadSave(TOWNS))!)
  expect(back.shared).toEqual(coop.shared)
  expect(back.world.zones.map(z => z.level)).toEqual(coop.world.zones.map(z => z.level))
  expect(back.world.townProgress()).toBeGreaterThan(0)
})

it('離開房間後，房間與進度都刪除', async () => {
  saveHostRoom(room)
  const auto = new AutoSave(newCoop(), () => {})
  auto.save()
  expect(tab.data.size).toBe(2)
  auto.stop()
  clearHostData()
  page.dispatchEvent(new Event('pagehide'))
  expect(tab.data.size).toBe(0)
  expect(loadHostRoom()).toBeNull()
  expect(await loadSave(TOWNS)).toBeNull()
})

it('損毀的進度會丟出錯誤，舊版留下的存檔會清掉', async () => {
  tab.setItem('btw-save', 'BTW1R.1.AAAA')
  await expect(loadSave(TOWNS)).rejects.toThrow()
  browser.setItem('btw-save', 'BTW1.old')
  removeOldSave()
  expect(browser.data.size).toBe(0)
})

it('三座城鎮都洗到最零碎時，存檔仍放得進瀏覽器', () => {
  const coop = newCoop()
  const worlds = new Map(TOWNS.map(t => [t.id, new World(t)]))
  for (const w of worlds.values()) for (const z of w.zones) for (let i = 0; i < z.level.length; i++) if (z.level[i] > 1) z.level[i]--
  coop.load({shared: coop.shared, town: TOWNS[0].id, worlds})
  const auto = new AutoSave(coop, () => {})
  auto.save()
  auto.stop()
  // 瀏覽器上限約 500 萬字元
  expect(tab.getItem('btw-save')!.length).toBeLessThan(2_500_000)
})
