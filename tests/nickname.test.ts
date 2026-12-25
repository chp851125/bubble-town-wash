import {describe, expect, it} from 'vitest'
import {cleanName, NAME_MAX} from '../src/net/nickname'

describe('暱稱', () => {
  it('去掉頭尾空白、換行與控制字元', () => {
    expect(cleanName('  小\n泡\u0000泡 ')).toBe('小 泡泡')
    expect(cleanName('\u202e阿明')).toBe('阿明')
  })

  it('依字數截斷，不會切壞表情符號', () => {
    expect([...cleanName('🫧'.repeat(30))]).toHaveLength(NAME_MAX)
  })

  it('不是字串就當成沒填', () => {
    expect(cleanName(undefined)).toBe('')
    expect(cleanName(42)).toBe('')
  })
})
