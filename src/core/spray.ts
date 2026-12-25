/** 噴水方式：按住左鍵才噴，或點一下開始、再點一下停。 */
export type SprayMode = 'hold' | 'toggle'

export class SprayControl {
  /** 切換模式下目前是否開著 */
  private on = false

  constructor(public mode: SprayMode = 'hold') {}

  /** 在遊戲畫面上按下左鍵 */
  click() {
    if (this.mode === 'toggle') this.on = !this.on
  }

  /** 開選單、切到別的視窗、換城鎮時停水，避免沒人操作還一直噴 */
  stop() {
    this.on = false
  }

  switchMode() {
    this.mode = this.mode === 'hold' ? 'toggle' : 'hold'
    this.on = false
  }

  spraying(pointerDown: boolean): boolean {
    return this.mode === 'toggle' ? this.on : pointerDown
  }
}
