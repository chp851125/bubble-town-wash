import {BALANCE} from '../config/balance'
import {ITEM_RULES, type ItemKind} from '../core/items'
import {sortedItems, townScale} from '../core/town'
import type {World} from '../core/world'
import type {PlayerState} from '../game/coop'
import {HEROES} from '../render/sprites'
import {h} from './dom'

const WIDTH = 288
const COLORS: Partial<Record<ItemKind, string>> = {
  road: '#a8a49f', cross: '#a8a49f', plaza: '#e6d5b4', path: '#d9c8a8', pond: '#58aed2', fountain: '#58aed2',
  house: '#c2604a', shop: '#d98a42', hall: '#8a4b45', tree: '#4f8a3f', bush: '#5b9a4c', flowers: '#f28fae', veg: '#6f9f4c', car: '#e8b84a', stall: '#c9584a'
}
const GROUND = {flower: '#8fbb60', harbor: '#dfc997', snow: '#e9f1f7'}

/** 小地圖：底圖只畫一次，污垢每半秒取樣更新。 */
export class Minimap {
  readonly root = h('canvas', {id: 'minimap', 'aria-label': '小地圖'})
  private base = document.createElement('canvas')
  private dirt = document.createElement('canvas')
  private world: World | null = null
  private nextDirt = 0

  setWorld(world: World) {
    this.world = world
    const w = WIDTH
    const hgt = Math.round((WIDTH * world.size.h) / world.size.w)
    for (const c of [this.root, this.base, this.dirt]) {
      c.width = w
      c.height = hgt
    }
    const c = this.base.getContext('2d')!
    const k = (w / world.size.w) * townScale(world.town)
    c.fillStyle = GROUND[world.town.theme]
    c.fillRect(0, 0, w, hgt)
    for (const i of sortedItems(world.town)) {
      const color = COLORS[i.k]
      if (!color) continue
      c.fillStyle = color
      if (ITEM_RULES[i.k].ground || i.w > 200) c.fillRect(i.x * k, i.y * k, i.w * k, i.h * k)
      else {
        c.beginPath()
        c.ellipse((i.x + i.w / 2) * k, (i.y + i.h / 2) * k, Math.max(1, (i.w * k) / 2), Math.max(1, (i.h * k) / 2), 0, 0, Math.PI * 2)
        c.fill()
      }
    }
    this.nextDirt = 0
  }

  draw(now: number, players: Map<number, PlayerState>, view: {x: number; y: number; w: number; h: number}, spots: {x: number; y: number}[] = []) {
    const {world, root} = this
    if (!world) return
    if (now >= this.nextDirt) {
      this.nextDirt = now + 500
      this.sampleDirt(world)
    }
    const c = root.getContext('2d')!
    const k = root.width / world.size.w
    c.drawImage(this.base, 0, 0)
    c.drawImage(this.dirt, 0, 0)
    // 髒污提示開啟時，剩下的地方在小地圖上閃亮色，小污漬才看得到
    c.fillStyle = Math.floor(now / 400) % 2 ? '#ffd21f' : '#ff7a1a'
    // 剩很多時小地圖本來就看得出來，不必蓋掉原本的底圖
    if (spots.length <= 300) for (const p of spots) c.fillRect(p.x * k - 1.5, p.y * k - 1.5, 3, 3)
    const zw = BALANCE.map.zoneW * k
    const zh = BALANCE.map.zoneH * k
    world.zones.forEach((z, i) => {
      const x = (i % world.town.cols) * zw
      const y = Math.floor(i / world.town.cols) * zh
      c.strokeStyle = z.done ? '#fff2a0' : 'rgba(74,63,60,.55)'
      c.lineWidth = z.done ? 2.5 : 1
      c.strokeRect(x + 1, y + 1, zw - 2, zh - 2)
    })
    c.strokeStyle = '#ffffff'
    c.lineWidth = 1.5
    c.strokeRect(view.x * k, view.y * k, view.w * k, view.h * k)
    for (const [slot, p] of players) {
      c.beginPath()
      c.arc(p.view.x * k, p.view.y * k, 4.5, 0, Math.PI * 2)
      c.fillStyle = HEROES[slot].css
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1.5
      c.stroke()
    }
  }

  private sampleDirt(world: World) {
    const {width, height} = this.dirt
    const c = this.dirt.getContext('2d')!
    const image = c.createImageData(width, height)
    const step = world.size.w / width / BALANCE.map.cell
    for (let y = 0, o = 0; y < height; y++)
      for (let x = 0; x < width; x++, o += 4) {
        const at = world.locate(Math.floor((x + 0.5) * step), Math.floor((y + 0.5) * step))
        const level = at ? at.zone.level[at.index] : 0
        if (!at || level < 25) continue
        const tough = at.zone.tough[at.index]
        image.data[o] = tough ? 92 : 98
        image.data[o + 1] = tough ? 58 : 72
        image.data[o + 2] = tough ? 116 : 48
        image.data[o + 3] = 90 + level * 0.5
      }
    c.putImageData(image, 0, 0)
  }
}
