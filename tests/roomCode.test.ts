import {expect, it} from 'vitest'
import {cleanRoomId, createRoomId, ROOM_LENGTH} from '../src/net/roomCode'

it('產生的房號是 6 碼且清理後不變', () => {
  const ids = Array.from({length: 200}, createRoomId)
  for (const id of ids) {
    expect(id).toHaveLength(ROOM_LENGTH)
    expect(cleanRoomId(id)).toBe(id)
  }
  expect(new Set(ids).size).toBe(200)
})

it('輸入的小寫與空白會被整理', () => {
  expect(cleanRoomId(' ab2 3-cd9 ')).toBe('AB23CD')
})
