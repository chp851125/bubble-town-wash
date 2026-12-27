import {sound} from '../audio/sound'
import {SprayControl} from '../core/spray'
import type {UpgradeKind} from '../core/progress'
import type {Point} from '../core/geometry'
import type {World} from '../core/world'
import type {RosterEntry} from '../net/protocol'
import {drawEmote, EMOTES, EMOTE_SIZE} from '../render/emotes'
import {HEROES} from '../render/sprites'
import {h} from './dom'
import {TownPanel, type TravelHandler} from './townPanel'
import type {Coop} from '../game/coop'
import {SavePanel, type SaveActions} from './savePanel'
import {HelpPanel} from './helpPanel'
import {ShopPanel} from './shopPanel'
import {Minimap} from './minimap'

const SPRAY_KEY = 'btw-spray'
const SPRAY_TEXT = {hold: '噴水：按住', toggle: '噴水：點一下'}

function savedSpray(): SprayControl {
  try {
    return new SprayControl(localStorage.getItem(SPRAY_KEY) === 'toggle' ? 'toggle' : 'hold')
  } catch {
    return new SprayControl()
  }
}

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
  private roomId = ''
  private copy = h('button', {type: 'button', class: 'plain small', onClick: () => void this.copyRoom()}, '複製房號')
  private banner = h('div', {id: 'banner', class: 'sticker', role: 'status', hidden: true})
  private toasts = h('div', {id: 'toasts', role: 'status'})

  readonly towns: TownPanel
  readonly shop: ShopPanel
  readonly save: SavePanel
  readonly help = new HelpPanel()
  private coins = h('b')
  /** 是否標出剩下的髒污 */
  hint = false
  private hintBtn = h('button', {type: 'button', title: '標出剩下的髒污（F）', 'aria-pressed': 'false', onClick: () => this.toggleHint()}, '找髒污')
  readonly spray = savedSpray()
  private sprayBtn = h('button', {type: 'button', title: '切換噴水方式（Q）', onClick: () => this.switchSpray()}, SPRAY_TEXT[this.spray.mode])
  private mute = h('button', {type: 'button', onClick: () => sound.toggle()})

  constructor(actions: {onLeave: () => void; onTravel: TravelHandler; onBuy: (k: UpgradeKind) => void; onEmote: (i: number) => void; save: SaveActions}) {
    this.towns = new TownPanel(actions.onTravel)
    this.shop = new ShopPanel(actions.onBuy)
    this.save = new SavePanel(actions.save)
    const showMute = (muted: boolean) => (this.mute.textContent = muted ? '開啟聲音' : '靜音')
    showMute(sound.muted)
    sound.onChange = showMute
    const emotes = EMOTES.map((name, i) => {
      const art = h('canvas', {width: EMOTE_SIZE, height: EMOTE_SIZE})
      drawEmote(art.getContext('2d')!, i)
      return h('button', {type: 'button', title: `${name}（${i + 1}）`, 'aria-label': name, onClick: () => actions.onEmote(i)}, art, h('small', {}, String(i + 1)))
    })
    this.root = h(
      'div',
      {id: 'hud', hidden: true},
      h('div', {id: 'progress', class: 'sticker'}, h('div', {class: 'row', id: 'coins'}, h('span', {}, '金幣'), this.coins), this.town.root, this.zone.root),
      h('div', {id: 'room-info', class: 'sticker'}, h('div', {class: 'row'}, this.roomTag, this.copy, h('button', {type: 'button', class: 'plain small', onClick: actions.onLeave}, '離開')), this.players),
      h('div', {id: 'emotes'}, ...emotes),
      h('div', {id: 'actions'}, this.shop.button, this.towns.button, this.save.button, this.help.button, this.sprayBtn, this.hintBtn, this.mute),
      this.minimap.root,
      this.toasts,
      this.banner,
      this.towns.root,
      this.shop.root,
      this.save.root,
      this.help.root
    )
  }

  /**
   * 角色或瞄準點跑到面板底下時讓面板變淡，才看得到後面的髒污。
   * 座標為畫面像素；有按鈕的面板只在噴水時理會瞄準點，避免要按時變淡。
   */
  seeThrough(player: Point, pointer: Point, spraying: boolean) {
    for (const el of this.root.querySelectorAll<HTMLElement>('#progress, #room-info, #minimap, #emotes, #actions')) {
      const r = el.getBoundingClientRect()
      const under = (p: Point) => p.x > r.left - 40 && p.x < r.right + 40 && p.y > r.top - 40 && p.y < r.bottom + 60
      const aims = spraying || el.id === 'progress' || el.id === 'minimap'
      el.classList.toggle('faded', under(player) || (aims && under(pointer)))
    }
  }

  toggleHint() {
    this.hint = !this.hint
    this.hintBtn.setAttribute('aria-pressed', String(this.hint))
  }

  switchSpray() {
    this.spray.switchMode()
    const {mode} = this.spray
    this.sprayBtn.textContent = SPRAY_TEXT[mode]
    this.toast(mode === 'toggle' ? '點一下左鍵開始噴水，再點一下停' : '按住左鍵噴水')
    try {
      localStorage.setItem(SPRAY_KEY, mode)
    } catch {
      /* 瀏覽器停用儲存時只在這次有效 */
    }
  }

  setRoom(roomId: string) {
    this.roomId = roomId
    this.roomTag.textContent = `房號 ${roomId}`
  }

  private async copyRoom() {
    try {
      await navigator.clipboard.writeText(this.roomId)
      this.toast('已複製房號')
    } catch {
      this.toast('無法自動複製，請直接把房號唸給朋友')
    }
  }

  setRoster(players: RosterEntry[], mySlot: number) {
    this.players.replaceChildren(
      ...players.map(p => {
        const dot = h('i', {class: 'dot'})
        dot.style.background = HEROES[p.slot].css
        return h('li', {}, dot, `${p.name || HEROES[p.slot].name}${p.slot === 0 ? '（房主）' : ''}${p.slot === mySlot ? '・你' : ''}`)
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

  toast(text: string, ms = 4000) {
    const el = h('div', {class: 'toast sticker'}, text)
    this.toasts.append(el)
    setTimeout(() => el.remove(), ms)
  }
}
