/**
 * 長期設定（暱稱、靜音、噴水方式）存在 cookie，7 天沒玩就過期。
 * 只有這個檔案直接碰 document.cookie；房間、進度與 TURN 設定都不放這裡。
 */
const KEYS = ['btw-name', 'btw-muted', 'btw-spray'] as const
export type CookieKey = (typeof KEYS)[number]

const MAX_AGE = 7 * 24 * 60 * 60

/** 沒有資料、內容損毀或 cookie 被停用時都是 null。 */
export function readCookie(key: CookieKey): string | null {
  try {
    const found = document.cookie.split('; ').find(c => c.startsWith(`${key}=`))
    return found === undefined ? null : decodeURIComponent(found.slice(key.length + 1))
  } catch {
    return null
  }
}

/** 寫入並從現在起算 7 天。cookie 被停用時，設定只在這次有效。 */
export function writeCookie(key: CookieKey, value: string) {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    // 同網域還有其他遊戲，用 Path 隔開
    document.cookie = `${key}=${encodeURIComponent(value)}; Max-Age=${MAX_AGE}; Path=${import.meta.env.BASE_URL}; SameSite=Lax${secure}`
  } catch {
    /* 略過 */
  }
}

/** 進入城鎮遊玩時呼叫：已存在的設定重新起算 7 天，沒有的不會新增。 */
export function renewCookies() {
  for (const key of KEYS) {
    const value = readCookie(key)
    if (value !== null) writeCookie(key, value)
  }
}

/** 把舊版留在 localStorage 的設定搬到 cookie，並清掉不再使用的資料。只動這個遊戲自己的 key。 */
export function migrateOldStorage() {
  try {
    // TURN 憑證與舊版進度不再長期保留
    localStorage.removeItem('btw-turn')
    localStorage.removeItem('btw-save')
    for (const key of KEYS) {
      const old = localStorage.getItem(key)
      if (old === null) continue
      if (readCookie(key) === null) writeCookie(key, old)
      // 確定 cookie 寫得進去才刪除，被停用時先留著
      if (readCookie(key) !== null) localStorage.removeItem(key)
    }
  } catch {
    /* 瀏覽器停用儲存時沒有東西可搬 */
  }
}

// 載入時就搬：會讀設定的模組都要先 import 這個檔案，因此一定讀得到搬好的值
migrateOldStorage()
