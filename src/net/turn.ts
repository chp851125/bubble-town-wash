/**
 * 選填的 TURN 中繼設定，由玩家自己填、只存在這個分頁，關掉就要重填。
 * 不放 cookie：cookie 會隨每次請求送到網站伺服器，憑證不該送出去。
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
    const t = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as TurnSettings | null
    return t && /^turns?:/.test(t.url) ? t : null
  } catch {
    return null
  }
}

export function saveTurn(t: TurnSettings) {
  if (t.url) sessionStorage.setItem(KEY, JSON.stringify(t))
  else sessionStorage.removeItem(KEY)
}
