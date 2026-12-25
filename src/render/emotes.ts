import {LINE, Pen, type Ctx} from './pen'

export const EMOTES = ['開心', '大笑', '愛心', '驚訝', '快來幫忙', '太棒了'] as const
export const EMOTE_SIZE = 64

/** 對話泡泡加上圖案，尖角在正下方。 */
export function drawEmote(c: Ctx, index: number) {
  const p = new Pen(c)
  c.beginPath()
  c.roundRect(5, 4, 54, 46, 16)
  p.paint('#fffdf6', 4)
  c.beginPath()
  c.moveTo(25, 48)
  c.lineTo(32, 60)
  c.lineTo(39, 48)
  p.paint('#fffdf6', 4)
  p.rr(24, 43, 16, 6, 0, '#fffdf6', 0)

  const face = () => p.el(32, 27, 17, 17, '#ffd76b', 3)
  if (index === 0 || index === 1 || index === 3) face()
  if (index === 0) {
    for (const x of [26, 38]) p.el(x, 24, 2.4, 3.2, LINE, 0)
    p.arc(32, 27, 8, 0.35, Math.PI - 0.35, LINE, 2.6)
  } else if (index === 1) {
    for (const x of [25.5, 38.5]) p.stroke([x - 3.5, 25, x, 21, x + 3.5, 25], LINE, 2.6)
    c.beginPath()
    c.arc(32, 29, 8.5, 0, Math.PI)
    c.closePath()
    p.paint('#b5473d', 2.5)
  } else if (index === 2) {
    c.beginPath()
    c.moveTo(32, 43)
    c.bezierCurveTo(8, 28, 16, 9, 32, 19)
    c.bezierCurveTo(48, 9, 56, 28, 32, 43)
    p.paint('#e0566f', 3, [14, 12, 36, 30])
  } else if (index === 3) {
    for (const x of [26, 38]) p.el(x, 23, 2.8, 3.6, LINE, 0)
    p.el(32, 34, 4, 5, '#b5473d', 2.5)
  } else if (index === 4) {
    p.poly([27, 10, 37, 10, 34.5, 31, 29.5, 31], '#d4553f', 3)
    p.el(32, 39, 4, 4, '#d4553f', 3)
  } else {
    const pts: number[] = []
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 8 : 18
      const a = -Math.PI / 2 + (k * Math.PI) / 5
      pts.push(32 + Math.cos(a) * r, 28 + Math.sin(a) * r)
    }
    p.poly(pts, '#f2bd3a', 3)
  }
}
