/** 房號由遊戲產生；去掉容易看錯的 I、L、O、0、1。 */
export const ROOM_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const ROOM_LENGTH = 6
export const PASSWORD_MIN = 4
export const PASSWORD_MAX = 16

export function createRoomId(): string {
  // 超出整數倍的位元組丟掉，每個字出現的機率才相同
  const limit = 256 - (256 % ROOM_CHARS.length)
  let id = ''
  while (id.length < ROOM_LENGTH) {
    const [n] = crypto.getRandomValues(new Uint8Array(1))
    if (n < limit) id += ROOM_CHARS[n % ROOM_CHARS.length]
  }
  return id
}

/** 使用者輸入的房號：轉大寫並去掉空白等雜字。 */
export const cleanRoomId = (s: string) =>
  [...s.toUpperCase()].filter(c => ROOM_CHARS.includes(c)).join('').slice(0, ROOM_LENGTH)
