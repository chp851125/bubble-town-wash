import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {loadTurn, saveTurn, turnError} from '../src/net/turn'
import {FakeStorage} from './fakeStorage'

const full = {url: 'turn:a.test:3478', username: 'u', credential: 'c'}

beforeEach(() => vi.stubGlobal('sessionStorage', new FakeStorage()))
afterEach(() => vi.unstubAllGlobals())

it('三欄填齊才能用，網址留空代表不使用', () => {
  expect(turnError(full)).toBe('')
  expect(turnError({url: '', username: '', credential: ''})).toBe('')
  expect(turnError({...full, url: 'http://a.test'})).toContain('turn:')
  expect(turnError({...full, username: ''})).toContain('都要填')
  expect(turnError({...full, credential: ''})).toContain('都要填')
})

it('存好能讀回，清空就刪除', () => {
  saveTurn(full)
  expect(loadTurn()).toEqual(full)
  saveTurn({...full, url: ''})
  expect(loadTurn()).toBeNull()
})

it('已存的不完整設定當作沒填，改回直接連線', () => {
  saveTurn({...full, credential: ''})
  expect(loadTurn()).toBeNull()
  sessionStorage.setItem('btw-turn', '{"username":"u","credential":"c"}')
  expect(loadTurn()).toBeNull()
})
