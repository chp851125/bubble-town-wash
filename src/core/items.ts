import {hash, type Rect} from './geometry'

/** 表面種類，0 代表不會髒。 */
export const Surface = {None: 0, Road: 1, Wall: 2, Roof: 3, Vehicle: 4, Fountain: 5, Sign: 6} as const
export type SurfaceId = (typeof Surface)[keyof typeof Surface]

export type ItemKind =
  | 'road' | 'cross' | 'plaza' | 'path' | 'flowers' | 'pond'
  | 'house' | 'shop' | 'car' | 'fountain' | 'sign'
  | 'stall' | 'laundry' | 'slide' | 'swing' | 'table' | 'veg' | 'clock' | 'busstop' | 'crate' | 'statue' | 'hall'
  | 'sea' | 'pier' | 'boat' | 'lighthouse' | 'container' | 'barrel' | 'palm' | 'fishrack' | 'crane'
  | 'rink' | 'hotspring' | 'pine' | 'snowman' | 'logpile' | 'skirack' | 'campfire'
  | 'tree' | 'bush' | 'fence' | 'lamp' | 'bench' | 'mailbox'

export interface Item extends Rect {
  k: ItemKind
  /** 外觀變化編號 */
  c?: number
  /** 招牌文字 */
  t?: string
}

export interface DirtShape extends Rect {
  s: SurfaceId
  ellipse?: boolean
  /** 梯形屋頂：最上緣左右各內縮的像素 */
  taper?: number
}

interface ItemRule {
  /** 地面類先畫、不擋路 */
  ground?: boolean
  solid?: (i: Item) => Rect
  dirt?: (i: Item) => DirtShape[]
}

/** 房子的屋頂佔總高的比例 */
export const ROOF_RATIO = 0.6
export const ROOF_TAPER = 26

const inset = (i: Rect, l: number, t = l, r = l, b = t): Rect => ({x: i.x + l, y: i.y + t, w: i.w - l - r, h: i.h - t - b})
const full = (s: SurfaceId, ellipse = false) => (i: Item): DirtShape[] => [{...inset(i, 0), s, ellipse}]

export type RoofShape = 'slope' | 'gable' | 'flat' | 'barn'
const SHAPES: RoofShape[] = ['slope', 'slope', 'gable', 'flat', 'barn']

/** 房屋與店面的外形由位置決定；drop 是屋頂比一般房子矮多少。 */
export function houseShape(i: Item): {shape: RoofShape; drop: number} {
  if (i.k === 'hall') return {shape: 'slope', drop: 0}
  const x = Math.round(i.x)
  const y = Math.round(i.y)
  return {shape: SHAPES[Math.floor(hash(x, y, 601) * SHAPES.length)], drop: Math.floor(hash(x, y, 602) * 3) * 12}
}

/** 屋頂由一到兩個梯形組成（由上到下），畫面與污垢共用。 */
export function roofParts(i: Item): (Rect & {taper: number})[] {
  const {shape, drop} = houseShape(i)
  const top = i.y + 14 + drop
  const bottom = i.y + i.h * ROOF_RATIO
  const x = i.x + 4
  const w = i.w - 8
  const H = bottom - top
  if (shape === 'gable') return [{x, y: top, w, h: H, taper: w / 2 - 12}]
  if (shape === 'flat') return [{x: x + 6, y: bottom - H * 0.55, w: w - 12, h: H * 0.55, taper: 0}]
  if (shape === 'barn') {
    const side = w * 0.13
    const upper = H * 0.46
    return [
      {x: x + side, y: top, w: w - side * 2, h: upper, taper: w * 0.2},
      {x, y: top + upper, w, h: H - upper, taper: side}
    ]
  }
  return [{x, y: top, w, h: H, taper: ROOF_TAPER}]
}

/** 房屋類共用：下方牆面加上方屋頂。 */
const building: ItemRule = {
  solid: i => inset(i, 10, 30, 10, 6),
  dirt: i => {
    const roof = i.h * ROOF_RATIO
    return [
      {x: i.x + 16, y: i.y + roof, w: i.w - 32, h: i.h - roof - 8, s: Surface.Wall},
      ...roofParts(i).map(r => ({...r, s: Surface.Roof}))
    ]
  }
}

