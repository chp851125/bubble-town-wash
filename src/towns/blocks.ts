import type {Rect} from '../core/geometry'
import type {TownBuilder} from './builder'

/** 可重複使用的街區樣式。每個函式把一塊長方形街區填滿。 */
type Fill = (b: TownBuilder, r: Rect) => void

const lane = (b: TownBuilder, r: Rect, y: number, h = 64) => b.ground('path', r.x - 16, y, r.w + 32, h, true)

/** 住宅：兩排房屋夾一條巷子。 */
export const homes: Fill = (b, r) => {
  const row = (r.h - 76) / 2
  b.houseRow({x: r.x, y: r.y, w: r.w, h: row})
  lane(b, r, r.y + row + 6)
  b.line('laundry', r.x + 60, r.y + row - 2, 1, 1)
  b.houseRow({x: r.x, y: r.y + row + 82, w: r.w, h: r.h - row - 82})
}

/** 商店街：兩排店面，中間是鋪磚的購物街。 */
export const shops =
  (top: string[], bottom: string[]): Fill =>
  (b, r) => {
    b.ground('plaza', r.x - 6, r.y, r.w + 12, r.h, true)
    b.shopRow({x: r.x + 10, y: r.y + 4, w: r.w - 20, h: 270}, top)
    b.line('table', r.x + 40, r.y + 290, Math.floor(r.w / 190), 190)
    b.line('lamp', r.x + 145, r.y + 272, Math.floor(r.w / 380), 380)
    b.shopRow({x: r.x + 10, y: r.y + r.h - 370, w: r.w - 20, h: 270}, bottom)
    b.line('stall', r.x + 24, r.y + r.h - 96, Math.floor(r.w / 260), 260, {h: 92, w: 130})
    b.line('bench', r.x + 180, r.y + r.h - 60, Math.floor(r.w / 260), 260)
  }

/** 市集：成排的攤位。 */
export const market =
  (title: string): Fill =>
  (b, r) => {
    b.ground('plaza', r.x - 6, r.y, r.w + 12, r.h, true)
    b.put('sign', r.x + r.w / 2 - 130, r.y + 6, 260, 130, {t: title, c: 1})
    const cols = Math.floor((r.w - 20) / 165)
    for (let row = 0; row * 186 < r.h - 270; row++)
      for (let k = 0; k < cols; k++) {
        const x = r.x + 20 + k * 165 + (row % 2) * 18
        if (x + 130 > r.x + r.w) continue
        if (b.rnd() < 0.8) b.tryPut('stall', x, r.y + 150 + row * 186, {c: b.int(0, 3)}, 0, true)
        else b.tryPut('table', x + 14, r.y + 152 + row * 186, {c: b.int(0, 3)}, 0, true)
        if (b.rnd() < 0.5) b.tryPut('crate', x + 34, r.y + 270 + row * 186, {c: b.int(0, 3)}, 0, true)
      }
    b.line('lamp', r.x + 6, r.y + 10, 2, r.w - 52)
  }

/** 公園：噴水池廣場、水池、步道與花圃。 */
export const park: Fill = (b, r) => {
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  b.ground('path', r.x - 16, cy - 32, r.w + 32, 64, true)
  b.ground('path', cx - 32, r.y - 16, 64, r.h + 32, true)
  b.ground('plaza', cx - 210, cy - 170, 420, 340, true)
  b.put('fountain', cx - 130, cy - 130, 260, 230)
  for (const [dx, dy] of [[-198, -150], [118, -150], [-198, 100], [118, 100]]) b.tryPut('bench', cx + dx, cy + dy, {}, 0, true)
  for (const [dx, dy] of [[-205, -60], [168, -60]]) b.tryPut('lamp', cx + dx, cy + dy, {}, 0, true)
  if (r.w > 900) b.tryPut('pond', r.x + 16, r.y + 20, {w: Math.min(360, r.w / 2 - 250), h: 230}, 0)
  for (const x of [cx - 230, cx + 50]) {
    b.tryPut('flowers', x, r.y + 30, {w: 180, h: 62}, 0)
    b.tryPut('flowers', x, r.y + r.h - 92, {w: 180, h: 62}, 0)
  }
}

