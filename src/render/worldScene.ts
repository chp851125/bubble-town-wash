import Phaser from 'phaser'
import {sound} from '../audio/sound'
import {BALANCE} from '../config/balance'
import type {Point} from '../core/geometry'
import {GUN_Y, gunOrigin} from '../core/hostSim'
import {isFree, movePlayer} from '../core/movement'
import {walkSpeed} from '../core/progress'
import {aimPoint, type World} from '../core/world'
import type {Coop} from '../game/coop'
import type {Hud} from '../ui/hud'
import {ChunkLayer} from './chunkLayer'
import {DirtMarkers} from './dirtMarkers'
import {EMOTES} from './emotes'
import {PlayerView} from './playerView'
import {makeTextures} from './sprites'
import {WaterFx} from './water'

/** 水柱從槍口射出，槍口與身體中心的距離 */
const MUZZLE = 27

const isTyping = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement

export class WorldScene extends Phaser.Scene {
  private coop!: Coop
  private hud!: Hud
  private world!: World
  private layer!: ChunkLayer
  private water!: WaterFx
  private markers!: DirtMarkers
  /** 快洗完時提醒一次可以找髒污 */
  private suggested = false
  private views = new Map<number, PlayerView>()
  private nameOf!: (slot: number) => string
  private focus!: Phaser.GameObjects.Zone
  /** 頑固污垢提示最多每分鐘出現一次 */
  private nextHint = 0
  private pos: Point = {x: 0, y: 0}
  private keys!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>

  constructor() {
    super('world')
  }