export const ITEM_RULES: Record<ItemKind, ItemRule> = {
  road: {ground: true, dirt: full(Surface.Road)},
  cross: {ground: true, dirt: full(Surface.Road)},
  plaza: {ground: true, dirt: full(Surface.Road)},
  path: {ground: true, dirt: full(Surface.Road)},
  flowers: {ground: true, dirt: full(Surface.None)},
  pond: {ground: true, solid: i => inset(i, i.w * 0.14, i.h * 0.16), dirt: full(Surface.None, true)},
  house: building,
  shop: building,
  car: {solid: i => inset(i, 4, 24, 4, 8), dirt: i => [{...inset(i, 6, 8, 6, 14), s: Surface.Vehicle}]},
  fountain: {solid: i => inset(i, 10, i.h * 0.42, 10, 8), dirt: i => [{...inset(i, 4, i.h * 0.38, 4, 4), s: Surface.Fountain, ellipse: true}]},
  sign: {solid: i => inset(i, 10, i.h * 0.62, 10, 4), dirt: i => [{x: i.x + 3, y: i.y + 3, w: i.w - 6, h: i.h * 0.52, s: Surface.Sign}]},
  tree: {solid: i => inset(i, i.w * 0.24, i.h * 0.5, i.w * 0.24, 6), dirt: full(Surface.None, true)},
  bush: {solid: i => inset(i, 6, i.h * 0.45, 6, 4), dirt: full(Surface.None, true)},
  fence: {solid: i => inset(i, 0, i.h * 0.6, 0, 2), dirt: full(Surface.None)},
  lamp: {solid: i => ({x: i.x + i.w / 2 - 7, y: i.y + i.h - 14, w: 14, h: 12})},
  bench: {solid: i => inset(i, 2, i.h * 0.5, 2, 4), dirt: full(Surface.None)},
  mailbox: {solid: i => inset(i, 4, i.h * 0.6, 4, 2), dirt: full(Surface.None)},
  hall: building,
  clock: {solid: i => inset(i, 8, i.h * 0.6, 8, 6), dirt: i => [{...inset(i, 12, 46, 12, 10), s: Surface.Wall}]},
  statue: {solid: i => inset(i, 6, i.h * 0.6, 6, 4), dirt: i => [{...inset(i, 12, 8, 12, 8), s: Surface.Fountain}]},
  busstop: {solid: i => inset(i, 4, i.h * 0.5, 4, 6), dirt: i => [{x: i.x + 4, y: i.y + 4, w: i.w - 8, h: i.h * 0.32, s: Surface.Sign}]},
  stall: {solid: i => inset(i, 6, i.h * 0.45, 6, 4), dirt: i => [{x: i.x + 4, y: i.y + 4, w: i.w - 8, h: i.h * 0.42, s: Surface.Sign}, {x: i.x + 8, y: i.y + i.h * 0.46, w: i.w - 16, h: i.h * 0.48, s: Surface.None}]},
  laundry: {solid: i => inset(i, 0, i.h * 0.7, 0, 2), dirt: full(Surface.None)},
  slide: {solid: i => inset(i, 6, i.h * 0.5, 6, 4), dirt: full(Surface.None)},
  swing: {solid: i => inset(i, 4, i.h * 0.6, 4, 4), dirt: full(Surface.None)},
  table: {solid: i => inset(i, 16, i.h * 0.5, 16, 6), dirt: full(Surface.None, true)},
  veg: {ground: true, dirt: full(Surface.None)},
  crate: {solid: i => inset(i, 2, i.h * 0.4, 2, 2), dirt: full(Surface.None)},
  sea: {ground: true, solid: i => inset(i, 0)},
  pier: {ground: true, dirt: full(Surface.Road)},
  boat: {solid: i => inset(i, 8, i.h * 0.5, 8, 8), dirt: i => [{x: i.x + 12, y: i.y + i.h * 0.5, w: i.w - 24, h: i.h * 0.36, s: Surface.Vehicle}]},
  lighthouse: {solid: i => inset(i, 6, i.h * 0.7, 6, 6), dirt: i => [{x: i.x + 26, y: i.y + 92, w: i.w - 52, h: i.h - 112, s: Surface.Wall}]},
  container: {solid: i => inset(i, 4, i.h * 0.35, 4, 4), dirt: i => [{...inset(i, 6, 8, 6, 8), s: Surface.Vehicle}]},
  crane: {solid: i => inset(i, i.w * 0.2, i.h * 0.82, i.w * 0.2, 4), dirt: i => [{x: i.x + i.w * 0.2, y: i.y + i.h * 0.78, w: i.w * 0.6, h: i.h * 0.18, s: Surface.Vehicle}]},
  barrel: {solid: i => inset(i, 4, i.h * 0.5, 4, 2), dirt: full(Surface.None)},
  palm: {solid: i => inset(i, i.w * 0.36, i.h * 0.75, i.w * 0.36, 4), dirt: i => [{x: i.x + i.w * 0.1, y: i.y + 6, w: i.w * 0.8, h: i.h * 0.5, s: Surface.None, ellipse: true}]},
  fishrack: {solid: i => inset(i, 4, i.h * 0.6, 4, 4), dirt: full(Surface.None)},
  rink: {ground: true, dirt: full(Surface.Road)},
  hotspring: {ground: true, solid: i => inset(i, i.w * 0.12, i.h * 0.14), dirt: full(Surface.None, true)},
  pine: {solid: i => inset(i, i.w * 0.25, i.h * 0.62, i.w * 0.25, 6), dirt: i => [{...inset(i, i.w * 0.14, 6), s: Surface.None, ellipse: true}]},
  snowman: {solid: i => inset(i, 8, i.h * 0.55, 8, 4), dirt: full(Surface.None, true)},
  logpile: {solid: i => inset(i, 2, i.h * 0.4, 2, 4), dirt: full(Surface.None)},
  skirack: {solid: i => inset(i, 2, i.h * 0.7, 2, 4), dirt: full(Surface.None)},
  campfire: {solid: i => inset(i, 8, i.h * 0.4, 8, 6), dirt: full(Surface.None, true)}
}
