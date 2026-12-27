import {APP_TITLE, MAX_PLAYERS} from '../config/app'
import {sortedItems} from '../core/town'
import {paintTown} from '../render/chunkLayer'
import {drawHero, HEROES} from '../render/sprites'
import {TOWNS} from '../towns'
import type {RoomConfig} from '../net/transport'
import {cleanRoomId, createRoomId, PASSWORD_MAX, PASSWORD_MIN, ROOM_LENGTH} from '../net/roomCode'
import {loadTurn, saveTurn, turnError} from '../net/turn'
import {cleanName, NAME_MAX} from '../net/nickname'
import {readCookie, writeCookie} from './cookie'
import {h} from './dom'

export interface MenuActions {
  onStart(isHost: boolean, config: RoomConfig, name: string): void
  onCancel(): void
}

const REMEMBER = 'btw-room'

/** 首頁：開房與加入。 */
export class Menu {
  readonly root: HTMLElement
  private status = h('p', {class: 'status', role: 'status'})
  private room = h('input', {id: 'room', class: 'code', maxlength: 12, autocomplete: 'off', autocapitalize: 'characters', placeholder: '房主給你的 6 碼'})
  private password = h('input', {id: 'password', maxlength: PASSWORD_MAX, autocomplete: 'off', autocapitalize: 'none'})
  private name = h('input', {id: 'name', maxlength: NAME_MAX * 2, autocomplete: 'off', placeholder: `選填，最多 ${NAME_MAX} 個字`})
  private roomField = h('div', {}, h('label', {for: 'room'}, '房號'), this.room)
  private title = h('h2')
  private tip = h('p', {class: 'hint'})
  private createBtn = h('button', {type: 'button', class: 'primary big', onClick: () => this.choose('create')}, '建立房間')
  private enterBtn = h('button', {type: 'button', class: 'big', onClick: () => this.choose('join')}, '加入房間')
  private choice = h('div', {class: 'buttons stack'}, this.createBtn, this.enterBtn, h('p', {class: 'hint'}, `最多 ${MAX_PLAYERS} 人。自己玩也請建立房間。`))
  private okBtn = h('button', {type: 'submit', class: 'primary'})
  private backBtn = h('button', {type: 'button', class: 'plain', onClick: () => this.choose(null)}, '返回')
  private cancelBtn = h('button', {type: 'button', class: 'plain', hidden: true, onClick: () => this.actions.onCancel()}, '取消')
  private mode: 'create' | 'join' | null = null
  private form: HTMLFormElement
  private scene = h('canvas', {width: 1600, height: 900, 'aria-hidden': 'true'})

  constructor(private actions: MenuActions) {
    this.form = h(
      'form',
      {
        novalidate: true,
        onSubmit: e => {
          e.preventDefault()
          this.submit()
        }
      },
      this.title,
      h('label', {for: 'name'}, '暱稱'),
      this.name,
      this.roomField,
      h('label', {for: 'password'}, '密碼'),
      this.password,
      this.tip,
      h('div', {class: 'buttons'}, this.okBtn, this.backBtn, this.cancelBtn)
    )
    this.root = h(
      'div',
      {id: 'menu'},
      this.scene,
      h(
        'main',
        {class: 'panel'},
        h('h1', {}, APP_TITLE),
        h('p', {class: 'lead'}, '拿起高壓水槍，和朋友把整座城鎮洗得亮晶晶'),
        this.choice,
        this.form,
        this.status,
        this.turnSettings()
      )
    )
    requestAnimationFrame(() => this.paintScene())
    // 網址帶 #房號 時直接進到加入畫面
    const fromLink = cleanRoomId(location.hash.slice(1))
    let remembered = ''
    try {
      remembered = sessionStorage.getItem(REMEMBER) ?? ''
    } catch {
      /* 瀏覽器停用儲存時略過 */
    }
    this.room.value = fromLink || cleanRoomId(remembered)
    this.name.value = cleanName(readCookie('btw-name'))
    this.choose(fromLink ? 'join' : null)
  }

