import type {UpgradeKind} from '../core/progress'
import type {World} from '../core/world'
import type {RosterEntry} from '../net/protocol'
import {HEROES} from '../render/sprites'
import {h} from './dom'
import {TownPanel, type TravelHandler} from './townPanel'
import type {Coop} from '../game/coop'
import {SavePanel, type SaveActions} from './savePanel'
import {ShopPanel} from './shopPanel'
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
  readonly shop: ShopPanel
  readonly save: SavePanel
  private coins = h('b')

  constructor(actions: {onLeave: () => void; onTravel: TravelHandler; onBuy: (k: UpgradeKind) => void; save: SaveActions}) {
    this.towns = new TownPanel(actions.onTravel)
    this.shop = new ShopPanel(actions.onBuy)
    this.save = new SavePanel(actions.save)
    this.root = h(
      'div',
      {id: 'hud', hidden: true},
      h('div', {id: 'progress', class: 'sticker'}, h('div', {class: 'row', id: 'coins'}, h('span', {}, '金幣'), this.coins), this.town.root, this.zone.root),
      h('div', {id: 'room-info', class: 'sticker'}, h('div', {class: 'row'}, this.roomTag, h('button', {type: 'button', class: 'plain small', onClick: actions.onLeave}, '離開')), this.players),
      h('div', {id: 'actions'}, this.shop.button, this.towns.button, this.save.button),
      this.minimap.root,
      this.toasts,
      this.banner,
      this.towns.root,
      this.shop.root,
      this.save.root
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

  /** 共用進度或所在城鎮改變時更新所有面板。 */
  refresh(coop: Coop, isHost: boolean) {
    const text = String(coop.shared.coins)
    if (this.coins.textContent !== text) this.coins.textContent = text
    this.towns.update(coop, isHost)
    this.shop.update(coop.shared)
    this.save.update(isHost)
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
