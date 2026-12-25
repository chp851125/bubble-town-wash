import Phaser from 'phaser'
import {BALANCE} from '../config/balance'
import {clamp, hash, overlaps, type Rect} from '../core/geometry'
import {Surface, type Item} from '../core/items'
import {sortedItems, townScale} from '../core/town'
import type {World} from '../core/world'
import {drawGround} from './groundArt'
import {ITEM_ART} from './itemArt'
import {Pen} from './pen'

const CW = 640
const CH = 480
const {cell} = BALANCE.map
const DW = CW / cell
const DH = CH / cell
/** 每格污垢再細分幾個像素，加上顆粒感。 */
const SUB = 2
/** 物件的描邊與影子會超出範圍，挑選物件時多抓一點。 */
const BLEED = 24

type RGB = [number, number, number]
const MUD: Record<number, RGB> = {
  [Surface.Road]: [104, 78, 54],
  [Surface.Wall]: [108, 88, 58],
  [Surface.Roof]: [88, 76, 52],
  [Surface.Vehicle]: [100, 76, 56],
  [Surface.Fountain]: [80, 92, 56],
  [Surface.Sign]: [104, 80, 60]
}
const GOO: RGB = [84, 56, 104]

interface Chunk {
  cx: number
  cy: number
  key: string
  base: Phaser.GameObjects.Image
  dirt: Phaser.GameObjects.Image
  dirtTex: Phaser.Textures.CanvasTexture
  stale: boolean
}

/** 地圖畫面：只建立鏡頭附近的區塊，離開後釋放貼圖。 */
export class ChunkLayer {
  private chunks = new Map<string, Chunk>()
  private items: Item[]
  private pixels = new ImageData((DW + 2) * SUB, (DH + 2) * SUB)

  private alpha = new Float32Array((DW + 2) * (DH + 2))
  private goo = new Uint8Array((DW + 2) * (DH + 2))
  private tint = new Uint8Array((DW + 2) * (DH + 2))
  private grain = Int8Array.from({length: 128 * 128}, (_, i) => (hash(i & 127, i >> 7, 77) - 0.5) * 30 + (hash((i & 127) >> 2, i >> 9, 78) - 0.5) * 34)

  constructor(
    private scene: Phaser.Scene,
    private world: World
  ) {
    this.items = sortedItems(world.town)
  }

  get visibleCount() {
    return this.chunks.size
  }

  update(view: Rect) {
    const x0 = Math.max(0, Math.floor(view.x / CW))
    const y0 = Math.max(0, Math.floor(view.y / CH))
    const x1 = Math.min(Math.ceil(this.world.size.w / CW) - 1, Math.floor((view.x + view.w) / CW))
    const y1 = Math.min(Math.ceil(this.world.size.h / CH) - 1, Math.floor((view.y + view.h) / CH))

    for (const [key, k] of this.chunks) {
      if (k.cx < x0 - 1 || k.cx > x1 + 1 || k.cy < y0 - 1 || k.cy > y1 + 1) {
        this.release(k)
        this.chunks.delete(key)
      }
    }
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const key = `${cx},${cy}`
        if (!this.chunks.has(key)) this.chunks.set(key, this.create(cx, cy))
      }
    this.prefetch(x0, y0, x1, y1)

    for (const r of this.world.changed)
      for (const k of this.chunks.values())
        if (overlaps(r, {x: k.cx * DW - 1, y: k.cy * DH - 1, w: DW + 2, h: DH + 2})) k.stale = true
    this.world.changed.length = 0

