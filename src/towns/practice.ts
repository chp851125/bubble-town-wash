import type {TownDef} from '../core/town'

/** 練習小院：開發與單元測試用的單一分區。 */
export const PRACTICE: TownDef = {
  id: 'practice',
  name: '練習小院',
  cols: 1,
  rows: 1,
  zoneNames: ['練習小院'],
  spawn: {x: 480, y: 470},
  seed: 7,
  items: [
    {k: 'road', x: 0, y: 500, w: 1280, h: 150},
    {k: 'house', x: 90, y: 110, w: 300, h: 270, c: 0},
    {k: 'house', x: 860, y: 100, w: 280, h: 250, c: 1},
    {k: 'tree', x: 420, y: 150, w: 110, h: 140},
    {k: 'tree', x: 740, y: 180, w: 100, h: 130},
    {k: 'fountain', x: 560, y: 270, w: 180, h: 150},
    {k: 'sign', x: 420, y: 390, w: 110, h: 90, t: '花花麵包'},
    {k: 'car', x: 880, y: 520, w: 170, h: 100, c: 0},
    {k: 'flowers', x: 60, y: 680, w: 1100, h: 200}
  ],
  tough: [
    {x: 740, y: 570, r: 38},
    {x: 300, y: 200, r: 28}
  ]
}
