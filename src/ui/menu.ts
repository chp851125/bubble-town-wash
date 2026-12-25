import {APP_TITLE} from '../config/app'
import {sortedItems} from '../core/town'
import {paintTown} from '../render/chunkLayer'
import {drawHero, HEROES} from '../render/sprites'
import {TOWNS} from '../towns'
import type {RoomConfig} from '../net/transport'
import {loadTurn, saveTurn} from '../net/turn'
import {h} from './dom'

export interface MenuActions {
  onStart(isHost: boolean, config: RoomConfig): void
  onCancel(): void
}

const REMEMBER = 'btw-room'

/** 首頁：開房與加入。 */
export class Menu {
  readonly root: HTMLElement
  private status = h('p', {class: 'status', role: 'status'})
  private room = h('input', {id: 'room', maxlength: 20, autocomplete: 'off', placeholder: '例如 1234', required: true})
  private password = h('input', {id: 'password', type: 'password', maxlength: 40, autocomplete: 'off', placeholder: '和朋友約好的密碼', required: true})
  private hostBtn = h('button', {type: 'button', class: 'primary', onClick: () => this.submit(true)}, '開房')
  private joinBtn = h('button', {type: 'submit'}, '加入')
  private cancelBtn = h('button', {type: 'button', class: 'plain', hidden: true, onClick: () => this.actions.onCancel()}, '取消')
  private form: HTMLFormElement
  private scene = h('canvas', {width: 1600, height: 900, 'aria-hidden': 'true'})

  constructor(private actions: MenuActions) {
    this.form = h(
      'form',
      {
        onSubmit: e => {
          e.preventDefault()
          this.submit(false)
        }
      },
      h('label', {for: 'room'}, '房號'),
      this.room,
      h('label', {for: 'password'}, '密碼'),
      this.password,
      h('div', {class: 'buttons'}, this.hostBtn, this.joinBtn, this.cancelBtn)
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
        this.form,
        this.status,
        h('p', {class: 'hint'}, '一人選「開房」，其他人輸入同一組房號與密碼選「加入」。自己玩也請開房。'),
        this.turnSettings()
      )
    )
    requestAnimationFrame(() => this.paintScene())
    try {
      this.room.value = sessionStorage.getItem(REMEMBER) ?? ''
    } catch {
      /* 瀏覽器停用儲存時略過 */
    }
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
    for (const el of [this.room, this.password, this.hostBtn, this.joinBtn]) el.disabled = busy
    this.cancelBtn.hidden = !busy
    if (busy) this.setStatus(message, false)
  }

  private setStatus(message: string, isError: boolean) {
    this.status.textContent = message
    this.status.classList.toggle('error', isError && message !== '')
  }

  private submit(isHost: boolean) {
    const roomId = this.room.value.trim()
    const password = this.password.value
    if (!roomId || !password) return this.setStatus('請輸入房號與密碼', true)
    try {
      sessionStorage.setItem(REMEMBER, roomId)
    } catch {
      /* 略過 */
    }
    this.actions.onStart(isHost, {roomId, password})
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
      h('p', {class: 'hint'}, '沒填就直接連線，大多數網路不需要。內容只存在這台電腦的瀏覽器。'),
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
              const value = url.value.trim()
              if (value && !/^turns?:/.test(value)) {
                note.textContent = '網址要以 turn: 或 turns: 開頭'
                return
              }
              saveTurn({url: value, username: user.value.trim(), credential: cred.value})
              note.textContent = value ? '已儲存，下次連線生效' : '已清除，改回直接連線'
            }
          },
          '儲存設定'
        ),
        note
      )
    )
  }
}
