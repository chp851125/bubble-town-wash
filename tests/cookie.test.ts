import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {migrateOldStorage, readCookie, renewCookies, writeCookie} from '../src/ui/cookie'
import {FakeStorage} from './fakeStorage'

const DAY = 24 * 60 * 60 * 1000

/** 模擬瀏覽器的 cookie：會依 Max-Age 過期。 */
class FakeDocument extends EventTarget {
  jar = new Map<string, {value: string; until: number}>()
  writes: string[] = []
  get cookie() {
    return [...this.jar].filter(([, c]) => c.until > Date.now()).map(([k, c]) => `${k}=${c.value}`).join('; ')
  }
  set cookie(text: string) {
    this.writes.push(text)
    const [, key, value] = /^([^=]+)=([^;]*)/.exec(text)!
    this.jar.set(key, {value, until: Date.now() + Number(/Max-Age=(\d+)/.exec(text)![1]) * 1000})
  }
}

let doc: FakeDocument
let old: FakeStorage
beforeEach(() => {
  vi.useFakeTimers({now: 0})
  vi.stubGlobal('document', (doc = new FakeDocument()))
  vi.stubGlobal('localStorage', (old = new FakeStorage()))
  vi.stubGlobal('location', {protocol: 'https:'})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('存 7 天就過期，特殊字元能原樣讀回', () => {
  writeCookie('btw-name', '阿明; a=b %')
  expect(doc.writes[0]).toContain(`; Max-Age=604800; Path=${import.meta.env.BASE_URL}; SameSite=Lax; Secure`)
  vi.setSystemTime(7 * DAY - 1)
  expect(readCookie('btw-name')).toBe('阿明; a=b %')
  vi.setSystemTime(7 * DAY)
  expect(readCookie('btw-name')).toBeNull()
})

it('http 時不加 Secure', () => {
  vi.stubGlobal('location', {protocol: 'http:'})
  writeCookie('btw-muted', '1')
  expect(doc.writes[0]).not.toContain('Secure')
})

it('第 5 天續期後可用到第 12 天', () => {
  writeCookie('btw-name', '阿明')
  writeCookie('btw-spray', 'toggle')
  vi.setSystemTime(5 * DAY)
  renewCookies()
  vi.setSystemTime(12 * DAY - 1)
  expect(readCookie('btw-name')).toBe('阿明')
  expect(readCookie('btw-spray')).toBe('toggle')
  vi.setSystemTime(12 * DAY)
  expect(doc.cookie).toBe('')
})

it('續期不會產生原本沒有的 cookie', () => {
  renewCookies()
  expect(doc.writes).toEqual([])
  writeCookie('btw-muted', '0')
  renewCookies()
  expect([...doc.jar.keys()]).toEqual(['btw-muted'])
})

it('舊資料搬到 cookie 後清空，不動其他遊戲的資料', () => {
  old.setItem('btw-name', '阿明')
  old.setItem('btw-muted', '1')
  old.setItem('btw-spray', 'toggle')
  old.setItem('btw-turn', '{"url":"turn:a","credential":"secret"}')
  old.setItem('btw-save', 'BTW1.old')
  old.setItem('friendship-name', '小華')
  migrateOldStorage()
  expect(readCookie('btw-name')).toBe('阿明')
  expect(readCookie('btw-muted')).toBe('1')
  expect(readCookie('btw-spray')).toBe('toggle')
  expect(doc.jar.size).toBe(3)
  expect([...old.data]).toEqual([['friendship-name', '小華']])
})

it('cookie 已有值時不被舊資料蓋掉，也不續期', () => {
  writeCookie('btw-name', '新名字')
  old.setItem('btw-name', '舊名字')
  vi.setSystemTime(DAY)
  migrateOldStorage()
  expect(readCookie('btw-name')).toBe('新名字')
  expect(doc.writes).toHaveLength(1)
  expect(old.data.size).toBe(0)
})

it('內容損毀當作沒有資料，續期時略過', () => {
  doc.cookie = 'btw-name=%E9%9; Max-Age=100'
  expect(readCookie('btw-name')).toBeNull()
  renewCookies()
  expect(doc.writes).toHaveLength(1)
})

it('cookie 被停用時不出錯，舊資料先留著', () => {
  const use = (d: object) => {
    vi.stubGlobal('document', d)
    old.setItem('btw-name', '阿明')
    writeCookie('btw-name', '阿明')
    renewCookies()
    migrateOldStorage()
    expect(readCookie('btw-name')).toBeNull()
    expect(old.getItem('btw-name')).toBe('阿明')
  }
  // 寫了沒反應
  use(Object.defineProperty({}, 'cookie', {get: () => '', set: () => {}}))
  // 一碰就丟出錯誤
  const deny = () => {
    throw new Error('SecurityError')
  }
  use(Object.defineProperty({}, 'cookie', {get: deny, set: deny}))
})

it('localStorage 被停用時不出錯', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(migrateOldStorage).not.toThrow()
})

it('音效載入時就讀得到剛搬好的靜音設定', async () => {
  vi.stubGlobal('window', new EventTarget())
  old.setItem('btw-muted', '1')
  vi.resetModules()
  const {sound} = await import('../src/audio/sound')
  expect(sound.muted).toBe(true)
  expect(old.data.size).toBe(0)
})