  create({coop, hud, nameOf}: {coop: Coop; hud: Hud; nameOf: (slot: number) => string}) {
    this.nameOf = nameOf
    this.coop = coop
    this.hud = hud
    makeTextures(this)
    this.views = new Map()
    this.water = new WaterFx(this)
    this.markers = new DirtMarkers(this)
    this.keys = this.input.keyboard!.addKeys('W,A,S,D', false) as typeof this.keys
    this.focus = this.add.zone(0, 0, 1, 1)
    this.nextHint = 0
    this.loadWorld(coop.world)
    this.cameras.main.startFollow(this.focus, false, 0.12, 0.12)
    this.addSunlight()
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (isTyping() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'KeyM') sound.toggle()
      if (e.code === 'KeyF') this.hud.toggleHint()
      if (e.code === 'KeyQ') this.hud.switchSpray()
      const n = Number(/^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1])
      if (n) this.coop.emote(n - 1)
    })
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.button === 0 && p.downElement === this.game.canvas) this.hud.spray.click()
    })
    // 切到別的視窗或分頁時畫面不再更新，要當場把水關掉
    const release = () => {
      this.hud.spray.stop()
      this.coop.me.spray = false
      sound.setSpray(false, 0)
    }
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', release)
    this.events.once('shutdown', () => {
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', release)
      this.hud.spray.stop()
      this.layer.destroy()
      sound.setSpray(false, 0)
    })
  }

  /** 換城鎮時重新建立地圖並回到出生點。 */
  loadWorld(world: World) {
    this.layer?.destroy()
    this.world = world
    this.suggested = false
    this.hud.spray.stop()
    this.layer = new ChunkLayer(this, world)
    this.hud.minimap.setWorld(world)
    const {spawn} = world
    const x = spawn.x + this.coop.mySlot * 24
    this.pos = isFree(x, spawn.y, world.solids) ? {x, y: spawn.y} : {...spawn}
    this.focus.setPosition(this.pos.x, this.pos.y)
    const cam = this.cameras.main
    cam.setBounds(0, 0, world.size.w, world.size.h)
    cam.centerOn(this.pos.x, this.pos.y)
  }

  update(time: number, delta: number) {
    const {coop, world} = this
    const dt = delta / 1000
    const dir = isTyping()
      ? {x: 0, y: 0}
      : {
          x: Number(this.keys.D.isDown) - Number(this.keys.A.isDown),
          y: Number(this.keys.S.isDown) - Number(this.keys.W.isDown)
        }
    this.pos = movePlayer(this.pos, dir, walkSpeed(coop.shared), dt, world.solids, world.size)
    this.focus.setPosition(this.pos.x, this.pos.y)

    const pointer = this.input.activePointer
    const cam = this.cameras.main
    const aim = cam.getWorldPoint(pointer.x, pointer.y)
    if (document.querySelector('dialog[open]')) this.hud.spray.stop()
    coop.setLocal({...this.pos, aimX: aim.x, aimY: aim.y, spray: this.hud.spray.spraying(pointer.isDown) && coop.ready}, dir.x !== 0 || dir.y !== 0)
    coop.smooth(dt)

    let others = 0
    this.water.begin()
    for (const [slot, view] of this.views)
      if (!coop.players.has(slot)) {
        view.destroy()
        this.views.delete(slot)
      }
    for (const [slot, p] of coop.players) {
      let view = this.views.get(slot)
      if (!view) this.views.set(slot, (view = new PlayerView(this, slot)))
      view.update(p.view.x, p.view.y, p.aimX, p.aimY, p.moving, dt)
      view.setName(this.nameOf(slot))
      if (!p.spray) continue
      if (p !== coop.me) others++
      const from = gunOrigin(p.view)
      const to = aimPoint(from, {x: p.aimX, y: p.aimY})
      const angle = Math.atan2(to.y - from.y, to.x - from.x)
      this.water.jet({x: from.x + Math.cos(angle) * MUZZLE, y: from.y + Math.sin(angle) * MUZZLE}, to, time)
      this.water.splash(to, coop.radius)
      if (p === coop.me && time > this.nextHint && world.toughAt(to)) {
        this.nextHint = time + 60_000
        this.hud.toast(coop.players.size > 1 ? '頑固污垢！兩個人一起沖同一處會快很多' : '頑固污垢！一個人要沖久一點，有隊友一起沖會快很多')
      }
    }
    sound.setSpray(coop.me.spray, others)
    const view = {x: cam.scrollX, y: cam.scrollY, w: cam.width, h: cam.height}
    this.layer.update(view)
    this.sparkleCleanZones(view)
    this.hud.seeThrough({x: this.pos.x - cam.scrollX, y: this.pos.y - cam.scrollY - GUN_Y}, pointer, coop.me.spray)
    this.hud.setProgress(world, world.zoneIndexAt(this.pos.x, this.pos.y))
    const spots = this.markers.update(this.hud.hint, time, world, this.pos)
    if (!this.suggested && coop.ready && !this.hud.hint && !world.complete && world.townProgress() > 0.85) {
      this.suggested = true
      this.hud.toast('快洗完了！按 F 可以標出剩下的髒污')
    }
    this.hud.minimap.draw(time, coop.players, view, spots)
  }

  showEmote(slot: number, index: number) {
    if (EMOTES[index]) this.views.get(slot)?.emote(index)
  }

  /** 分區洗完：整區閃一下亮光並撒出星星。 */
  celebrateZone(zone: number) {
    const {zoneW, zoneH} = BALANCE.map
    const x = (zone % this.world.town.cols) * zoneW
    const y = Math.floor(zone / this.world.town.cols) * zoneH
    const glow = this.add.rectangle(x, y, zoneW, zoneH, 0xfff6c4, 0.75).setOrigin(0).setDepth(6000)
    this.tweens.add({targets: glow, alpha: 0, duration: 1600, ease: 'Sine.easeOut', onComplete: () => glow.destroy()})
    for (let i = 0; i < 60; i++) this.time.delayedCall(i * 20, () => this.water.sparkle(x + Math.random() * zoneW, y + Math.random() * zoneH, 1))
  }

  /** 洗乾淨的分區會持續冒出點點亮光。 */
  private sparkleCleanZones(view: {x: number; y: number; w: number; h: number}) {
    if (Math.random() > 0.12) return
    const x = view.x + Math.random() * view.w
    const y = view.y + Math.random() * view.h
    if (this.world.zones[this.world.zoneIndexAt(x, y)].done) this.water.sparkle(x, y)
  }

  /** 固定在畫面上的光線：左上暖陽、右下冷影。 */
  private addSunlight() {
    if (!this.textures.exists('sun')) {
      const t = this.textures.createCanvas('sun', 128, 128)!
      const c = t.getContext()
      const g = c.createLinearGradient(0, 0, 110, 128)
      g.addColorStop(0, 'rgba(255,238,170,.30)')
      g.addColorStop(0.55, 'rgba(255,240,200,0)')
      g.addColorStop(1, 'rgba(45,65,150,.17)')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
      t.refresh()
    }
    const sun = this.add.image(0, 0, 'sun').setOrigin(0).setScrollFactor(0).setDepth(9000)
    const fit = () => sun.setDisplaySize(this.scale.width, this.scale.height)
    fit()
    this.scale.on('resize', fit)
    this.events.once('shutdown', () => this.scale.off('resize', fit))
  }
}
