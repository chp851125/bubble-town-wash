import type {Coop} from '../game/coop'
import {TOWNS} from '../towns'
import {h} from './dom'

export type TravelHandler = (town: string, restart: boolean) => void

/** 城鎮選單：顯示解鎖狀態，由房主帶隊前往。 */
export class TownPanel {
  readonly button = h('button', {type: 'button', onClick: () => this.open()}, '城鎮')
  private list = h('ul', {class: 'towns'})
  private note = h('p', {class: 'hint'})
  readonly root = h(
    'dialog',
    {class: 'panel'},
    h('div', {class: 'row'}, h('h2', {}, '城鎮'), h('button', {type: 'button', class: 'plain small', onClick: () => this.root.close()}, '關閉')),
    this.list,
    this.note
  )
  /** 正在等待第二次點擊確認重洗的城鎮 */
  private confirming = ''

  constructor(private onTravel: TravelHandler) {}

  open() {
    this.confirming = ''
    if (!this.root.open) this.root.showModal()
  }

  update(coop: Coop, isHost: boolean) {
    this.note.textContent = isHost ? '換城鎮時全隊會一起移動，每座城鎮的進度都會保留。' : '由房主決定要去哪座城鎮。'
    this.list.replaceChildren(
      ...TOWNS.map((town, i) => {
        const here = coop.world.town.id === town.id
        const open = coop.isUnlocked(town.id)
        const cleared = coop.shared.cleared.includes(town.id)
        const status = !open ? `洗完${TOWNS[i - 1].name}後解鎖` : here ? '目前所在' : cleared ? '已洗乾淨' : '已解鎖'
        const go = (label: string, restart: boolean) =>
          h(
            'button',
            {
              type: 'button',
              class: restart ? 'plain small' : 'primary small',
              onClick: () => {
                if (restart && this.confirming !== town.id) {
                  this.confirming = town.id
                  this.update(coop, isHost)
                  return
                }
                this.root.close()
                this.onTravel(town.id, restart)
              }
            },
            label
          )
        return h(
          'li',
          {class: open ? '' : 'locked'},
          h('div', {}, h('b', {}, town.name), h('span', {class: 'hint'}, status)),
          h(
            'div',
            {class: 'row'},
            isHost && cleared ? go(this.confirming === town.id ? '確定重洗？' : '再洗一次', true) : null,
            isHost && open && !here ? go('前往', false) : null
          )
        )
      })
    )
  }
}
