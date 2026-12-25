import type {RosterEntry} from '../net/protocol'
import {HEROES} from '../render/sprites'
import {h} from './dom'

/** 遊戲中的介面。 */
export class Hud {
  readonly root: HTMLElement
  private progress = h('div', {id: 'progress', class: 'sticker'})
  private players = h('ul', {id: 'players'})
  private roomTag = h('span')
  private banner = h('div', {id: 'banner', class: 'sticker', role: 'status', hidden: true})

  constructor(onLeave: () => void) {
    this.root = h(
      'div',
      {id: 'hud', hidden: true},
      this.progress,
      h('div', {id: 'room-info', class: 'sticker'}, h('div', {class: 'row'}, this.roomTag, h('button', {type: 'button', class: 'plain small', onClick: onLeave}, '離開')), this.players),
      this.banner
    )
  }

  setRoom(roomId: string) {
    this.roomTag.textContent = `房號 ${roomId}`
  }

  setRoster(players: RosterEntry[], mySlot: number) {
    this.players.replaceChildren(
      ...players.map(p => {
        const dot = h('i', {class: 'dot'})
        dot.style.background = HEROES[p.slot].css
        return h('li', {}, dot, `${HEROES[p.slot].name}${p.slot === 0 ? '（房主）' : ''}${p.slot === mySlot ? '・你' : ''}`)
      })
    )
  }

  setProgress(text: string) {
    if (this.progress.textContent !== text) this.progress.textContent = text
  }

  setBanner(text: string) {
    this.banner.textContent = text
    this.banner.hidden = text === ''
  }
}
