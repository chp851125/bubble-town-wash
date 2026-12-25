import Phaser from 'phaser'
import {BALANCE} from '../config/balance'
import type {Point} from '../core/geometry'
import {gunOrigin, HostSim} from '../core/hostSim'
import {movePlayer} from '../core/movement'
import {aimPoint, World} from '../core/world'
import {PRACTICE} from '../towns/practice'
import type {Hud} from '../ui/hud'
import {ChunkLayer} from './chunkLayer'
import {PlayerView} from './playerView'
import {makeTextures} from './sprites'
import {WaterFx} from './water'

export class WorldScene extends Phaser.Scene {
  private world!: World
  private hud!: Hud
  private slot = 0
  private sim!: HostSim
  private layer!: ChunkLayer
  private me!: PlayerView
  private water!: WaterFx
  private pos: Point = {x: 0, y: 0}
  private keys!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>
  private elapsed = 0

  constructor() {
    super('world')
  }

  create({hud, slot}: {hud: Hud; slot: number}) {
    this.hud = hud
    this.slot = slot
    this.sim = new HostSim()
    this.elapsed = 0
    makeTextures(this)
    this.world = new World(PRACTICE)
    this.pos = {...PRACTICE.spawn}
    this.layer = new ChunkLayer(this, this.world)
    this.water = new WaterFx(this)
    this.me = new PlayerView(this, slot)
    this.keys = this.input.keyboard!.addKeys('W,A,S,D', false) as typeof this.keys
    this.events.once('shutdown', () => this.layer.destroy())
    this.addSunlight()
    this.cameras.main.setBounds(0, 0, this.world.size.w, this.world.size.h)
    this.cameras.main.startFollow(this.me.root, false, 0.12, 0.12)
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

  update(time: number, delta: number) {
    const dt = delta / 1000
    const dir = {
      x: Number(this.keys.D.isDown) - Number(this.keys.A.isDown),
      y: Number(this.keys.S.isDown) - Number(this.keys.W.isDown)
    }
    this.pos = movePlayer(this.pos, dir, BALANCE.player.speed, dt, this.world.solids, this.world.size)

    const pointer = this.input.activePointer
    const cam = this.cameras.main
    const aim = cam.getWorldPoint(pointer.x, pointer.y)
    const spray = pointer.isDown
    this.sim.setInput(this.slot, {...this.pos, aimX: aim.x, aimY: aim.y, spray})
    this.elapsed += delta
    while (this.elapsed >= BALANCE.wash.tickMs) {
      this.elapsed -= BALANCE.wash.tickMs
      this.sim.tick(this.world)
    }

    this.me.update(this.pos.x, this.pos.y, aim.x, aim.y, dir.x !== 0 || dir.y !== 0, dt)
    this.water.begin()
    if (spray) {
      const from = gunOrigin(this.pos)
      const to = aimPoint(from, aim)
      const angle = Math.atan2(to.y - from.y, to.x - from.x)
      this.water.jet({x: from.x + Math.cos(angle) * 42, y: from.y + Math.sin(angle) * 42}, to, time)
      this.water.splash(to, this.sim.radius)
    }
    this.layer.update({x: cam.scrollX, y: cam.scrollY, w: cam.width, h: cam.height})
    this.hud.setProgress(`完成度 ${Math.floor(this.world.townProgress() * 100)}%`)
  }
}
