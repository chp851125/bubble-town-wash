import type Phaser from 'phaser'
import {findDirt, type DirtHint} from '../core/dirtHint'
import type {Point} from '../core/geometry'
import type {World} from '../core/world'

/** 箭頭離畫面邊緣的距離 */
const MARGIN = 90
/** 畫面內不超過這麼多處時算是「所剩不多」 */
const FEW = 40

/** 髒污提示：剩下的地方閃黃光；畫面裡沒有髒污時，在邊緣畫箭頭指向最近的一處。 */
export class DirtMarkers {
  private glow: Phaser.GameObjects.Graphics
  private arrow: Phaser.GameObjects.Graphics
  private hint: DirtHint = {spots: [], nearest: null}
  private next = 0

  constructor(private scene: Phaser.Scene) {
    this.glow = scene.add.graphics().setDepth(5000)
    this.arrow = scene.add.graphics().setScrollFactor(0).setDepth(9500)
  }

  /** 回傳目前標出的位置，給小地圖用；關閉時為空陣列。 */
  update(on: boolean, time: number, world: World, player: Point): Point[] {
    this.glow.clear()
    this.arrow.clear()
    if (!on) {
      this.next = 0
      return []
    }
    if (time >= this.next) {
      this.next = time + 400
      this.hint = findDirt(world, player)
    }
    const cam = this.scene.cameras.main
    const pulse = (Math.sin(time / 180) + 1) / 2
    const shown = this.hint.spots.filter(p => {
      const x = p.x - cam.scrollX
      const y = p.y - cam.scrollY
      return x >= 0 && y >= 0 && x <= cam.width && y <= cam.height
    })
    // 滿畫面都是髒污時只淡淡鋪一層，剩沒幾處時才用醒目的圈
    const few = shown.length <= FEW
    this.glow.fillStyle(0xfff27a, few ? 0.2 + pulse * 0.3 : 0.08 + pulse * 0.1)
    this.glow.lineStyle(2, 0xff9d00, 0.4 + pulse * 0.5)
    for (const p of shown) {
      this.glow.fillCircle(p.x, p.y, 20)
      if (few) this.glow.strokeCircle(p.x, p.y, 14 + pulse * 8)
    }
    const {nearest} = this.hint
    if (!shown.length && nearest) this.drawArrow(nearest, pulse)
    return this.hint.spots
  }

  private drawArrow(target: Point, pulse: number) {
    const cam = this.scene.cameras.main
    const cx = cam.width / 2
    const cy = cam.height / 2
    const dx = target.x - cam.scrollX - cx
    const dy = target.y - cam.scrollY - cy
    const angle = Math.atan2(dy, dx)
    // 沿著指向目標的方向走到畫面邊緣內側
    const k = Math.min(1, (cx - MARGIN) / (Math.abs(dx) || 1), (cy - MARGIN) / (Math.abs(dy) || 1))
    const x = cx + dx * k
    const y = cy + dy * k
    const at = (turn: number, r: number) => ({x: x + Math.cos(angle + turn) * r, y: y + Math.sin(angle + turn) * r})
    const size = 30 + pulse * 6
    const [a, b, c] = [at(0, size), at(2.45, size), at(-2.45, size)]
    this.arrow.fillStyle(0xffd21f, 1).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y)
    this.arrow.lineStyle(3, 0x4a3f3c, 1).strokeTriangle(a.x, a.y, b.x, b.y, c.x, c.y)
  }
}
