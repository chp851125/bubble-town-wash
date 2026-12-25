import Phaser from 'phaser'
import type {Point} from '../core/geometry'

const LAYERS: [width: number, color: number, alpha: number][] = [
  [11, 0x78cdf5, 0.45],
  [7, 0xaae4fc, 0.85],
  [2.5, 0xffffff, 1]
]

/** 水柱、水花與泡泡。 */
export class WaterFx {
  private jets: Phaser.GameObjects.Graphics
  private drops: Phaser.GameObjects.Particles.ParticleEmitter
  private bubbles: Phaser.GameObjects.Particles.ParticleEmitter
  private stars: Phaser.GameObjects.Particles.ParticleEmitter

  constructor(scene: Phaser.Scene) {
    this.jets = scene.add.graphics().setDepth(5000)
    this.drops = scene.add
      .particles(0, 0, 'drop', {
        emitting: false,
        lifespan: {min: 220, max: 480},
        speed: {min: 40, max: 140},
        gravityY: 260,
        scale: {start: 0.6, end: 0.15},
        alpha: {start: 1, end: 0.2},
        maxAliveParticles: 240
      })
      .setDepth(5001)
    this.bubbles = scene.add
      .particles(0, 0, 'bubble', {
        emitting: false,
        lifespan: {min: 700, max: 1500},
        speed: {min: 10, max: 50},
        gravityY: -46,
        scale: {start: 0.2, end: 0.62, random: true},
        alpha: {start: 1, end: 0},
        maxAliveParticles: 140
      })
      .setDepth(5002)
    this.stars = scene.add
      .particles(0, 0, 'star', {
        emitting: false,
        lifespan: 700,
        speed: {min: 5, max: 30},
        scale: {start: 0, end: 1, ease: 'Sine.easeOut'},
        alpha: {start: 1, end: 0},
        rotate: {min: 0, max: 45},
        maxAliveParticles: 120
      })
      .setDepth(5003)
  }

  begin() {
    this.jets.clear()
  }

  jet(from: Point, to: Point, time: number) {
    const mx = (from.x + to.x) / 2
    const my = (from.y + to.y) / 2 - 12
    const wobble = Math.sin(time / 45) * 1.5
    for (const [width, color, alpha] of LAYERS) {
      this.jets.lineStyle(width + wobble, color, alpha).beginPath()
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const u = 1 - t
        this.jets.lineTo(u * u * from.x + 2 * u * t * mx + t * t * to.x, u * u * from.y + 2 * u * t * my + t * t * to.y)
      }
      this.jets.strokePath()
      this.jets.fillStyle(color, alpha).fillCircle(to.x, to.y, (width + wobble) / 2)
    }
  }

  splash(at: Point, radius: number) {
    const spread = () => (Math.random() - 0.5) * radius
    this.drops.emitParticleAt(at.x + spread(), at.y + spread() * 0.7, 2)
    if (Math.random() < 0.35) this.bubbles.emitParticleAt(at.x + spread() * 2, at.y + spread() * 1.4, 1)
  }

  sparkle(x: number, y: number, count = 1) {
    this.stars.emitParticleAt(x, y, count)
  }
}
