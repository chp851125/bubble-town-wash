import {hash} from '../core/geometry'

export const LINE = '#5a4a48'
export const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif'
const TAU = Math.PI * 2

export type Ctx = CanvasRenderingContext2D
type Box = [x: number, y: number, w: number, h: number]

const toRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** 兩色混合，k 為第二色的比例。 */
export function mix(a: string, b: string, k: number): string {
  const x = toRgb(a)
  const y = toRgb(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
const SUN = '#fff6d8'
const SHADE = '#35437a'

/** 日系動畫背景風的畫筆：左上暖光、右下冷影，描邊用同色系深色細線。 */
export class Pen {
  constructor(
    readonly c: Ctx,
    /** 雪山村的物件會多畫一層積雪 */
    readonly snowy = false,
    /** 城鎮主題決定房屋與植栽的配色 */
    readonly theme: 'flower' | 'harbor' | 'snow' = snowy ? 'snow' : 'flower'
  ) {
    c.lineJoin = c.lineCap = 'round'
  }

  /** line 為 0 時不描邊；有給範圍時才加上光影漸層。 */
  paint(fill: string, line = 3.5, box?: Box) {
    const {c} = this
    const solid = fill[0] === '#' && fill.length === 7
    if (solid && box && box[2] * box[3] > 120) {
      const [x, y, w, h] = box
      const g = c.createLinearGradient(x, y, x + w * 0.45, y + h)
      g.addColorStop(0, mix(fill, SUN, 0.26))
      g.addColorStop(0.5, fill)
      g.addColorStop(1, mix(fill, SHADE, 0.2))
      c.fillStyle = g
    } else c.fillStyle = fill
    c.fill()
    if (line > 0) {
      c.strokeStyle = solid ? mix(fill, '#33263c', 0.55) : LINE
      c.lineWidth = Math.max(1, line * 0.42)
      c.stroke()
    }
  }

  rr(x: number, y: number, w: number, h: number, r: number | number[], fill: string, line?: number) {
    this.c.beginPath()
    this.c.roundRect(x, y, w, h, r)
    this.paint(fill, line, line === 0 ? undefined : [x, y, w, h])
  }

  el(x: number, y: number, rx: number, ry: number, fill: string, line?: number) {
    this.c.beginPath()
    this.c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU)
    this.paint(fill, line, line === 0 ? undefined : [x - rx, y - ry, rx * 2, ry * 2])
  }

  poly(points: number[], fill: string, line?: number) {
    this.c.beginPath()
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]
      const y = points[i + 1]
      this.c.lineTo(x, y)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
    this.c.closePath()
    this.paint(fill, line, line === 0 ? undefined : [x0, y0, x1 - x0, y1 - y0])
  }

  /** 枝葉團：先鋪暗部，再由下往上疊出受光的葉片。 */
  foliage(circles: [number, number, number][], fill: string) {
    const {c} = this
    const minX = Math.min(...circles.map(k => k[0] - k[2]))
    const maxX = Math.max(...circles.map(k => k[0] + k[2]))
    const minY = Math.min(...circles.map(k => k[1] - k[2]))
    const maxY = Math.max(...circles.map(k => k[1] + k[2]))
    const dark = mix(fill, '#1f3355', 0.42)
    c.fillStyle = dark
    for (const [x, y, r] of circles) {
      c.beginPath()
      c.arc(x, y, r * 0.94, 0, TAU)
      c.fill()
    }
    const leaf = Math.min(6.5, Math.max(2.2, (maxX - minX) / 15))
    for (let layer = 0; layer < 4; layer++)
      circles.forEach(([x, y, r], n) => {
        const count = Math.ceil((r * r) / (leaf * leaf) / 1.5)
        for (let k = 0; k < count; k++) {
          const a = this.rnd(k + layer * 97, x + n * 13, 61) * TAU
          const d = Math.sqrt(this.rnd(k + layer * 53, y + n * 7, 62)) * r * (1 - layer * 0.08)
          const lx = x + Math.cos(a) * d - layer * r * 0.07
          const ly = y + Math.sin(a) * d - layer * r * 0.09
          const light = 1 - ((lx - minX) / (maxX - minX) + (ly - minY) / (maxY - minY)) / 2
          if (layer && light < 0.22 + layer * 0.12) continue
          c.beginPath()
          c.ellipse(lx, ly, leaf, leaf * 0.62, a, 0, TAU)
          c.fillStyle = layer === 0 ? mix(dark, fill, 0.45) : layer === 1 ? fill : mix(fill, '#fff3a8', layer === 2 ? 0.24 : 0.46)
          c.fill()
        }
      })
  }

  /** 柔邊的冷色落地陰影，偏向右下。 */
  shadow(x: number, y: number, rx: number, ry: number) {
    const {c} = this
    c.save()
    c.translate(x + rx * 0.08 + 3, y + 2)
    c.scale(1, (ry * 1.35) / (rx * 1.12))
    const g = c.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx * 1.12)
    g.addColorStop(0, 'rgba(30,40,80,.42)')
    g.addColorStop(1, 'rgba(30,40,80,0)')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, rx * 1.12, 0, TAU)
    c.fill()
    c.restore()
  }

  /** 邊緣淡出的色塊，用來做地面的深淺變化。 */
  glow(x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
    const {c} = this
    c.save()
    c.translate(x, y)
    c.scale(1, ry / rx)
    c.globalAlpha = alpha
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(-rx, -rx, rx * 2, rx * 2)
    c.restore()
  }

  stroke(points: number[], color = LINE, width = 3) {
    const {c} = this
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.strokeStyle = color
    c.lineWidth = color === LINE ? Math.max(1, width * 0.5) : width
    c.stroke()
  }

  text(t: string, x: number, y: number, size: number, maxWidth?: number, color = LINE) {
    const {c} = this
    c.font = `bold ${size}px ${FONT}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(t, x, y, maxWidth)
  }

  flower(x: number, y: number, color: string, scale = 1) {
    const {c} = this
    for (let k = 0; k < 5; k++) {
      c.beginPath()
      c.arc(x + Math.cos((k * TAU) / 5) * 5 * scale, y + Math.sin((k * TAU) / 5) * 5 * scale, 4 * scale, 0, TAU)
      c.fillStyle = color
      c.fill()
    }
    this.el(x, y, 3 * scale, 3 * scale, '#ffb93d', 0)
  }

  /** 把後續繪圖限制在剛剛畫的形狀內。 */
  clip(draw: () => void) {
    this.c.save()
    this.c.clip()
    draw()
    this.c.restore()
  }

  outline(x: number, y: number, w: number, h: number, r: number | number[], color: string, width: number) {
    const {c} = this
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  arc(x: number, y: number, r: number, from: number, to: number, color = LINE, width = 2.5) {
    const {c} = this
    c.beginPath()
    c.arc(x, y, r, from, to)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  curve(x0: number, y0: number, mx: number, my: number, x1: number, y1: number, color = LINE, width = 3) {
    const {c} = this
    c.beginPath()
    c.moveTo(x0, y0)
    c.quadraticCurveTo(mx, my, x1, y1)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }

  /** 以位置決定的固定亂數，同一物件每次畫出來都一樣。 */
  rnd(x: number, y: number, seed = 0) {
    return hash(Math.round(x), Math.round(y), seed)
  }
}
