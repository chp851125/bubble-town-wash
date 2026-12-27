import {decodeSave, encodeSaveNow, type GameSave} from '../core/save'
import type {TownDef} from '../core/town'
import type {RoomConfig} from '../net/transport'
import type {Coop} from './coop'

const SAVE = 'btw-save'
const ROOM = 'btw-host'

/** 房主正在開的房間，重新整理後用同一個身分接回去。 */
export interface HostRoom {
  config: RoomConfig
  name: string
  /** 房主識別碼，每個房間都不同 */
  cid: string
  /** 房間建立時間 */
  since: number
}

// 房間與進度只跟著這個分頁：重新整理還在，關掉分頁就消失

export function saveHostRoom(room: HostRoom) {
  try {
    sessionStorage.setItem(ROOM, JSON.stringify(room))
  } catch {
    /* 瀏覽器停用儲存時，重新整理就無法回到原房間 */
  }
}

export function loadHostRoom(): HostRoom | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(ROOM) ?? 'null') as HostRoom | null
    return r?.config?.roomId && r.config.password && r.cid && Number.isFinite(r.since) ? r : null
  } catch {
    return null
  }
}

/** 離開房間或建立新房間時，刪掉上一房的進度與房間資料。 */
export function clearHostData() {
  try {
    sessionStorage.removeItem(SAVE)
    sessionStorage.removeItem(ROOM)
  } catch {
    /* 瀏覽器停用儲存時本來就沒有資料 */
  }
}

/** 舊版把進度長期留在 localStorage，現在不保留，順手清掉。 */
export function removeOldSave() {
  try {
    localStorage.removeItem(SAVE)
  } catch {
    /* 略過 */
  }
}

/** 讀回這個分頁的進度；還沒存過是 null，資料損毀時丟出錯誤。 */
export async function loadSave(towns: readonly TownDef[]): Promise<GameSave | null> {
  let code: string | null = null
  try {
    code = sessionStorage.getItem(SAVE)
  } catch {
    /* 瀏覽器停用儲存 */
  }
  return code === null ? null : decodeSave(code, towns)
}

/** 房主自動存檔：有變動才寫入。同步寫入，重新整理的當下也來得及。 */
export class AutoSave {
  private saved = -1
  private timer = setInterval(() => this.save(), 5000)
  private onHide = () => this.save()

  constructor(
    private coop: Coop,
    private onError: () => void
  ) {
    window.addEventListener('pagehide', this.onHide)
    document.addEventListener('visibilitychange', this.onHide)
  }

  save() {
    const {revision} = this.coop
    if (revision === this.saved) return
    try {
      sessionStorage.setItem(SAVE, encodeSaveNow(this.coop.toSave()))
      this.saved = revision
    } catch (e) {
      console.error('自動存檔失敗', e)
      this.onError()
    }
  }

  stop() {
    clearInterval(this.timer)
    window.removeEventListener('pagehide', this.onHide)
    document.removeEventListener('visibilitychange', this.onHide)
  }
}
