import type {TownDef} from '../core/town'

/** 練習小院：開發與單元測試用的單一分區。 */
export const PRACTICE: TownDef = {
  id: 'practice',
  name: '練習小院',
  theme: 'flower',
  scale: 1,
  cols: 1,
  rows: 1,
  zoneNames: ['練習小院'],
  spawn: {x: 480, y: 540},
  seed: 7,
  items: [
    {k: 'road', x: 0, y: 500, w: 1280, h: 190},
    {k: 'path', x: 210, y: 372, w: 60, h: 136},
    {k: 'path', x: 960, y: 362, w: 60, h: 146},
    {k: 'plaza', x: 500, y: 250, w: 300, h: 230},
    {k: 'house', x: 90, y: 100, w: 300, h: 280, c: 0},
    {k: 'shop', x: 850, y: 90, w: 290, h: 280, c: 1, t: '花花麵包坊'},
    {k: 'flowers', x: 96, y: 384, w: 108, h: 36},
    {k: 'flowers', x: 276, y: 384, w: 108, h: 36},
    {k: 'fence', x: 60, y: 432, w: 150, h: 44},
    {k: 'fence', x: 270, y: 432, w: 150, h: 44},
    {k: 'mailbox', x: 284, y: 420, w: 34, h: 58},
    {k: 'tree', x: 410, y: 120, w: 120, h: 160},
    {k: 'tree', x: 730, y: 90, w: 110, h: 150, c: 1},
    {k: 'tree', x: 1150, y: 230, w: 120, h: 160, c: 2},
    {k: 'fountain', x: 555, y: 260, w: 190, h: 170},
    {k: 'bench', x: 440, y: 330, w: 80, h: 46},
    {k: 'lamp', x: 455, y: 370, w: 40, h: 126},
    {k: 'sign', x: 740, y: 390, w: 110, h: 92, t: '歡迎光臨'},
    {k: 'bush', x: 1036, y: 390, w: 90, h: 50},
    {k: 'car', x: 880, y: 540, w: 180, h: 110, c: 0},
    {k: 'pond', x: 160, y: 740, w: 300, h: 160},
    {k: 'flowers', x: 540, y: 730, w: 300, h: 60},
    {k: 'tree', x: 980, y: 720, w: 130, h: 170, c: 1},
    {k: 'bush', x: 860, y: 800, w: 100, h: 54}
  ],
  tough: [
    {x: 740, y: 580, r: 38},
    {x: 300, y: 200, r: 28}
  ]
}