    for (const k of this.chunks.values()) if (k.stale) this.paintDirt(k)
  }

  /** 每次最多預先畫一塊畫面外的鄰近區塊，走過去時才不會卡頓。 */
  private prefetch(x0: number, y0: number, x1: number, y1: number) {
    const cols = Math.ceil(this.world.size.w / CW)
    const rows = Math.ceil(this.world.size.h / CH)
    for (let cy = Math.max(0, y0 - 1); cy <= Math.min(rows - 1, y1 + 1); cy++)
      for (let cx = Math.max(0, x0 - 1); cx <= Math.min(cols - 1, x1 + 1); cx++) {
        const key = `${cx},${cy}`
        if (this.chunks.has(key)) continue
        this.chunks.set(key, this.create(cx, cy))
        return
      }
  }

  destroy() {
    for (const k of this.chunks.values()) this.release(k)
    this.chunks.clear()
  }

  private create(cx: number, cy: number): Chunk {
    const id = `${this.world.town.id}-${cx}-${cy}`
    const {textures, add} = this.scene
    const baseTex = textures.createCanvas(`base-${id}`, CW, CH)!
    this.paintBase(baseTex.getContext(), cx * CW, cy * CH)
    baseTex.refresh()
    const dirtTex = textures.createCanvas(`dirt-${id}`, (DW + 2) * SUB, (DH + 2) * SUB)!
    dirtTex.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const base = add.image(cx * CW, cy * CH, baseTex.key).setOrigin(0).setDepth(0)
    // 污垢貼圖多一圈邊界並裁掉，平滑放大時區塊交界才不會有接縫
    const dirt = add.image((cx * DW - 1) * cell, (cy * DH - 1) * cell, dirtTex.key).setOrigin(0).setScale(cell / SUB).setDepth(1)
    dirt.setCrop(SUB, SUB, DW * SUB, DH * SUB)
    const chunk = {cx, cy, key: id, base, dirt, dirtTex, stale: true}
    return chunk
  }

  private release(k: Chunk) {
    k.base.destroy()
    k.dirt.destroy()
    this.scene.textures.remove(`base-${k.key}`)
    this.scene.textures.remove(`dirt-${k.key}`)
  }

  private paintBase(c: CanvasRenderingContext2D, ox: number, oy: number) {
    const k = townScale(this.world.town)
    c.save()
    c.translate(-ox, -oy)
    c.scale(k, k)
    const p = new Pen(c, this.world.town.theme === 'snow')
    const view = {x: ox / k, y: oy / k, w: CW / k, h: CH / k}
    drawGround(p, this.world.town.theme, view)
    const area = {x: view.x - BLEED, y: view.y - BLEED, w: view.w + BLEED * 2, h: view.h + BLEED * 2}
    for (const item of this.items) if (overlaps(item, area)) ITEM_ART[item.k](p, item)
    c.restore()
  }

  private paintDirt(k: Chunk) {
    k.stale = false
    const {data, width, height} = this.pixels
    const w = DW + 2
    const {alpha, goo, tint} = this
    for (let y = 0, i = 0; y < DH + 2; y++)
      for (let x = 0; x < w; x++, i++) {
        const at = this.world.locate(k.cx * DW + x - 1, k.cy * DH + y - 1)
        const level = at ? at.zone.level[at.index] : 0
        goo[i] = at?.zone.tough[at.index] ?? 0
        tint[i] = at?.zone.surface[at.index] || Surface.Road
        alpha[i] = level === 0 ? 0 : Math.min(goo[i] ? 236 : 218, 46 + level * 0.82)
      }
    // 在格子之間平滑內插，污垢邊緣才會是柔和的弧線
    for (let py = 0, o = 0; py < height; py++) {
      const fy = clamp((py + 0.5) / SUB - 0.5, 0, DH + 0.999)
      const y0 = Math.floor(fy)
      const v = fy - y0
      for (let px = 0; px < width; px++, o += 4) {
        const fx = clamp((px + 0.5) / SUB - 0.5, 0, DW + 0.999)
        const x0 = Math.floor(fx)
        const u = fx - x0
        const i = y0 * w + x0
        const blend = (a: ArrayLike<number>) =>
          (a[i] * (1 - u) + a[i + 1] * u) * (1 - v) + (a[i + w] * (1 - u) + a[i + w + 1] * u) * v
        const a = blend(alpha)
        if (a < 2) {
          data[o + 3] = 0
          continue
        }
        const g = blend(goo)
        const mud = MUD[tint[Math.floor(py / SUB) * w + Math.floor(px / SUB)]]
        const grain = this.grain[((k.cy * DH * SUB + py) & 127) * 128 + ((k.cx * DW * SUB + px) & 127)]
        data[o] = mud[0] + (GOO[0] - mud[0]) * g + grain
        data[o + 1] = mud[1] + (GOO[1] - mud[1]) * g + grain
        data[o + 2] = mud[2] + (GOO[2] - mud[2]) * g + grain
        data[o + 3] = clamp(a + grain * (1.7 - g * 1.2) * (a / 218), 0, 240)
      }
    }
    k.dirtTex.getContext().putImageData(this.pixels, 0, 0)
    k.dirtTex.refresh()
  }
}