/** 遊樂場。 */
export const playground: Fill = (b, r) => {
  const cx = r.x + r.w / 2
  b.ground('plaza', cx - 330, r.y + 130, 660, r.h - 240, true)
  b.ground('path', cx - 32, r.y + r.h - 112, 64, 130, true)
  b.ground('path', r.x - 16, r.y + r.h * 0.5, cx - 330 - r.x + 22, 60, true)
  b.put('slide', cx - 290, r.y + 170, 190, 150)
  b.put('swing', cx - 40, r.y + 170, 170, 120)
  b.put('slide', cx + 160, r.y + 190, 150, 130)
  b.put('swing', cx - 280, r.y + 400, 180, 124)
  b.put('statue', cx - 34, r.y + 360, 80, 150)
  b.line('bench', cx + 80, r.y + 420, 2, 110)
  b.line('table', cx - 60, r.y + r.h - 240, 3, 120)
  b.put('sign', cx - 110, r.y + 6, 220, 116, {t: '兒童遊樂場', c: 3})
}

/** 大型公共建築加前庭廣場。 */
export const landmark =
  (title: string, extra: 'clock' | 'statue' = 'statue'): Fill =>
  (b, r) => {
    const cx = r.x + r.w / 2
    const w = Math.min(r.w - 60, 860)
    b.ground('plaza', r.x - 6, r.y + 330, r.w + 12, r.h - 330, true)
    b.put('hall', cx - w / 2, r.y + 10, w, 350, {t: title, c: 0})
    if (extra === 'clock') b.put('clock', cx - 65, r.y + 420, 130, 300)
    else b.put('fountain', cx - 120, r.y + 440, 240, 210)
    for (const s of [-1, 1]) {
      b.tryPut('statue', cx + s * 230 - 40, r.y + 440, {}, 0, true)
      b.tryPut('bench', cx + s * 230 - 40, r.y + 620, {}, 0, true)
      b.tryPut('lamp', cx + s * 330 - 20, r.y + 440, {}, 0, true)
      b.tree(cx + s * 400 - 60, r.y + 560, 0, true)
      b.tree(cx + s * 400 - 60, r.y + 390, 0, true)
    }
    b.line('flowers', r.x + 20, r.y + r.h - 70, Math.floor(r.w / 240), 240, {w: 180, h: 48})
  }

/** 停車場加一排店。 */
export const parking =
  (names: string[]): Fill =>
  (b, r) => {
    b.ground('plaza', r.x - 6, r.y, r.w + 12, r.h, true)
    b.shopRow({x: r.x + 10, y: r.y + 4, w: r.w - 20, h: 270}, names)
    for (let row = 0; row < 3; row++)
      for (let k = 0; k * 225 < r.w - 200; k++) if (b.rnd() > 0.2) b.tryPut('car', r.x + 24 + k * 225, r.y + 330 + row * 160, {c: b.int(0, 4)}, 0, true)
    b.tryPut('busstop', r.x + r.w - 210, r.y + r.h - 130, {w: 200, h: 124}, 0, true)
  }

/** 菜園農舍：上排房屋，下方是菜圃。 */
export const farm: Fill = (b, r) => {
  b.houseRow({x: r.x, y: r.y, w: r.w, h: 380})
  lane(b, r, r.y + 388)
  const cols = Math.floor(r.w / 250)
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < cols; k++) {
      const x = r.x + 10 + k * 250
      const y = r.y + 474 + row * 124
      if (b.rnd() < 0.75) b.tryPut('veg', x, y, {w: 200, h: 92}, 0)
      else b.tryPut('laundry', x + 20, y, {w: 160, h: 78}, 0)
    }
}

/** 臨海步道：棧橋伸進海裡，兩側停船。 */
export const seafront =
  (title: string): Fill =>
  (b, r) => {
    b.ground('plaza', r.x - 6, r.y, r.w + 12, 190, true)
    b.put('sign', r.x + 30, r.y + 26, 220, 126, {t: title, c: 2})
    b.line('stall', r.x + 280, r.y + 24, Math.floor((r.w - 300) / 330), 330)
    b.line('lamp', r.x + 440, r.y + 20, Math.floor((r.w - 460) / 330) + 1, 330)
    b.line('barrel', r.x + 490, r.y + 80, Math.floor((r.w - 500) / 330) + 1, 330)

    const [left, right] = b.edges(r)
    const top = r.y + 196
    const bottom = r.y + r.h + 40
    const pierW = 116
    const n = Math.max(1, Math.round(r.w / 620))
    let from = left
    for (let k = 0; k < n; k++) {
      const px = left + ((right - left) * (k + 0.5)) / n - pierW / 2
      b.ground('sea', from, top, px - from, bottom - top, true)
      b.ground('sea', px, bottom - 70, pierW, 70, true)
      b.ground('pier', px, top - 30, pierW, bottom - 70 - top + 30, true)
      for (let y = top + 24; y < bottom - 220; y += 186)
        for (const x of [px - 194, px + pierW + 14]) if (x > left && x + 180 < right && b.rnd() < 0.85) b.tryPut('boat', x, y, {c: b.int(0, 4)}, 0, true)
      b.tryPut('barrel', px + 8, top + 200, {}, 0, true)
      from = px + pierW
    }
    b.ground('sea', from, top, right - from, bottom - top, true)
  }

