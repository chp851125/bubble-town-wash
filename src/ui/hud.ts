import type {World} from '../core/world'
import type {RosterEntry} from '../net/protocol'
import {HEROES} from '../render/sprites'
import {h} from './dom'
import {TownPanel, type TravelHandler} from './townPanel'
import {Minimap} from './minimap'

const percent = (v: number) => Math.min(v < 1 ? 99 : 100, Math.floor(v * 100))

class Meter {
  private label = h('span')
  private value = h('b')
  private bar = h('i')
  readonly root = h('div', {class: 'meter'}, h('div', {class: 'row'}, this.label, this.value), h('div', {class: 'track'}, this.bar))

  set(label: string, progress: number) {
    const p = `${percent(progress)}%`
    if (this.label.textContent !== label) this.label.textContent = label
    if (this.value.textContent === p) return
    this.value.textContent = p
    this.bar.style.width = p
  }
}

/** 遊戲中的介面。 */
export class Hud {
  readonly root: HTMLElement
  readonly minimap = new Minimap()
  private town = new Meter()
  private zone = new Meter()
  private players = h('ul', {id: 'players'})
  private roomTag = h('span')
  private banner = h('div', {id: 'banner', class: 'sticker', role: 'status', hidden: true})
  private toasts = h('div', {id: 'toasts', role: 'status'})

  readonly towns: TownPanel

  constructor(onLeave: () => void, onTravel: TravelHandler) {
    this.towns = new TownPanel(onTravel)
    this.root = h(
      'div',
      {id: 'hud', hidden: true},
      h('div', {id: 'progress', class: 'sticker'}, this.town.root, this.zone.root),
      h('div', {id: 'room-info', class: 'sticker'}, h('div', {class: 'row'}, this.roomTag, h('button', {type: 'button', class: 'plain small', onClick: onLeave}, '離開')), this.players),
      h('div', {id: 'actions'}, this.towns.button),
      this.minimap.root,
      this.toasts,
      this.banner,
      this.towns.root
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

  setProgress(world: World, zone: number) {
    this.town.set(world.town.name, world.townProgress())
    this.zone.set(world.town.zoneNames[zone], world.zoneProgress(zone))
  }

  setBanner(text: string) {
    this.banner.textContent = text
    this.banner.hidden = text === ''
  }

  toast(text: string) {
    const el = h('div', {class: 'toast sticker'}, text)
    this.toasts.append(el)
    setTimeout(() => el.remove(), 4000)
  }
}
