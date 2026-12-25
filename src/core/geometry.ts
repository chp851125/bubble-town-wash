export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Point {
  x: number
  y: number
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

/** 固定雜湊亂數 0..1。只用整數運算，確保每台電腦算出同一張污垢圖。 */
export function hash(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** 平滑雜訊 0..1。 */
export function noise(x: number, y: number, scale: number, seed = 0): number {
  const gx = Math.floor(x / scale)
  const gy = Math.floor(y / scale)
  const fx = x / scale - gx
  const fy = y / scale - gy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const top = hash(gx, gy, seed) * (1 - u) + hash(gx + 1, gy, seed) * u
  const bottom = hash(gx, gy + 1, seed) * (1 - u) + hash(gx + 1, gy + 1, seed) * u
  return top * (1 - v) + bottom * v
}

export function distToSegment(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0
  const dy = y1 - y0
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : clamp(((px - x0) * dx + (py - y0) * dy) / len2, 0, 1)
  const ex = px - (x0 + t * dx)
  const ey = py - (y0 + t * dy)
  return Math.sqrt(ex * ex + ey * ey)
}
