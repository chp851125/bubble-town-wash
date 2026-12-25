import Phaser from 'phaser'
import {Coop} from './game/coop'
import type {GameMsg, SnapshotMeta} from './game/messages'
import {startTicker} from './game/ticker'
import {CLOSE_TEXT, Session} from './net/session'
import type {RoomConfig} from './net/transport'
import {connectTrystero} from './net/trysteroTransport'
import {WorldScene} from './render/worldScene'
import {TOWNS} from './towns'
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
let current: Coop | null = null
const hud = new Hud(
  () => session?.leave(),
  (id, restart) => void current?.travel(id, restart)
)
document.body.append(hud.root, menu.root)

function start(isHost: boolean, config: RoomConfig) {
  menu.setBusy(true, isHost ? '正在開房…' : '正在尋找房間，通常需要幾秒鐘…')
  const s: Session = new Session(isHost, config, clientId(), connectTrystero, {
    onState: (state, reason) => {
      if (state === 'playing') hud.setBanner(coop.ready ? '' : '正在讀取目前進度…')
      else if (state === 'reconnecting') {
        coop.onDisconnected()
        hud.setBanner('和房主的連線中斷，正在重新連線…')
      } else if (state === 'closed') exit(reason ? CLOSE_TEXT[reason] : '')
    },
    onRoster: players => {
      hud.setRoster(players, s.slot)
      coop?.onRoster(players)
    },
    onMessage: (msg, peer) => coop.onMessage(msg as unknown as GameMsg, peer),
    onBinary: (data, meta) =>
      coop
        .onSnapshot(data, meta as SnapshotMeta)
        .then(enter)
        .catch(e => console.error('無法讀取房主狀態', e)),
    onSeated: (_, peer) => void coop.sendSnapshot(peer)
  })
  session = s

  const coop: Coop = new Coop(s, TOWNS[0], TOWNS, {
    onWorld: world => {
      hud.toast(`抵達 ${world.town.name}`)
      hud.towns.update(coop, s.isHost)
      if (game.scene.isActive('world')) (game.scene.getScene('world') as WorldScene).loadWorld(world)
    },
    onZonesDone: zones => {
      for (const z of zones) {
        hud.toast(`${coop.world.town.zoneNames[z]} 洗乾淨了！`)
        if (game.scene.isActive('world')) (game.scene.getScene('world') as WorldScene).celebrateZone(z)
      }
    },
    onShared: () => hud.towns.update(coop, s.isHost),
    onTownDone: town => {
      const next = TOWNS[TOWNS.indexOf(town) + 1]
      hud.toast(next ? `${town.name} 全部洗乾淨！${next.name} 解鎖了` : `${town.name} 全部洗乾淨！三座城鎮都亮晶晶了`)
      hud.towns.update(coop, s.isHost)
      hud.towns.open()
    }
  })
  current = coop
  // 只在本機開發時提供，方便自動化測試直接操作遊戲狀態
  if (import.meta.env.DEV) Object.assign(window, {btw: {coop, session: s}})
  const stopTicker = startTicker(50, () => coop.tick(performance.now()))

  /** 加入者要等收到房主目前狀態後才進場。 */
  const enter = () => {
    hud.setBanner('')
    if (session !== s || game.scene.isActive('world')) return
    menu.hide()
    hud.root.hidden = false
    hud.setRoom(config.roomId)
    hud.setRoster(s.roster, s.slot)
    hud.towns.update(coop, isHost)
    game.scene.start('world', {hud, coop})
  }
  const exit = (message: string) => {
    stopTicker()
    session = null
    current = null
    game.scene.stop('world')
    hud.root.hidden = true
    menu.show(message)
  }
  if (isHost) enter()
}

window.addEventListener('pagehide', () => session?.leave())
