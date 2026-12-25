import type {Rect} from './geometry'

/** 表面種類，0 代表不會髒。 */
export const Surface = {None: 0, Road: 1, Wall: 2, Roof: 3, Vehicle: 4, Fountain: 5, Sign: 6} as const
export type SurfaceId = (typeof Surface)[keyof typeof Surface]

export type ItemKind = 'road' | 'plaza' | 'house' | 'car' | 'fountain' | 'sign' | 'tree' | 'flowers'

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
}

interface ItemRule {
  /** 地面類先畫、不擋路 */
  ground?: boolean
  solid?: (i: Item) => Rect
  dirt?: (i: Item) => DirtShape[]
}

/** 房子的屋頂佔總高的比例 */
export const ROOF_RATIO = 0.66

const inset = (i: Rect, l: number, t = l, r = l, b = t): Rect => ({x: i.x + l, y: i.y + t, w: i.w - l - r, h: i.h - t - b})
const full = (s: SurfaceId, ellipse = false) => (i: Item): DirtShape[] => [{...inset(i, 0), s, ellipse}]

export const ITEM_RULES: Record<ItemKind, ItemRule> = {
  road: {ground: true, dirt: full(Surface.Road)},
  plaza: {ground: true, dirt: full(Surface.Road)},
  flowers: {ground: true},
  house: {
    solid: i => inset(i, 6, 24, 6, 4),
    dirt: i => {
      const roof = i.h * ROOF_RATIO
      return [
        {x: i.x + 12, y: i.y + roof - 8, w: i.w - 24, h: i.h - roof + 6, s: Surface.Wall},
        {x: i.x + 4, y: i.y + 4, w: i.w - 8, h: roof - 8, s: Surface.Roof}
      ]
    }
  },
  car: {solid: i => inset(i, 4, 20, 4, 6), dirt: i => [{...inset(i, 6, 6, 6, 12), s: Surface.Vehicle}]},
  fountain: {solid: i => inset(i, 8, i.h * 0.4, 8, 6), dirt: i => [{...inset(i, 4, i.h * 0.34, 4, 4), s: Surface.Fountain, ellipse: true}]},
  sign: {solid: i => inset(i, 10, i.h * 0.6, 10, 2), dirt: i => [{x: i.x + 3, y: i.y + 3, w: i.w - 6, h: i.h * 0.52, s: Surface.Sign}]},
  tree: {solid: i => inset(i, i.w * 0.22, i.h * 0.45, i.w * 0.22, 4), dirt: full(Surface.None, true)}
}
