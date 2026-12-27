import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {CLOSE_TEXT, Session, TIMING, type CloseReason, type SessionState} from '../src/net/session'
import {FakeNet} from './fakeNet'

let net: FakeNet
beforeEach(() => {
  vi.useFakeTimers()
  net = new FakeNet()
})
afterEach(() => vi.useRealTimers())

const settle = () => vi.advanceTimersByTimeAsync(1)

function open(isHost: boolean, cid: string, password = 'pw', roomId = '1234', name = '', since?: number) {
  const log: [SessionState, CloseReason | undefined][] = []
  const seated: number[] = []
  const strangers: number[] = []
  const session = new Session(isHost, {roomId, password}, cid, net.connect, {
    onState: (s, r) => log.push([s, r]),
    onRoster: () => {},
    onSeated: s => seated.push(s),
    onStranger: () => strangers.push(1)
  }, name, since)
  return {session, seated, strangers, reason: () => log.at(-1)?.[1]}
}

describe('房間流程', () => {
  it('開房與加入後互相看得到，座位不重複', async () => {
    const host = open(true, 'h')
    await settle()
    const a = open(false, 'a')
    const b = open(false, 'b')
    await settle()
    expect([a.session.state, b.session.state]).toEqual(['playing', 'playing'])
    expect(host.session.roster.map(r => r.slot)).toEqual([0, 1, 2])
    expect(a.session.roster).toEqual(b.session.roster)
    expect(new Set([a.session.slot, b.session.slot])).toEqual(new Set([1, 2]))
    expect(host.seated).toEqual([1, 2])
  })

  it('大家看得到彼此的暱稱', async () => {
    const host = open(true, 'h', 'pw', '1234', '阿明')
    await settle()
    const a = open(false, 'a', 'pw', '1234', '  小華 ')
    await settle()
    expect(a.session.roster.map(r => r.name)).toEqual(['阿明', '小華'])
    expect(host.session.roster).toEqual(a.session.roster)
  })

  it('沒有房主時逾時顯示找不到房間', async () => {
    const a = open(false, 'a')
    const b = open(false, 'b')
    await vi.advanceTimersByTimeAsync(TIMING.findHostMs + 10)
    expect(a.reason()).toBe('not-found')
    expect(b.reason()).toBe('not-found')
  })

  it('房主比較晚開房也接得上', async () => {
    const a = open(false, 'a')
    await vi.advanceTimersByTimeAsync(5000)
    open(true, 'h')
    await settle()
    expect(a.session.state).toBe('playing')
  })

  it('密碼錯誤有專屬訊息，房主與其他玩家不受影響', async () => {
    const host = open(true, 'h')
    await settle()
    const ok = open(false, 'ok')
    await settle()
    const bad = open(false, 'bad', 'oops')
    await vi.advanceTimersByTimeAsync(TIMING.passwordGraceMs + 10)
    expect(bad.reason()).toBe('wrong-password')
    expect(host.session.state).toBe('playing')
    expect(ok.session.state).toBe('playing')
  })

  it('只有房主端知道密碼不符時，由房主提示，15 秒內不重複', async () => {
    net.tells = 'older'
    const host = open(true, 'h')
    await settle()
    const ok = open(false, 'ok')
    await settle()
    const bad = open(false, 'bad', 'oops')
    open(false, 'bad2', 'oops')
    await settle()
    expect(host.strangers).toHaveLength(1)
    expect(ok.strangers).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(TIMING.strangerMs)
    open(false, 'bad3', 'oops')
    await settle()
    expect(host.strangers).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(TIMING.findHostMs)
    expect(bad.reason()).toBe('not-found')
    expect(CLOSE_TEXT['not-found']).toContain('密碼都正確')
  })

  it('第五人會收到房間已滿', async () => {
    open(true, 'h')
    await settle()
    for (const id of ['a', 'b', 'c']) open(false, id)
    await settle()
    const extra = open(false, 'd')
    await settle()
    expect(extra.reason()).toBe('room-full')
  })

  it('有人離開後空出的座位可以再坐', async () => {
    open(true, 'h')
    await settle()
    const [a] = ['a', 'b', 'c'].map(id => open(false, id))
    await settle()
    a.session.leave()
    await settle()
    const d = open(false, 'd')
    await settle()
    expect(d.session.state).toBe('playing')
    expect(d.session.slot).toBe(a.session.slot)
  })

  it('房主主動離開時，其他人立刻收到通知', async () => {
    const host = open(true, 'h')
    await settle()
    const a = open(false, 'a')
    await settle()
    host.session.leave()
    await settle()
    expect(a.reason()).toBe('host-left')
  })

  it('房主斷線後在時限內回來可以接續，否則關閉', async () => {
    open(true, 'h')
    await settle()
    const a = open(false, 'a')
    await settle()
    net.drop('1234', 'p1')
    expect(a.session.state).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(50_000)
    open(true, 'h')
    await settle()
    expect(a.session.state).toBe('playing')
    net.drop('1234', 'p3')
    await vi.advanceTimersByTimeAsync(TIMING.reconnectMs + 10)
    expect(a.reason()).toBe('host-left')
  })

  it('同一人重連拿回原座位，舊連線還在也不會多佔一位', async () => {
    const host = open(true, 'h')
    await settle()
    open(false, 'a')
    await settle()
    open(false, 'b')
    await settle()
    const again = open(false, 'a')
    await settle()
    expect(again.session.slot).toBe(1)
    expect(host.session.roster).toHaveLength(3)
  })

  it('複製分頁時由新分頁接手，舊分頁會收到通知並關閉', async () => {
    const host = open(true, 'h')
    await settle()
    const first = open(false, 'a')
    await settle()
    const second = open(false, 'a')
    await settle()
    expect([first.session.state, first.reason()]).toEqual(['closed', 'moved'])
    expect([second.session.state, second.session.slot]).toEqual(['playing', 1])
    expect(host.session.roster).toHaveLength(2)
  })

  it('報到或宣告遺失時會自動重問，不會重複入座', async () => {
    const host = open(true, 'h')
    await settle()
    net.lose = m => m.t === 'host'
    const a = open(false, 'a')
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    net.lose = m => m.t === 'join'
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    expect(a.session.state).toBe('searching')
    net.lose = () => false
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    expect(a.session.state).toBe('playing')
    expect(host.seated).toEqual([1])
    const {sent} = net
    await vi.advanceTimersByTimeAsync(TIMING.retryMs * 5)
    expect(net.sent).toBe(sent)
  })

  it('房主重新整理只斷線不關房，回來後大家接上並坐回原位', async () => {
    const host = open(true, 'h', 'pw', '1234', '', 5)
    await settle()
    const guests = ['a', 'b', 'c'].map(id => open(false, id))
    await settle()
    const slots = guests.map(g => g.session.slot)
    guests[0].session.leave()
    host.session.suspend()
    await vi.advanceTimersByTimeAsync(3000)
    expect(guests.slice(1).map(g => g.session.state)).toEqual(['reconnecting', 'reconnecting'])
    const again = open(true, 'h', 'pw', '1234', '', 5)
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    expect(guests.slice(1).map(g => [g.session.state, g.session.slot])).toEqual(slots.slice(1).map(s => ['playing', s]))
    expect(again.session.roster).toHaveLength(3)
  })

  it('新房主比舊房主的離線通知更早到，也能接上', async () => {
    const old = open(true, 'h', 'pw', '1234', '', 5)
    await settle()
    const a = open(false, 'a')
    await vi.advanceTimersByTimeAsync(100)
    const fresh = open(true, 'h', 'pw', '1234', '', 5)
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    expect(old.reason()).toBe('moved')
    expect(a.session.state).toBe('playing')
    expect(fresh.session.roster).toHaveLength(2)
    expect(a.session.slotOf('p3')).toBe(0)
  })

  it('別人用同房號開房，不會搶走正在玩的人', async () => {
    const host = open(true, 'h')
    await settle()
    const a = open(false, 'a')
    await vi.advanceTimersByTimeAsync(100)
    open(true, 'other')
    await vi.advanceTimersByTimeAsync(TIMING.retryMs + 10)
    expect([host.session.state, a.session.state]).toEqual(['playing', 'playing'])
    expect(a.session.slotOf('p1')).toBe(0)
  })

  it('同房號已有人開房時，較晚的房主會被擋下', async () => {
    const first = open(true, 'h1')
    await vi.advanceTimersByTimeAsync(1000)
    const second = open(true, 'h2')
    await settle()
    expect(second.reason()).toBe('room-taken')
    expect(first.session.state).toBe('playing')
  })
})
