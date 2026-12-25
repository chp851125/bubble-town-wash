import type Phaser from 'phaser'
import {GUN_Y} from '../core/hostSim'
import {HERO_SIZE} from './sprites'

/** 角色貼圖較大，縮小後線條更細緻。 */
const SCALE = 0.64

export class PlayerView {
  readonly root: Phaser.GameObjects.Container
  private body: Phaser.GameObjects.Image
  private gun: Phaser.GameObjects.Image
  private walk = 0
  private label: Phaser.GameObjects.Text
  private bubble: Phaser.GameObjects.Image | null = null

  constructor(
    scene: Phaser.Scene,
    readonly slot: number
  ) {
    const shadow = scene.add.image(0, 2, 'shadow')
    this.body = scene.add.image(0, 0, `hero-${slot}-0`).setOrigin(0.5, (HERO_SIZE.h - 8) / HERO_SIZE.h)
    this.gun = scene.add.image(0, -GUN_Y / SCALE, 'gun').setOrigin(0.1, 0.5)
    this.root = scene.add.container(0, 0, [shadow, this.body, this.gun]).setScale(SCALE)
    this.label = scene.add
      .text(0, 0, '', {fontFamily: "'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', sans-serif", fontSize: '13px', fontStyle: 'bold', color: '#ffffff', stroke: '#4a3f3c', strokeThickness: 3})
      .setOrigin(0.5, 0)
      .setDepth(5500)
      .setResolution(2)
  }

  update(x: number, y: number, aimX: number, aimY: number, moving: boolean, dt: number) {
    this.root.setPosition(x, y).setDepth(100 + y / 10)
    this.label.setPosition(Math.round(x), Math.round(y) + 6)
    const angle = Math.atan2(aimY - (y - GUN_Y), aimX - x)
    this.gun.setRotation(angle).setFlipY(Math.cos(angle) < 0)
    this.body.setFlipX(Math.cos(angle) < 0)
    // 往上瞄準時水槍畫在身體後面
    const behind = Math.sin(angle) < -0.45
    if ((this.root.getIndex(this.gun) < this.root.getIndex(this.body)) !== behind) this.root.swap(this.gun, this.body)
    this.walk = moving ? this.walk + dt * 9 : 0
    const step = moving ? 1 + (Math.floor(this.walk) % 2) : 0
    this.body.setTexture(`hero-${this.slot}-${step}`)
    this.body.setScale(1, moving ? 1 + Math.sin(this.walk * Math.PI) * 0.025 : 1)
  }

  /** 腳下的暱稱；沒填就不顯示。 */
  setName(name: string) {
    if (this.label.text !== name) this.label.setText(name)
  }

  /** 頭上冒出表情泡泡，新的會取代舊的。 */
  emote(index: number) {
    this.bubble?.destroy()
    const {scene} = this.root
    const b = scene.add.image(0, -96, `emote-${index}`).setOrigin(0.5, 1).setScale(0)
    this.bubble = b
    this.root.add(b)
    scene.tweens.chain({
      targets: b,
      tweens: [
        {scale: 1.35, duration: 220, ease: 'Back.easeOut'},
        {alpha: 0, delay: 2200, duration: 300}
      ],
      onComplete: () => {
        b.destroy()
        if (this.bubble === b) this.bubble = null
      }
    })
  }

  destroy() {
    if (this.bubble) this.root.scene.tweens.killTweensOf(this.bubble)
    this.root.destroy()
    this.label.destroy()
  }
}
