import {BALANCE} from '../config/balance'
import {hash, overlaps, type Rect} from '../core/geometry'
import {ITEM_RULES, type Item, type ItemKind} from '../core/items'
import type {Theme, TownDef, ToughSpot} from '../core/town'

/** 一個分區在圖樣單位中的大小。 */
export const ZW = BALANCE.map.zoneW / BALANCE.map.artScale
export const ZH = BALANCE.map.zoneH / BALANCE.map.artScale
export const ROAD = 170
/** 橫向大街在分區內的位置 */
export const STREET_Y = 890

type Fill = (b: TownBuilder, r: Rect) => void

/** 每個分區由四個街區組成：左上、右上、左下、右下。 */
export interface ZonePlan {
  name: string
  blocks: [Fill, Fill, Fill, Fill]
  /** 南北向通道：車道或步行街 */
  lane?: 'road' | 'walk'
}

export interface TownPlan {
  id: string
  name: string
  theme: Theme
  seed: number
  /** 每一欄南北向通道的位置，錯開才不會像棋盤 */
  lanes: number[]
  zones: ZonePlan[]
  trees: ItemKind[]
  treeColors: number[]
  fillers: ItemKind[]
  toughPerZone: number
  /** 最後一列南側臨海：南北向通道改成木棧橋 */
  seafront?: boolean
}

/** 尺寸固定的小物件 */
const SIZE: Partial<Record<ItemKind, [number, number]>> = {
  tree: [120, 160],
  bush: [96, 52],
  lamp: [40, 126],
  bench: [80, 46],
  mailbox: [34, 58],
  car: [180, 110],
  stall: [130, 110],
  table: [100, 104],
  crate: [56, 44],
  laundry: [130, 74],
  statue: [80, 150],
  boat: [180, 150],
  container: [230, 110],
  barrel: [42, 54],
  fishrack: [130, 96],
  snowman: [84, 104],
  logpile: [130, 78],
  skirack: [100, 84],
  campfire: [96, 84]
}

/** 街區排版工具。所有座標都是圖樣單位，亂數由種子決定，每台電腦排出同一座城鎮。 */
export class TownBuilder {
  readonly items: Item[] = []
  private objects: Rect[] = []
  private reserved: Rect[] = []
  private n = 0

  constructor(readonly plan: TownPlan) {}

  rnd() {
    return hash(++this.n, this.plan.seed, 501)
  }

