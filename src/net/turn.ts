/**
 * 選填的 TURN 中繼設定，由玩家自己填、只存在自己的瀏覽器。
 * 沒填就維持直接連線。金鑰不會進 repo，也不會打包進網站。
 */
export interface TurnSettings {
  url: string
  username: string
  credential: string
}

const KEY = 'btw-turn'

export function loadTurn(): TurnSettings | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? 'null') as TurnSettings | null
    return t && /^turns?:/.test(t.url) ? t : null
  } catch {
    return null
  }
}

export function saveTurn(t: TurnSettings) {
  if (t.url) localStorage.setItem(KEY, JSON.stringify(t))
  else localStorage.removeItem(KEY)
}