/** 貨櫃場與吊臂。 */
export const cargo: Fill = (b, r) => {
  b.ground('plaza', r.x - 6, r.y, r.w + 12, r.h, true)
  b.put('hall', r.x + 20, r.y + 6, Math.min(r.w - 40, 620), 330, {t: '海港倉庫', c: 1})
  if (r.w > 900) b.put('crane', r.x + r.w - 260, r.y + 20, 240, 400)
  for (let row = 0; row < 3; row++)
    for (let k = 0; k * 262 < r.w - 250; k++)
      if (b.rnd() < 0.82) b.tryPut('container', r.x + 16 + k * 262, r.y + 440 + row * 134, {c: b.int(0, 4)}, 0, true)
      else b.line('barrel', r.x + 40 + k * 262, r.y + 470 + row * 134, 3, 52)
}

/** 燈塔廣場。 */
export const lighthousePark: Fill = (b, r) => {
  const cx = r.x + r.w / 2
  b.ground('plaza', cx - 270, r.y + 40, 540, r.h - 60, true)
  b.ground('path', r.x - 16, r.y + r.h * 0.6, r.w + 32, 64, true)
  b.put('lighthouse', cx - 95, r.y + 60, 190, 430)
  for (const s of [-1, 1]) {
    b.tryPut('bench', cx + s * 180 - 40, r.y + 300, {}, 0, true)
    b.tryPut('lamp', cx + s * 230 - 20, r.y + 380, {}, 0, true)
    b.tryPut('table', cx + s * 170 - 50, r.y + 610, {c: b.int(0, 3)}, 0, true)
  }
  b.put('sign', cx - 105, r.y + 600, 210, 120, {t: '海角燈塔', c: 2})
}

/** 滑冰場。 */
export const iceRink: Fill = (b, r) => {
  const w = Math.min(r.w - 60, 900)
  const x = r.x + (r.w - w) / 2
  b.ground('rink', x, r.y + 150, w, r.h - 280, true)
  b.ground('path', r.x - 16, r.y + r.h - 116, r.w + 32, 64, true)
  b.put('sign', x + w / 2 - 110, r.y + 14, 220, 122, {t: '星空滑冰場', c: 2})
  b.line('skirack', x + 40, r.y + 40, 3, 116)
  b.line('bench', x + w - 340, r.y + 80, 3, 104)
  b.tryPut('snowman', x + w / 2 - 42, r.y + 350, {}, 0, true)
}

/** 溫泉旅館。 */
export const onsen: Fill = (b, r) => {
  const w = Math.min(r.w - 60, 720)
  const cx = r.x + r.w / 2
  b.ground('plaza', r.x - 6, r.y + 330, r.w + 12, r.h - 330, true)
  b.put('hall', cx - w / 2, r.y + 10, w, 340, {t: '溫泉旅館', c: 3})
  const n = Math.max(2, Math.floor(r.w / 400))
  for (let k = 0; k < n; k++) b.tryPut('hotspring', r.x + (r.w * (k + 0.5)) / n - 150, r.y + 430, {w: 300, h: 210}, 0, true)
  b.line('lamp', r.x + 30, r.y + 640, n + 1, (r.w - 100) / n)
  b.line('bench', r.x + 110, r.y + 730, n, (r.w - 100) / n)
}

/** 伐木場：木屋、木堆與營火。 */
export const lumberyard: Fill = (b, r) => {
  b.houseRow({x: r.x, y: r.y, w: r.w, h: 370})
  b.ground('plaza', r.x - 6, r.y + 384, r.w + 12, r.h - 390, true)
  for (let row = 0; row < 3; row++)
    for (let k = 0; k * 200 < r.w - 180; k++) {
      const kind = b.pick(['logpile', 'logpile', 'logpile', 'campfire', 'skirack', 'snowman'] as const)
      b.tryPut(kind, r.x + 30 + k * 200 + (row % 2) * 40, r.y + 420 + row * 142, {}, 0, true)
    }
}
