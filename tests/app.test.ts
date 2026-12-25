import {expect, it} from 'vitest'
import {APP_ID, MAX_PLAYERS} from '../src/config/app'

it('連線識別與人數上限符合規格', () => {
  expect(APP_ID).toBe('bubble-town-wash')
  expect(MAX_PLAYERS).toBe(4)
})
