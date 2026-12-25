import {encodeSave} from '../core/save'
import type {Coop} from './coop'

const KEY = 'btw-save'

/** 建立新房間時丟掉上一房的自動存檔。 */
export function clearSave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 瀏覽器停用儲存時本來就沒有存檔 */
  }
}

/** 房主自動存檔：有變動才寫入，同時間只跑一次。 */
export class AutoSave {
  private busy = false
  private saved = -1
  private timer = setInterval(() => void this.save(), 5000)
  private onHide = () => document.visibilityState === 'hidden' && void this.save()

  constructor(
    private coop: Coop,
    private onError: () => void
  ) {
    document.addEventListener('visibilitychange', this.onHide)
  }

  async save() {
    const {revision} = this.coop
    if (this.busy || revision === this.saved) return
    this.busy = true
    try {
      localStorage.setItem(KEY, await encodeSave(this.coop.toSave()))
      this.saved = revision
    } catch (e) {
      console.error('自動存檔失敗', e)
      this.onError()
    } finally {
      this.busy = false
    }
  }

  stop() {
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.onHide)
    void this.save()
  }
}
