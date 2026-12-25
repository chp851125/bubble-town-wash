import {describe, expect, it} from 'vitest'
import {SprayControl} from '../src/core/spray'

describe('噴水方式', () => {
  it('按住模式只在按著時噴水', () => {
    const s = new SprayControl()
    s.click()
    expect(s.spraying(true)).toBe(true)
    expect(s.spraying(false)).toBe(false)
  })

  it('切換模式點一下開、再點一下關，不必按著', () => {
    const s = new SprayControl('toggle')
    s.click()
    expect(s.spraying(false)).toBe(true)
    s.click()
    expect(s.spraying(true)).toBe(false)
  })

  it('停水與換模式都會關掉', () => {
    const s = new SprayControl('toggle')
    s.click()
    s.stop()
    expect(s.spraying(false)).toBe(false)
    s.click()
    s.switchMode()
    s.switchMode()
    expect(s.spraying(false)).toBe(false)
  })
})
