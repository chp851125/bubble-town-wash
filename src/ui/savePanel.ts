import {h} from './dom'

export interface SaveActions {
  exportCode(): Promise<string>
  importCode(code: string): Promise<void>
  reset(): void
}

/** 存檔碼匯出、匯入與重新開始，僅限房主。 */
export class SavePanel {
  readonly button = h('button', {type: 'button', onClick: () => this.open()}, '存檔')
  private code = h('textarea', {id: 'save-code', rows: 5, spellcheck: 'false', 'aria-label': '存檔碼'})
  private note = h('p', {class: 'hint', role: 'status'})
  private resetBtn = h('button', {type: 'button', class: 'plain small', onClick: () => this.reset()}, '全部重新開始')
  private hostOnly = h(
    'div',
    {},
    h('p', {class: 'hint'}, '進度會自動存在這台電腦的瀏覽器，但建立新房間就會刪掉、從頭開始。想保留請先匯出存檔碼。'),
    this.code,
    h(
      'div',
      {class: 'buttons'},
      h('button', {type: 'button', class: 'primary small', onClick: () => void this.export()}, '匯出並複製'),
      h('button', {type: 'button', class: 'small', onClick: () => void this.import()}, '匯入並取代目前進度'),
      this.resetBtn
    )
  )
  private guestNote = h('p', {}, '進度存在房主的瀏覽器，由房主匯出或匯入。')
  readonly root = h(
    'dialog',
    {class: 'panel'},
    h('div', {class: 'row'}, h('h2', {}, '存檔'), h('button', {type: 'button', class: 'plain small', onClick: () => this.root.close()}, '關閉')),
    this.hostOnly,
    this.guestNote,
    this.note
  )
  private confirming = false

  constructor(private actions: SaveActions) {}

  update(isHost: boolean) {
    this.hostOnly.hidden = !isHost
    this.guestNote.hidden = isHost
  }

  private open() {
    this.code.value = ''
    this.note.textContent = ''
    this.setConfirm(false)
    this.root.showModal()
  }

  private async export() {
    this.code.value = await this.actions.exportCode()
    this.code.select()
    try {
      await navigator.clipboard.writeText(this.code.value)
      this.note.textContent = '已複製存檔碼，請貼到安全的地方保存。'
    } catch {
      this.note.textContent = '瀏覽器不允許自動複製，請自行複製上面的文字。'
    }
  }

  private async import() {
    if (!this.code.value.trim()) {
      this.note.textContent = '請先把存檔碼貼到上面。'
      return
    }
    try {
      await this.actions.importCode(this.code.value)
      this.root.close()
    } catch (e) {
      console.warn(e)
      this.note.textContent = '存檔碼不完整或格式不對，目前進度沒有變動。請重新複製整段再試。'
    }
  }

  private reset() {
    if (!this.confirming) return this.setConfirm(true)
    this.actions.reset()
    this.root.close()
  }

  private setConfirm(on: boolean) {
    this.confirming = on
    this.resetBtn.textContent = on ? '確定清除所有進度？' : '全部重新開始'
  }
}
