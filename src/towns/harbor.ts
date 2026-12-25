import {cargo, homes, landmark, lighthousePark, market, park, parking, seafront, shops} from './blocks'
import {TownBuilder} from './builder'

export const HARBOR_TOWN = new TownBuilder({
  id: 'harbor',
  name: '海港小鎮',
  theme: 'harbor',
  seed: 57,
  lanes: [1300, 1080, 1390, 1200],
  trees: ['palm'],
  treeColors: [0],
  fillers: ['bush', 'flowers', 'barrel', 'barrel', 'fishrack', 'crate', 'bench', 'laundry'],
  toughPerZone: 8,
  seafront: true,
  zones: [
    {name: '貝殼住宅', blocks: [homes, homes, homes, shops(['貝殼飾品', '海風咖啡'], ['防曬小舖', '椰子冰店'])]},
    {name: '海鮮市場', lane: 'walk', blocks: [market('海鮮市場'), shops(['阿海魚舖', '炸蝦飯館', '海帶專賣'], ['釣具行', '章魚燒', '老船長餐館']), homes, market('漁獲拍賣')]},
    {name: '貨櫃碼頭', blocks: [cargo, homes, cargo, parking(['輪胎行', '船舶五金'])]},
    {name: '海角燈塔', blocks: [homes, lighthousePark, homes, park]},
    {name: '漁人碼頭', blocks: [homes, homes, seafront('漁人碼頭'), seafront('渡船口')]},
    {name: '棕櫚海灘', blocks: [park, homes, seafront('棕櫚海灘'), seafront('夕陽棧橋')]},
    {name: '港務局', blocks: [landmark('港務局', 'clock'), homes, seafront('港務碼頭'), seafront('遊艇碼頭')]},
    {name: '船塢街', lane: 'walk', blocks: [shops(['船帆工坊', '繩結教室', '木桶酒館'], ['羅盤修理', '海圖書店']), cargo, seafront('修船塢'), seafront('藍鯨棧橋')]}
  ]
}).build()
