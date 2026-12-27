import Phaser from 'phaser'
import {Coop} from './game/coop'
import type {GameMsg, SnapshotMeta} from './game/messages'
import {startTicker} from './game/ticker'
import {CLOSE_TEXT, Session} from './net/session'
import type {RoomConfig} from './net/transport'
import {connectTrystero} from './net/trysteroTransport'
import {WorldScene} from './render/worldScene'
import {sound} from './audio/sound'
import {newShared, UPGRADE_KINDS} from './core/progress'
import {decodeSave, encodeSave, type GameSave} from './core/save'
import {AutoSave, clearHostData, loadHostRoom, loadSave, saveHostRoom, type HostRoom} from './game/saveStore'
import {TOWNS} from './towns'
import {renewCookies} from './ui/cookie'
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
  onStart: (isHost, config, name) => {
    if (!isHost) return start(config, name)
    // 每個新房間都是新的一局，上一房的資料全部刪除
    clearHostData()
    const room: HostRoom = {config, name, cid: crypto.randomUUID(), since: Date.now()}
    saveHostRoom(room)
    start(config, name, room)
  },
  onCancel: () => session?.leave()
})
let current: Coop | null = null
let autoSave: AutoSave | null = null
const hud = new Hud({
  onLeave: () => session?.leave(),
  onTravel: (id, restart) => void current?.travel(id, restart),
  onBuy: k => current?.buy(k),
  onEmote: i => current?.emote(i),
  save: {
    exportCode: () => (current ? encodeSave(current.toSave()) : Promise.reject(new Error('尚未開始遊戲'))),
    importCode: async code => {
      replaceProgress(await decodeSave(code, TOWNS))
    },
    reset: () => replaceProgress({shared: newShared(), town: TOWNS[0].id, worlds: new Map()})
  }
})
document.body.append(hud.root, menu.root)

function startAutoSave(coop: Coop) {
  autoSave ??= new AutoSave(coop, () => hud.toast('無法自動存檔，請用「存檔」匯出備份'))
}

/** 房主主動匯入或重新開始：取代進度，並恢復自動存檔。 */
function replaceProgress(save: GameSave) {
  if (!current) return
  current.load(save)
  hud.setBanner('')
  startAutoSave(current)
}

/** 有 host 代表自己是房主；saved 為重新整理前的進度，'broken' 代表讀不出來。 */
function start(config: RoomConfig, name: string, host?: HostRoom, saved: GameSave | 'broken' | null = null) {
  const isHost = host !== undefined
  menu.setBusy(true, isHost ? '正在開房…' : '正在尋找房間，通常需要幾秒鐘…')
  const s: Session = new Session(isHost, config, host?.cid ?? clientId(), connectTrystero, {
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
        .then(() => coop.ready && enter())
        .catch(e => console.error('無法讀取房主狀態', e)),
    onSeated: (_, peer) => void coop.sendSnapshot(peer),
    onStranger: () => hud.toast('有人想加入，但密碼不對。請再跟朋友確認一次密碼', 8000)
  }, name, host?.since)
  session = s
  let upgrades = NaN

  const coop: Coop = new Coop(s, TOWNS[0], TOWNS, {
    onWorld: world => {
      hud.toast(`抵達 ${world.town.name}`)
      hud.refresh(coop, s.isHost)
      if (game.scene.isActive('world')) (game.scene.getScene('world') as WorldScene).loadWorld(world)
    },
    onEmote: (slot, i) => {
      sound.play('emote')
      if (game.scene.isActive('world')) (game.scene.getScene('world') as WorldScene).showEmote(slot, i)
    },
    onZonesDone: zones => {
      sound.play(coop.world.complete ? 'town' : 'zone')
      for (const z of zones) {
        hud.toast(`${coop.world.town.zoneNames[z]} 洗乾淨了！`)
        if (game.scene.isActive('world')) (game.scene.getScene('world') as WorldScene).celebrateZone(z)
      }
    },
    onCoins: amount => {
      sound.play('coin')
      hud.toast(`金幣 +${amount}`)
    },
    onShared: shared => {
      const level = UPGRADE_KINDS.reduce((n, k) => n + shared.up[k], 0)
      if (level === upgrades + 1) sound.play('buy')
      upgrades = level
      hud.refresh(coop, s.isHost)
    },
    onTownDone: town => {
      const next = TOWNS[TOWNS.indexOf(town) + 1]
      hud.toast(next ? `${town.name} 全部洗乾淨！${next.name} 解鎖了` : `${town.name} 全部洗乾淨！三座城鎮都亮晶晶了`)
      hud.refresh(coop, s.isHost)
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
    renewCookies()
    hud.root.hidden = false
    hud.setRoom(config.roomId)
    hud.setRoster(s.roster, s.slot)
    hud.refresh(coop, isHost)
    game.scene.start('world', {hud, coop, nameOf: (slot: number) => s.roster.find(r => r.slot === slot)?.name ?? ''})
    hud.toast(hud.spray.mode === 'toggle' ? 'WASD 移動，點一下左鍵開始或停止噴水' : 'WASD 移動，按住滑鼠左鍵噴水（按 Q 可改成點一下）')
  }
  const exit = (message: string) => {
    stopTicker()
    autoSave?.stop()
    autoSave = null
    // 離開房間就刪除，不保留進度
    if (isHost) clearHostData()
    session = null
    current = null
    game.scene.stop('world')
    hud.root.hidden = true
    menu.show(message)
  }
  if (!isHost) return
  if (saved && saved !== 'broken') coop.load(saved)
  enter()
  // 讀不出來時先不自動存檔，避免蓋掉原資料
  if (saved === 'broken') hud.setBanner('讀不出先前的進度。請從「存檔」匯入存檔碼，或選「全部重新開始」')
  else startAutoSave(coop)
}

/** 房主重新整理網頁後，直接回到原本的房間。 */
async function resume(room: HostRoom) {
  menu.setBusy(true, '正在回到原本的房間…')
  const saved = await loadSave(TOWNS).catch(e => {
    console.error('讀不出自動存檔', e)
    return 'broken' as const
  })
  start(room.config, room.name, room, saved)
}

// 重新整理網頁時只斷線、不關房，回來後自動接上；按「離開」才會關房
window.addEventListener('pagehide', () => session?.suspend())
// 瀏覽器把整頁原封不動還原時連線已經斷了，重新載入才能接回
window.addEventListener('pageshow', e => e.persisted && session && location.reload())
const lastRoom = loadHostRoom()
if (lastRoom) game.events.once('ready', () => void resume(lastRoom))