  int(lo: number, hi: number) {
    return lo + Math.floor(this.rnd() * (hi - lo + 1))
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rnd() * list.length)]
  }

  /** 地面；keep 為 true 時隨機填充的物件會避開它。 */
  ground(k: ItemKind, x: number, y: number, w: number, h: number, keep = false) {
    this.items.push({k, x, y, w, h})
    if (keep) this.reserved.push({x, y, w, h})
  }

  put(k: ItemKind, x: number, y: number, w: number, h: number, extra: Partial<Item> = {}) {
    this.items.push({k, x, y, w, h, ...extra})
    this.objects.push({x, y, w, h})
  }

  /** 位置沒被佔用才放，回傳是否成功。 */
  tryPut(k: ItemKind, x: number, y: number, extra: Partial<Item> = {}, margin = 8, onPaving = false): boolean {
    const [w, h] = extra.w && extra.h ? [extra.w, extra.h] : (SIZE[k] ?? [100, 100])
    const area = {x: x - margin, y: y - margin, w: w + margin * 2, h: h + margin * 2}
    if (this.objects.some(o => overlaps(o, area))) return false
    if (!onPaving && this.reserved.some(o => overlaps(o, area))) return false
    if (ITEM_RULES[k].ground) {
      this.items.push({k, x, y, w, h, ...extra})
      this.objects.push({x, y, w, h})
    } else this.put(k, x, y, w, h, extra)
    return true
  }

  /** 沒有被裁切的區塊左右邊界，用來讓海面連成一片。 */
  edges(r: Rect): [number, number] {
    const left = Math.round(r.x) % ZW === 26
    return left ? [r.x - 26, r.x + r.w + 16] : [r.x - 16, r.x + r.w + 26]
  }

  tree(x: number, y: number, margin?: number, onPaving?: boolean) {
    return this.tryPut(this.pick(this.plan.trees), x, y, {w: 120, h: 160, c: this.pick(this.plan.treeColors)}, margin, onPaving)
  }

  /** 把剩下的空地填滿植栽與雜物。 */
  fill(r: Rect, attempts: number) {
    for (let k = 0; k < attempts; k++) {
      const x = r.x + this.rnd() * (r.w - 130)
      const y = r.y + this.rnd() * (r.h - 165)
      if (k < attempts * 0.45) this.tree(x, y, 2)
      else {
        const kind = this.pick(this.plan.fillers)
        if (kind === 'flowers' || kind === 'veg') this.tryPut(kind, x, y, {w: this.int(90, 170), h: this.int(44, 80)}, 6)
        else this.tryPut(kind, x, y, {c: this.int(0, 3)}, 4)
      }
    }
  }

  /** 並排房屋；每戶前有小徑、花圃與圍籬。 */
  houseRow(r: Rect, options: {fence?: boolean; kind?: ItemKind; height?: number} = {}) {
    const {fence = true, kind = 'house', height = 262} = options
    let x = r.x
    while (x + 210 <= r.x + r.w) {
      const w = Math.min(this.int(220, 320), r.x + r.w - x)
      if (w < 210) break
      this.put(kind, x, r.y, w, height, {c: this.int(0, 6)})
      const gardenY = r.y + height + 4
      const gardenH = r.h - height - 4
      const door = x + w / 2
      this.ground('path', door - 27, gardenY - 6, 54, gardenH + 8, true)
      if (gardenH > 40) {
        const side = w / 2 - 40
        for (const gx of [x + 4, door + 34]) {
          this.tryPut('flowers', gx, gardenY + 6, {w: side, h: 34}, 0)
          if (fence && gardenH > 86) this.tryPut('fence', gx, r.y + r.h - 40, {w: side, h: 38}, 0)
        }
        if (this.rnd() > 0.4) this.tryPut('mailbox', door + 34, r.y + r.h - 66, {}, 0)
      }
      // 有時在兩戶之間種一棵樹，屋後也會露出樹冠
      const roomForTree = x + w + 130 < r.x + r.w && this.rnd() < 0.4
      const gap = roomForTree ? 122 : this.int(16, 62)
      if (roomForTree) this.tryPut(this.pick(this.plan.trees), x + w + 5, r.y + height - 158, {w: 112, h: 156, c: this.pick(this.plan.treeColors)}, 0)
      else if (gap > 48) this.tryPut('crate', x + w + 1, r.y + height - 60, {c: this.int(0, 3)}, 0, true)
      x += w + gap
    }
  }

  shopRow(r: Rect, names: string[], height = 270) {
    const w = Math.min(310, (r.w - (names.length - 1) * 18) / names.length)
    const left = r.x + (r.w - w * names.length - 18 * (names.length - 1)) / 2
    names.forEach((t, k) => this.put('shop', left + k * (w + 18), r.y, w, height, {t, c: this.int(0, 6)}))
    // 店面兩側的空位種樹、擺木箱
    for (let x = r.x; x + 118 < left; x += 126) {
      for (const tx of [x, 2 * r.x + r.w - x - 116]) {
        this.tree(tx, r.y + height - 170, 0, true)
        this.tryPut('bush', tx + 8, r.y + 30, {c: 0}, 0, true)
      }
    }
  }

  /** 沿著一條線等距放置同類小物。 */
  line(k: ItemKind, x: number, y: number, count: number, step: number, extra: Partial<Item> = {}) {
    for (let i = 0; i < count; i++) this.tryPut(k, x + i * step, y, {c: this.int(0, 3), ...extra}, 2, true)
  }

  build(): TownDef {
    const {plan} = this
    const cols = plan.lanes.length
    const rows = plan.zones.length / cols
    const zone = (col: number, row: number) => plan.zones[row * cols + col]

    for (let row = 0; row < rows; row++) {
      const y = row * ZH + STREET_Y
      this.ground('road', 0, y, cols * ZW, ROAD, true)
      plan.lanes.forEach((lx, col) => {
        const x = col * ZW + lx
        const walk = zone(col, row).lane === 'walk'
        const parts: [number, number][] = [
          [row * ZH, y - row * ZH],
          [y + ROAD, (row + 1) * ZH - y - ROAD]
        ]
        for (const [py, ph] of parts) {
          const pier = plan.seafront && row === rows - 1 && py > y
          this.ground(pier ? 'pier' : walk ? 'path' : 'road', x, py, ROAD, ph, true)
          if (pier) continue
          // 步行街中央的樹與路燈
          if (walk) for (let ty = py + 40; ty < py + ph - 170; ty += 290) {
            this.tryPut('lamp', x + 12, ty, {}, 0, true)
            this.tryPut('bench', x + 78, ty + 90, {}, 0, true)
          }
        }
        if (!walk) this.ground('cross', x, y, ROAD, ROAD)
      })
    }

    const tough: ToughSpot[] = []
    plan.zones.forEach((z, n) => {
      const col = n % cols
      const row = Math.floor(n / cols)
      const lx = plan.lanes[col]
      const x0 = col * ZW + 26
      const x1 = col * ZW + lx + ROAD + 16
      const y0 = row * ZH + 26
      const y1 = row * ZH + STREET_Y + ROAD + 16
      const w0 = lx - 42
      const w1 = ZW - lx - ROAD - 42
      const h0 = STREET_Y - 42
      const h1 = ZH - STREET_Y - ROAD - 40
      const rects: Rect[] = [
        {x: x0, y: y0, w: w0, h: h0},
        {x: x1, y: y0, w: w1, h: h0},
        {x: x0, y: y1, w: w0, h: h1},
        {x: x1, y: y1, w: w1, h: h1}
      ]
      z.blocks.forEach((fill, k) => fill(this, rects[k]))
      rects.forEach(r => this.fill(r, 150))

      // 街上停放的車與沿街路燈
      const street = row * ZH + STREET_Y
      for (let k = 0; k < 5; k++) {
        const cx = col * ZW + 120 + this.rnd() * (ZW - 420)
        if (Math.abs(cx + 90 - (col * ZW + lx + ROAD / 2)) > 230) this.tryPut('car', cx, street + (k % 2 ? 20 : 54), {c: this.int(0, 4)}, 30, true)
      }
      for (let lxp = 60; lxp < ZW - 60; lxp += 420)
        if (Math.abs(lxp - lx - ROAD / 2) > 130) this.tryPut('lamp', col * ZW + lxp, street - 118, {}, 0, true)
    })

    // 頑固污垢只放在會髒的地方
    const dirty = this.items.flatMap(i => (ITEM_RULES[i.k].dirt?.(i) ?? []).filter(d => d.s > 0 && d.w > 110 && d.h > 60))
    plan.zones.forEach((_, n) => {
      const area = {x: (n % cols) * ZW, y: Math.floor(n / cols) * ZH, w: ZW, h: ZH}
      for (let k = 0, placed = 0; placed < plan.toughPerZone && k < 400; k++) {
        const d = this.pick(dirty)
        const spot = {x: d.x + 40 + this.rnd() * (d.w - 80), y: d.y + 30 + this.rnd() * (d.h - 60), r: this.int(34, 62)}
        if (!overlaps(area, {x: spot.x, y: spot.y, w: 1, h: 1})) continue
        if (tough.some(t => Math.abs(t.x - spot.x) < 150 && Math.abs(t.y - spot.y) < 150)) continue
        tough.push(spot)
        placed++
      }
    })

    return {
      id: plan.id,
      name: plan.name,
      theme: plan.theme,
      cols,
      rows,
      zoneNames: plan.zones.map(z => z.name),
      spawn: {x: plan.lanes[0] - 150, y: STREET_Y + ROAD - 14},
      items: this.items,
      tough,
      seed: plan.seed
    }
  }
}
