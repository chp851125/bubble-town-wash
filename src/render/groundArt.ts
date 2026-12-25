import type {Rect} from '../core/geometry'
import type {Theme} from '../core/town'
import type {Pen} from './pen'

const GROUND: Record<Theme, {base: string; patch: string; dark: string}> = {
  flower: {base: '#8fbb60', patch: '#a9cc70', dark: '#5f9145'},
  harbor: {base: '#dfc997', patch: '#ecdcb2', dark: '#b89f6c'},
  snow: {base: '#e4edf5', patch: '#f9fbfb', dark: '#aac0d6'}
}

/** 地面底圖：大片色塊、草叢、小花與石頭，避免空蕩蕩的單色背景。 */
export function drawGround(p: Pen, theme: Theme, r: Rect) {
  const g = GROUND[theme]
  p.rr(r.x, r.y, r.w, r.h, 0, g.base, 0)
  const scatter = (size: number, seed: number, draw: (x: number, y: number, v: number) => void) => {
    for (let gy = Math.floor(r.y / size) - 1; gy <= (r.y + r.h) / size + 1; gy++)
      for (let gx = Math.floor(r.x / size) - 1; gx <= (r.x + r.w) / size + 1; gx++)
        draw((gx + p.rnd(gx, gy, seed)) * size, (gy + p.rnd(gx, gy, seed + 1)) * size, p.rnd(gx, gy, seed + 2))
  }
  scatter(150, 31, (x, y, v) => p.glow(x, y, 60 + v * 60, 30 + v * 26, v > 0.35 ? g.patch : g.dark, v > 0.35 ? 0.75 : 0.28))
  // 更大範圍的色調變化，每一帶看起來不一樣
  const tints = {flower: ['#c9d463', '#5c9a63', '#d9c46a', '#7fb87a'], harbor: ['#f0c48e', '#f6e8c4', '#d3c08a', '#e8b6a0'], snow: ['#c4d8ee', '#ffffff', '#d8d2ec', '#cfe6ea']}[theme]
  scatter(520, 35, (x, y, v) => p.glow(x, y, 300 + v * 160, 210 + v * 100, tints[Math.floor(v * 4)], 0.5))
  if (theme === 'flower') {
    // 短草葉：受光與背光交錯，密度夠高才有草地的質感
    scatter(13, 41, (x, y, v) => p.stroke([x, y, x + v * 5 - 2, y - 4 - v * 6], v > 0.55 ? '#b9d67c' : g.dark, 1.2))
    scatter(70, 45, (x, y, v) => {
      for (let k = -3; k <= 3; k++) p.stroke([x + k * 2, y, x + k * (3 + v), y - 12 + Math.abs(k) * 2], k % 2 ? '#c3dc84' : '#578840', 1.5)
    })
    scatter(76, 51, (x, y, v) => {
      if (v < 0.5) for (const [dx, dy] of [[0, 0], [9, 5], [-7, 6]]) p.flower(x + dx, y + dy, ['#ffffff', '#f2a3bb', '#f7d766', '#bda0dd'][Math.floor(v * 8)], 0.5)
      else if (v > 0.88) p.el(x, y, 8, 5.5, '#bdb8ae', 2)
    })
  } else if (theme === 'harbor') {
    scatter(24, 41, (x, y, v) => p.el(x, y, 1.6 + v, 1.4, v > 0.5 ? g.dark : '#ffffff', 0))
    scatter(120, 51, (x, y, v) => {
      if (v < 0.25) {
        p.el(x, y, 9, 7, v < 0.12 ? '#ffb3a0' : '#ffe9d6', 2)
        for (const d of [-4, 0, 4]) p.stroke([x, y + 5, x + d, y - 4], '#d98f78', 1.3)
      } else if (v > 0.75) p.stroke([x - 7, y - 12, x - 2, y, x, y - 15, x + 3, y, x + 8, y - 11], '#8fb56a', 2.4)
      else p.stroke([x - 16, y, x - 6, y - 4, x + 5, y, x + 16, y - 4], g.dark, 1.8)
    })
  } else {
    scatter(62, 41, (x, y, v) => p.arc(x, y, 9 + v * 13, 3.6, 5.8, g.dark, 2.2))
    scatter(110, 51, (x, y, v) => {
      if (v < 0.3) p.el(x, y, 9, 6, '#b9c6da', 2)
      else if (v > 0.7) p.stroke([x - 6, y - 9, x - 2, y, x, y - 13, x + 3, y, x + 7, y - 8], '#8fb8a8', 2.2)
      else for (const d of [0, 11, 22]) p.el(x + d, y + (d % 2 ? 5 : 0), 3, 4, '#d5e4f5', 0)
    })
  }
}