  private choose(mode: 'create' | 'join' | null) {
    this.mode = mode
    const create = mode === 'create'
    this.choice.hidden = mode !== null
    this.form.hidden = mode === null
    this.roomField.hidden = create
    this.title.textContent = this.okBtn.textContent = create ? '建立房間' : '加入房間'
    this.tip.textContent = create ? `密碼自己訂（${PASSWORD_MIN}～${PASSWORD_MAX} 個字元）；房號會自動產生，進場後可以複製給朋友。新房間是全新的一局，上一房的進度會刪除。` : '房號和密碼請向房主詢問。'
    this.setStatus('', false)
  }

  /** 首頁背景直接畫出洗乾淨的花花住宅區與四位玩家。 */
  private paintScene() {
    const c = this.scene.getContext('2d')!
    const town = TOWNS[0]
    const area = {x: 0, y: 0, w: 1600, h: 900}
    for (const _ of paintTown(c, town, sortedItems(town), area));
    HEROES.forEach((_, i) => {
      c.save()
      c.translate([285, 60, 1190, 1290][i], [405, 440, 400, 440][i])
      c.scale(0.8, 0.8)
      drawHero(c, i, i % 3)
      c.restore()
    })
  }

  show(message = '', isError = true) {
    this.root.hidden = false
    this.setBusy(false)
    this.setStatus(message, isError)
  }

  hide() {
    this.root.hidden = true
  }

  setBusy(busy: boolean, message = '') {
    for (const el of [this.name, this.room, this.password, this.okBtn]) el.disabled = busy
    this.backBtn.hidden = busy
    this.cancelBtn.hidden = !busy
    if (busy) this.setStatus(message, false)
  }

  private setStatus(message: string, isError: boolean) {
    this.status.textContent = message
    this.status.classList.toggle('error', isError && message !== '')
  }

  private submit() {
    const isHost = this.mode === 'create'
    const roomId = isHost ? createRoomId() : cleanRoomId(this.room.value)
    const password = this.password.value.trim()
    if (roomId.length !== ROOM_LENGTH) return this.setStatus(`房號是 ${ROOM_LENGTH} 碼英文與數字，請再確認一次`, true)
    if (password.length < PASSWORD_MIN) return this.setStatus(`密碼需要 ${PASSWORD_MIN}～${PASSWORD_MAX} 個字元`, true)
    if (!isHost) {
      this.room.value = roomId
      try {
        sessionStorage.setItem(REMEMBER, roomId)
      } catch {
        /* 略過 */
      }
    }
    const name = cleanName(this.name.value)
    this.name.value = name
    // 沒改就不重寫：要真正進入城鎮才續期
    if (name !== (readCookie('btw-name') ?? '')) writeCookie('btw-name', name)
    this.actions.onStart(isHost, {roomId, password}, name)
  }

  private turnSettings() {
    const t = loadTurn()
    const url = h('input', {id: 'turn-url', placeholder: 'turn:主機:3478', value: t?.url ?? '', autocomplete: 'off'})
    const user = h('input', {id: 'turn-user', value: t?.username ?? '', autocomplete: 'off'})
    const cred = h('input', {id: 'turn-cred', type: 'password', value: t?.credential ?? '', autocomplete: 'off'})
    const note = h('span', {class: 'hint', role: 'status'})
    return h(
      'details',
      {},
      h('summary', {}, '進階：連不上時的 TURN 設定（選填）'),
      h('p', {class: 'hint'}, '沒填就直接連線，大多數網路不需要。內容只存在這個分頁，關掉就要重填。'),
      h('label', {for: 'turn-url'}, 'TURN 網址'),
      url,
      h('label', {for: 'turn-user'}, '使用者名稱'),
      user,
      h('label', {for: 'turn-cred'}, '憑證'),
      cred,
      h(
        'div',
        {class: 'buttons'},
        h(
          'button',
          {
            type: 'button',
            class: 'plain',
            onClick: () => {
              const settings = {url: url.value.trim(), username: user.value.trim(), credential: cred.value}
              const error = turnError(settings)
              if (error) {
                note.textContent = error
                return
              }
              saveTurn(settings)
              note.textContent = settings.url ? '已儲存，下次連線生效' : '已清除，改回直接連線'
            }
          },
          '儲存設定'
        ),
        note
      )
    )
  }
}
