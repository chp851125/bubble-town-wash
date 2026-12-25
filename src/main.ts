import Phaser from 'phaser'
import {CLOSE_TEXT, Session} from './net/session'
import type {RoomConfig} from './net/transport'
import {connectTrystero} from './net/trysteroTransport'
import {WorldScene} from './render/worldScene'
import {Hud} from './ui/hud'
import {Menu} from './ui/menu'
import './ui/style.css'

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#8fbb60',
  scale: {mode: Phaser.Scale.RESIZE, width: '100%', height: '100%'},
  disableContextMenu: true
})
game.scene.add('world', WorldScene)

/** 分頁識別碼：重新整理後仍是同一人，可拿回原座位。 */
function clientId(): string {
  const make = () => crypto.randomUUID()
  try {
    const id = sessionStorage.getItem('btw-client') ?? make()
    sessionStorage.setItem('btw-client', id)
    return id
  } catch {
    return make()
  }
}

let session: Session | null = null
const menu = new Menu({
  onStart: start,
  onCancel: () => session?.leave()
})
const hud = new Hud(() => session?.leave())
document.body.append(hud.root, menu.root)

function start(isHost: boolean, config: RoomConfig) {
  menu.setBusy(true, isHost ? '正在開房…' : '正在尋找房間，通常需要幾秒鐘…')
  const s = new Session(isHost, config, clientId(), connectTrystero, {
    onState: (state, reason) => {
      if (state === 'playing') enter()
      else if (state === 'reconnecting') hud.setBanner('和房主的連線中斷，正在重新連線…')
      else if (state === 'closed') exit(reason ? CLOSE_TEXT[reason] : '')
    },
    onRoster: players => hud.setRoster(players, s.slot)
  })
  session = s

  const enter = () => {
    hud.setBanner('')
    if (game.scene.isActive('world')) return
    menu.hide()
    hud.root.hidden = false
    hud.setRoom(config.roomId)
    hud.setRoster(s.roster, s.slot)
    game.scene.start('world', {hud, slot: s.slot})
  }
  const exit = (message: string) => {
    session = null
    game.scene.stop('world')
    hud.root.hidden = true
    menu.show(message)
  }
  if (isHost) enter()
}

window.addEventListener('pagehide', () => session?.leave())
